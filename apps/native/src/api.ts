// 허브를 부르는 창구 — 웹(apps/web/src/shared/api/http.ts)과 같은 주소 · 같은 경로를 fetch 로 부른다.
//
// 로그인 쿠키는 Android 의 네이티브 쿠키 저장소(CookieManager)에 들어가 이후 fetch 에 저절로 실린다.
// 로그인은 웹의 앱 로그인(A안, apps/web/lib/session.ts)을 그대로 쓴다 — 서버 · 웹은 바꾸지 않는다:
//   Custom Tab 으로 /api/auth/login?app=<challenge> → 돌아온 ticket + verifier 를 /api/auth/app 에 form POST → 쿠키가 심긴다.
// 401 이면 /api/auth/refresh 를 한 곳에서 한 번만 부르고 다시 보낸다. 그래도 401 이면 로그인 화면으로(onSignedOut).

import * as Crypto from 'expo-crypto'
import * as WebBrowser from 'expo-web-browser'
import { TurboModuleRegistry, type TurboModule } from 'react-native'
import { ApiError, createAccountApi, createAccountQueries, createNoticeQueries, createNoticesApi, createScheduleApi, createScheduleQueries, unwrap, type Envelope, type Http, type Me, type RequestConfig } from '@dvi/core'
import { MOCK, mockHttp } from './mock'

export const HUB = 'https://service-hub.dvi-ind.com'
/** apps/web/lib/session.ts 의 APP_RETURN 과 같은 주소 — app.json 의 scheme 으로 이 앱이 받는다 */
const APP_RETURN = 'com.dviind.servicehub://auth'

/** 세션이 끝나 로그인이 다시 필요할 때 — App 이 로그인 화면으로 바꾼다 */
let onSignedOut = () => {}
export const setOnSignedOut = (f: () => void) => {
  onSignedOut = f
}

/** 갱신은 한 번에 하나 — 동시에 401 을 받은 요청들이 같은 갱신을 기다린다(refresh token 은 한 번만 쓸 수 있다) */
let renewing: Promise<boolean> | null = null
function renew() {
  renewing ??= fetch(`${HUB}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      renewing = null
    })
  return renewing
}

/** 401 이면 한 번 늘리고 다시. 그래도 401 이면 로그인으로 */
async function send(url: string, init: RequestInit): Promise<Response> {
  const go = () => fetch(url, { ...init, credentials: 'include', headers: { Accept: 'application/json', ...init.headers } })
  let res = await go()
  if (res.status === 401 && (await renew())) res = await go()
  if (res.status === 401) onSignedOut()
  return res
}

/** fetch 결과를 웹과 같은 ApiError 로 — 웹의 toApiError(axios 용)를 fetch 에 맞춘 것 */
async function request<T>(method: string, path: string, body?: unknown, config: RequestConfig = {}): Promise<T> {
  const query = config.params ? `?${new URLSearchParams(Object.entries(config.params).map(([k, v]) => [k, String(v)])).toString()}` : ''
  let res: Response
  try {
    res = await send(`${HUB}/api/hub${path}${query}`, {
      method,
      signal: config.signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'NETWORK_ERROR', '서버에 연결하지 못했어요.', undefined, undefined, 'network')
  }
  const data = (await res.json().catch(() => undefined)) as (Envelope<T> & { code?: string; message?: string; field?: string }) | undefined
  if (!res.ok) throw new ApiError(res.status, data?.code ?? 'UNKNOWN', data?.message ?? `요청이 실패했어요 (${res.status}).`, data?.field, data, 'hub-server')
  return unwrap(data)
}

const http: Http = MOCK
  ? mockHttp
  : {
      get: (url, config) => request('GET', url, undefined, config),
      post: (url, body, config) => request('POST', url, body, config),
      put: (url, body, config) => request('PUT', url, body, config),
      delete: (url, config) => request('DELETE', url, undefined, config),
    }

/** 로그인 정보. 로그인 전이면 null */
async function fetchMe({ signal }: { signal?: AbortSignal }): Promise<Me | null> {
  if (MOCK) return { signedIn: true, name: '김지현', email: 'jihyun.kim@dvi-ind.com', realm: ['employee'], svc: {} }
  const res = await send(`${HUB}/api/auth/me`, { signal })
  return res.ok ? ((await res.json()) as Me) : null
}

export const noticeQueries = createNoticeQueries(createNoticesApi(http))
export const scheduleQueries = createScheduleQueries(createScheduleApi(http))
export const accountQueries = createAccountQueries(createAccountApi(http), fetchMe)

const b64url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** S256 PKCE — verifier 는 이 앱만 알고, challenge 는 로그인을 시작할 때 서버에 낸다(apps/web/lib/session.ts 의 CHALLENGE 모양) */
export async function pkce() {
  const verifier = b64url(btoa(String.fromCharCode(...Crypto.getRandomBytes(32))))
  const challenge = b64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }))
  return { verifier, challenge }
}

/** 통합 로그인(Custom Tab) → 티켓을 쿠키로 바꾼다. 성공하면 로그인 정보, 닫거나 실패하면 null */
export async function login(): Promise<Me | null> {
  const { verifier, challenge } = await pkce()
  const result = await WebBrowser.openAuthSessionAsync(`${HUB}/api/auth/login?app=${challenge}&next=${encodeURIComponent('/api/auth/me')}`, APP_RETURN)
  if (result.type !== 'success') return null
  const ticket = /[?&]ticket=([^&#]+)/.exec(result.url)?.[1]
  if (!ticket) return null
  // 서버가 쿠키를 심고 next(/api/auth/me)로 보낸다 — fetch 가 따라가 로그인 정보를 받는다
  const res = await fetch(`${HUB}/api/auth/app`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `ticket=${ticket}&verifier=${verifier}`,
  })
  return res.ok ? ((await res.json().catch(() => null)) as Me | null) : null
}

/** 로그아웃 — 이 앱의 쿠키만 지운다(통합 로그인 세션 · 다른 앱은 그대로). RN 의 Networking 모듈이 Android CookieManager 를 비운다 */
export function logout() {
  const net = TurboModuleRegistry.get<{ clearCookies: (cb: (ok: boolean) => void) => void } & TurboModule>('Networking')
  return new Promise<void>((resolve) => (net ? net.clearCookies(() => resolve()) : resolve()))
}

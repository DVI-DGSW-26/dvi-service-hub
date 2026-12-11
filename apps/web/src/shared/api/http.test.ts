// http.ts 의 401 → 세션 갱신 → 다시 보내기 — pnpm test
//
// http.ts 는 vite 기준 코드라 node 가 그대로 못 읽는다. 불러오기 전에 훅으로 세 가지만 맞춘다.
//   - '@/…' 별칭과 확장자 없는 경로 → src 아래 .ts · /index.ts
//   - import.meta.env → 운영 빌드 값(PROD, 로그 끔)
// 브라우저 전역(localStorage · sessionStorage · location)은 아래에서 가짜로 둔다. navigator.locks 는 node 것을 쓴다.
// 서버는 axios adapter 를, /api/auth/refresh 는 fetch 를 바꿔 끼운다.

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { afterEach, mock, test } from 'node:test'
import { AxiosError, AxiosHeaders, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

const SRC = new URL('../../', import.meta.url).href
const ENV = { DEV: false, PROD: true, VITE_API_LOG: 'silent' }

registerHooks({
  resolve(specifier, context, nextResolve) {
    const spec = specifier.startsWith('@/') ? SRC + specifier.slice(2) : specifier
    if (/^(\.|file:)/.test(spec) && !/\.[cm]?[jt]sx?$/.test(spec)) {
      for (const ext of ['.ts', '/index.ts']) {
        try {
          return nextResolve(spec + ext, context)
        } catch {
          // 다음 모양으로
        }
      }
    }
    return nextResolve(spec, context)
  },
  load(url, context, nextLoad) {
    const out = nextLoad(url, context)
    if (!url.startsWith(SRC) || !url.endsWith('.ts') || url.endsWith('.test.ts')) return out
    if (out.source === undefined) return out
    const text = typeof out.source === 'string' ? out.source : new TextDecoder().decode(out.source)
    return { ...out, source: `import.meta.env = ${JSON.stringify(ENV)};\n${text}` }
  },
})

/** 브라우저 저장소 흉내 */
function storage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}
const local = storage()
const here = { pathname: '/', search: '?a=1', hash: '#/systems', href: '/?a=1#/systems' }
for (const [name, value] of Object.entries({ localStorage: local, sessionStorage: storage(), location: here, window: globalThis })) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
}

// 타입 검사가 vite 기준 소스(DOM · 별칭)까지 따라가지 않게 경로를 값으로 준다
interface Http {
  hub: AxiosInstance
  hubApi: { get: <T>(url: string) => Promise<T> }
}
const { hub, hubApi } = (await import(new URL('./http.ts', import.meta.url).href)) as Http

/** 서버 흉내 — 주소마다 차례로 낼 상태 코드. 받은 요청의 renewed 표시를 남긴다 */
function server(plan: Record<string, number[]>) {
  const seen: { url: string; renewed: boolean }[] = []
  hub.defaults.adapter = (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
    // renewed 는 http.ts 가 axios 설정에 더한 표시 — 그 타입 선언은 여기서 보이지 않는다
    seen.push({ url, renewed: (config as { renewed?: boolean }).renewed === true })
    const status = (url in plan ? plan[url].shift() : undefined) ?? 500
    const data = status < 400 ? { status, message: 'ok', data: { url } } : { code: status === 401 ? 'UNAUTHORIZED' : 'SERVER', status, message: 'x' }
    const response: AxiosResponse = { data, status, statusText: '', headers: new AxiosHeaders(), config, request: {} }
    return status < 400 ? Promise.resolve(response) : Promise.reject(new AxiosError('x', AxiosError.ERR_BAD_RESPONSE, config, {}, response))
  }
  return seen
}

/** /api/auth/refresh 흉내 */
function refresh(answer: () => Promise<Response>) {
  return mock.method(globalThis, 'fetch', (url: string) => (url === '/api/auth/refresh' ? answer() : Promise.reject(new Error(url))))
}
const renewed = (exp: number) => () => Promise.resolve(Response.json({ exp }))
const statusOf = (e: unknown) => (e as { status?: number }).status

afterEach(() => mock.restoreAll())

test('401 이 아닌 오류는 갱신하지 않고 그대로 ApiError 로', async () => {
  const seen = server({ '/news': [500] })
  const fetch = refresh(renewed(1))
  await assert.rejects(hubApi.get('/news'), (e) => statusOf(e) === 500)
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(seen.length, 1)
})

test('401 이면 세션을 한 번 늘리고 같은 요청을 다시 보내 data 를 돌려준다', async () => {
  const seen = server({ '/notices': [401, 200] })
  const fetch = refresh(renewed(1111))
  assert.deepEqual(await hubApi.get('/notices'), { url: '/notices' })
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(seen, [{ url: '/notices', renewed: false }, { url: '/notices', renewed: true }])
  // 받은 만료 시각은 다른 탭 · 미리 늘리기에 쓰도록 적어 둔다
  assert.equal(local.getItem('hub:session-exp'), '1111')
})

test('다시 보낸 요청도 401 이면 또 늘리지 않고 401 로 끝난다 — 로그인과 화면을 끝없이 오가지 않게', async () => {
  const seen = server({ '/me': [401, 401] })
  const fetch = refresh(renewed(2222))
  await assert.rejects(hubApi.get('/me'), (e) => statusOf(e) === 401)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(seen.length, 2)
  assert.equal(here.href, '/?a=1#/systems')
})

test('같은 탭에서 한꺼번에 난 401 들은 갱신 한 번을 같이 기다린다 — refresh token 은 한 번만 쓸 수 있다', async () => {
  server({ '/a': [401, 200], '/b': [401, 200], '/c': [401, 200] })
  let open = (): void => undefined
  const fetch = refresh(() => new Promise((resolve) => (open = () => resolve(Response.json({ exp: 3333 })))))
  const all = Promise.all(['/a', '/b', '/c'].map((u) => hubApi.get(u)))
  await new Promise((r) => setTimeout(r, 20))
  open()
  assert.deepEqual(await all, [{ url: '/a' }, { url: '/b' }, { url: '/c' }])
  assert.equal(fetch.mock.callCount(), 1)
})

test('갱신 서버에 닿지 못하면 로그인으로 보내지 않고 요청만 실패한다', async () => {
  server({ '/schedule': [401] })
  const fetch = refresh(() => Promise.reject(new TypeError('network')))
  await assert.rejects(hubApi.get('/schedule'), (e) => statusOf(e) === 401)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(here.href, '/?a=1#/systems')
})

// toLogin 은 탭마다 한 번만 보내므로(이후는 그대로 둔다) 마지막에 둔다
test('갱신이 거절되면(401) 통합 로그인으로 보낸다 — 돌아올 곳은 지금 화면(주소 · 쿼리 · 해시)', async () => {
  server({ '/calendar': [401] })
  refresh(() => Promise.resolve(new Response(null, { status: 401 })))
  await assert.rejects(hubApi.get('/calendar'), (e) => statusOf(e) === 401)
  assert.equal(here.href, `/api/auth/login?next=${encodeURIComponent('/?a=1#/systems')}`)
})

test('다른 탭에서 로그아웃해 갱신이 signed_out 으로 거절되면 통합 로그인 대신 로그아웃 이동으로 간다 — 받아 둔 메인 화면이 남은 / 로 가면 끝없이 되풀이했다', async () => {
  // toLogin 은 탭마다 한 번이라 session.ts 를 새로 불러 따로 본다
  const session = (await import(new URL('./session.ts?signed-out', import.meta.url).href)) as { renewSession: () => Promise<string>; toLogin: () => void }
  refresh(() => Promise.resolve(Response.json({ signedIn: false, reason: 'signed_out' }, { status: 401 })))
  const replaced: string[] = []
  const tab = { ...here, replace: (to: string) => void replaced.push(to) }
  Object.defineProperty(globalThis, 'location', { value: tab, configurable: true, writable: true })
  try {
    assert.equal(await session.renewSession(), 'expired')
    session.toLogin()
    assert.deepEqual(replaced, ['/api/auth/logout'])
    assert.equal(tab.href, here.href)
  } finally {
    Object.defineProperty(globalThis, 'location', { value: here, configurable: true, writable: true })
  }
})

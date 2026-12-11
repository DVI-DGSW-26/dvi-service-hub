// api/auth/logout.ts · refresh.ts 의 로그아웃과 그 뒤의 로그인(login.ts) — 통합 로그인 세션은 서버에서 끝내고, 브라우저(앱의 WebView)는 Keycloak 으로 가지 않는다. pnpm test
//
// Edge 코드는 './session.js' 처럼 .js 로 .ts 를 가져온다 — middleware.test.ts 와 같이 불러오기 전에 .ts 로 돌린다

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'
import { ACCESS_COOKIE, IDTOKEN_COOKIE, REFRESH_COOKIE, SESSION_COOKIE, SIGNED_OUT } from './session.ts'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && specifier.endsWith('.js')) {
      try {
        return nextResolve(`${specifier.slice(0, -3)}.ts`, context)
      } catch {
        // .ts 가 없다 — 원래 경로로
      }
    }
    return nextResolve(specifier, context)
  },
})

const HUB = 'https://service-hub.dvi-ind.com'
const ISSUER = 'https://sso.example.com/realms/dvi'
process.env.SESSION_SECRET = 'test-secret'
process.env.OIDC_ISSUER = ISSUER
process.env.OIDC_CLIENT_ID = 'hub'
process.env.OIDC_CLIENT_SECRET = 'client-secret'

/** Keycloak 흉내 — 로그아웃 주소가 받은 요청을 모으고, 답(상태 또는 닿지 못함)을 정한다 */
let keycloak: number | 'down' | 'hang' = 204
/** discovery 문서도 답하지 않는다 — 받은 문서는 인스턴스에 남으니 맨 앞 테스트에서만 쓴다 */
let discoveryHangs = false
const ended: URLSearchParams[] = []
/** 답하지 않는 서버 — 시간 제한(signal)이 끊을 때만 끝난다 */
const hang = (init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error)))
mock.method(globalThis, 'fetch', (input: string, init?: RequestInit) => {
  if (input === `${ISSUER}/.well-known/openid-configuration`) {
    if (discoveryHangs) return hang(init)
    return Promise.resolve(Response.json({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/auth`, token_endpoint: `${ISSUER}/token`, end_session_endpoint: `${ISSUER}/logout` }))
  }
  if (input === `${ISSUER}/token`) return Promise.resolve(Response.json({ error: 'invalid_grant' }, { status: 400 }))
  assert.equal(input, `${ISSUER}/logout`)
  assert.equal(init?.method, 'POST')
  ended.push(new URLSearchParams(init.body as URLSearchParams))
  if (keycloak === 'down') return Promise.reject(new TypeError('fetch failed'))
  if (keycloak === 'hang') return hang(init)
  return Promise.resolve(new Response(null, { status: keycloak }))
})
const logs: { event: string; sso?: string }[] = []
for (const level of ['info', 'warn', 'error'] as const) {
  mock.method(console, level, (line: string) => logs.push(JSON.parse(line) as { event: string; sso?: string }))
}

beforeEach(() => {
  keycloak = 204
  ended.length = 0
  logs.length = 0
})

const { default: logout } = await import('../api/auth/logout.ts')
const { default: refresh } = await import('../api/auth/refresh.ts')
const { default: login } = await import('../api/auth/login.ts')

/** 로그아웃 버튼이 보내는 이동을 서버가 주는 대로 따라간다. 쿠키는 그 경로에 실리는 것만 싣는다(hub_rt 는 /api/auth/refresh 에만) */
async function signOut(refreshToken?: string) {
  const first = logout(new Request(`${HUB}/api/auth/logout`))
  assert.equal(first.status, 302)
  const to = first.headers.get('location')!
  assert.equal(to, `${HUB}/api/auth/refresh?logout=1`)
  const headers = new Headers({ 'sec-fetch-mode': 'navigate' })
  if (refreshToken) headers.set('cookie', `${REFRESH_COOKIE}=${refreshToken}`)
  return refresh(new Request(to, { headers }))
}

/** Set-Cookie 를 이름 → { 값, Max-Age } 로 */
function cookiesOf(res: Response) {
  return Object.fromEntries(res.headers.getSetCookie().map((c) => {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    return [pair.slice(0, i), { value: decodeURIComponent(pair.slice(i + 1)), maxAge: Number(/Max-Age=(\d+)/.exec(c)?.[1]) }]
  }))
}

// discovery 를 처음 받는 테스트라 맨 앞에 둔다
test('Keycloak 이 설정 문서(discovery)에도 3초 안에 답하지 않으면 끊고 허브에서는 로그아웃한다', async () => {
  discoveryHangs = true
  try {
    const res = await signOut('rt-1')
    assert.equal(res.headers.get('location'), `${HUB}/`)
    assert.equal(cookiesOf(res)[SESSION_COOKIE].value, SIGNED_OUT)
    assert.deepEqual(logs.map((l) => [l.event, l.sso]), [['logout', 'unreachable']])
  } finally {
    discoveryHangs = false
  }
})

test('통합 로그인 세션은 refresh token 으로 서버에서 끝내고, 브라우저는 Keycloak 이 아니라 허브 / 로 돌아온다', async () => {
  const res = await signOut('rt-1')
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('location'), `${HUB}/`)
  assert.equal(ended.length, 1)
  assert.equal(ended[0].get('refresh_token'), 'rt-1')
  assert.equal(ended[0].get('client_id'), 'hub')
  assert.equal(ended[0].get('client_secret'), 'client-secret')
  assert.deepEqual(logs.map((l) => [l.event, l.sso]), [['logout', 'ended']])
})

test('허브 쿠키는 모두 지우고 hub_session 자리에 로그아웃 표시를 남긴다 — middleware 가 로그인 안내를 보인다', async () => {
  const c = cookiesOf(await signOut('rt-1'))
  assert.equal(c[SESSION_COOKIE].value, SIGNED_OUT)
  assert.ok(c[SESSION_COOKIE].maxAge > 30 * 24 * 3600)
  for (const name of [REFRESH_COOKIE, IDTOKEN_COOKIE, ACCESS_COOKIE]) assert.equal(c[name].maxAge, 0, name)
})

test('Keycloak 이 받지 않거나 닿지 않거나 3초 안에 답하지 않아도 허브에서는 로그아웃한다. refresh token 이 없으면 Keycloak 을 부르지 않는다', async () => {
  for (const [answer, sso] of [[400, 'rejected'], [503, 'unreachable'], ['down', 'unreachable'], ['hang', 'unreachable']] as const) {
    keycloak = answer
    logs.length = 0
    const res = await signOut('rt-1')
    assert.equal(res.headers.get('location'), `${HUB}/`)
    assert.equal(cookiesOf(res)[SESSION_COOKIE].value, SIGNED_OUT)
    assert.deepEqual(logs.map((l) => [l.event, l.sso]), [['logout', sso]])
  }
  ended.length = 0
  logs.length = 0
  const res = await signOut()
  assert.equal(cookiesOf(res)[SESSION_COOKIE].value, SIGNED_OUT)
  assert.equal(ended.length, 0)
  assert.deepEqual(logs.map((l) => [l.event, l.sso]), [['logout', 'none']])
})

test('로그아웃한 뒤의 로그인은 비밀번호를 다시 묻는다(prompt=login) — 남은 통합 로그인 세션으로 그냥 들어가지 않게', async () => {
  const promptOf = async (path: string, cookie?: string) => {
    const res = await login(new Request(`${HUB}${path}`, { headers: cookie ? { cookie } : {} }))
    assert.equal(res.status, 302)
    return new URL(res.headers.get('location')!).searchParams.get('prompt')
  }
  // 웹: 로그아웃 표시가 실려 온다
  assert.equal(await promptOf('/api/auth/login?next=/', `${SESSION_COOKIE}=${SIGNED_OUT}`), 'login')
  // 앱의 Custom Tab: 쿠키는 없고 안내 화면 버튼이 실어 온다
  assert.equal(await promptOf('/api/auth/login?prompt=login&next=/&app=' + 'a'.repeat(43) + '&link=1'), 'login')
  // 세션이 끝났을 뿐인 사람은 전처럼 화면 없이(SSO)
  assert.equal(await promptOf('/api/auth/login?next=/'), null)
  assert.equal(await promptOf('/api/auth/login?prompt=none&next=/'), null)
})

test('로그아웃한 브라우저의 갱신(POST)은 refresh token 이 남아 있어도 늘리지 않고 401 reason signed_out — 다른 탭이 로그인 안내로 간다', async () => {
  const res = await refresh(new Request(`${HUB}/api/auth/refresh`, { method: 'POST', headers: { cookie: `${SESSION_COOKIE}=${SIGNED_OUT}; ${REFRESH_COOKIE}=rt-1` } }))
  assert.equal(res.status, 401)
  assert.deepEqual(await res.json(), { signedIn: false, reason: 'signed_out' })
  assert.equal(res.headers.getSetCookie().length, 0)
})

test('logout=1 이 없는 갱신은 그대로 — 거절돼도 로그아웃 표시를 남기지 않고 통합 로그인으로', async () => {
  const res = await refresh(new Request(`${HUB}/api/auth/refresh?next=/`, { headers: { cookie: `${REFRESH_COOKIE}=rt-1` } }))
  assert.equal(new URL(res.headers.get('location')!).pathname, '/api/auth/login')
  assert.equal(res.headers.getSetCookie().length, 0)
})

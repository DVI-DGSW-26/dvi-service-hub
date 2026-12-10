// middleware.ts 의 로그인 검사 — pnpm test
//
// Edge 코드는 번들러 규칙대로 './lib/session.js' 처럼 .js 로 .ts 를 가져온다. node 는 확장자를 바꿔 주지 않아
// 불러오기 전에 그 경로만 .ts 로 돌린다(진짜 .js 면 그대로).

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'
import { SESSION_COOKIE, SIGNED_OUT, signSession } from './session.ts'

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

const { default: middleware } = await import('../middleware.ts')

const SECRET = 'test-secret'
const HUB = 'https://service-hub.dvi-ind.com'
const now = () => Math.floor(Date.now() / 1000)

/** 로그는 JSON 한 줄씩 console 로 나간다 — 테스트 출력에 섞이지 않게 모으고, 남긴 event 를 본다 */
const logs: { event: string; reason?: string }[] = []

beforeEach(() => {
  process.env.SESSION_SECRET = SECRET
  delete process.env.VERCEL_ENV
  logs.length = 0
  for (const level of ['info', 'warn', 'error'] as const) {
    mock.method(console, level, (line: string) => logs.push(JSON.parse(line) as { event: string; reason?: string }))
  }
})

const session = (exp: number) => signSession({ sub: 'u', email: 'u@x', name: 'U', realm: ['employee'], svc: {}, exp }, SECRET)

/** 페이지 이동(navigate) 또는 화면의 API 요청(cors) */
function request(path: string, { cookie, mode }: { cookie?: string; mode?: 'navigate' | 'cors' } = {}) {
  const headers = new Headers()
  if (cookie) headers.set('cookie', `${SESSION_COOKIE}=${cookie}`)
  if (mode) headers.set('sec-fetch-mode', mode)
  return new Request(HUB + path, { headers })
}

test('세션이 없는 페이지 이동은 갱신(/api/auth/refresh)으로 보내고, 돌아올 주소를 next 에 싣는다', async () => {
  const res = await middleware(request('/app/?x=1', { mode: 'navigate' }))
  assert.equal(res.status, 302)
  const to = new URL(res.headers.get('location')!)
  assert.equal(to.origin + to.pathname, `${HUB}/api/auth/refresh`)
  assert.equal(to.searchParams.get('next'), '/app/?x=1')
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(logs.map((l) => [l.event, l.reason]), [['session.renew', 'none']])
})

test('세션이 끝난 페이지 이동도 갱신으로 보낸다 — 이유는 expired', async () => {
  const res = await middleware(request('/', { cookie: await session(now() - 60), mode: 'navigate' }))
  assert.equal(res.status, 302)
  assert.equal(new URL(res.headers.get('location')!).pathname, '/api/auth/refresh')
  assert.deepEqual(logs.map((l) => [l.event, l.reason]), [['session.renew', 'expired']])
})

test('Sec-Fetch-Mode 가 없는 옛 브라우저는 Accept 가 text/html 이면 페이지 이동으로 본다', async () => {
  const req = new Request(`${HUB}/`, { headers: { accept: 'text/html,application/xhtml+xml' } })
  assert.equal((await middleware(req)).status, 302)
})

test('API 요청은 갱신으로 보내지 않고 허브 서버와 같은 모양의 401 JSON 을 준다', async () => {
  const cases = [
    { cookie: undefined, reason: 'none' },
    { cookie: await session(now() - 60), reason: 'expired' },
    { cookie: 'broken.cookie', reason: 'invalid' },
  ]
  for (const { cookie, reason } of cases) {
    const res = await middleware(request('/api/hub/notices', { cookie, mode: 'cors' }))
    assert.equal(res.status, 401)
    assert.equal(res.headers.get('location'), null)
    assert.match(res.headers.get('content-type') ?? '', /^application\/json/)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await res.json(), { code: 'UNAUTHORIZED', status: 401, message: '로그인이 필요합니다.', source: 'hub-web', reason })
  }
  // API 의 401 은 양이 많아 남기지 않는다. 깨진 쿠키만 warn 한 줄
  assert.deepEqual(logs.map((l) => l.event), ['session.invalid'])
})

test('로그아웃한 사람의 페이지 이동은 갱신 · 통합 로그인으로 보내지 않고 로그인 안내를 보인다 — 버튼이 로그인을 시작한다', async () => {
  const res = await middleware(request('/app/?x=1', { cookie: SIGNED_OUT, mode: 'navigate' }))
  // 200 이어야 앱(Capacitor)이 오류 화면으로 바꾸지 않고, 허브 화면이 아니라(/assets 없음) sw.js 가 받아 두지 않는다
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('location'), null)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const html = await res.text()
  assert.match(html, /로그인이 필요해요/)
  assert.ok(html.includes('href="/api/auth/login?prompt=login&#38;next=%2Fapp%2F%3Fx%3D1"'))
  assert.ok(!html.includes('/assets/'))
  // API 는 다른 401 과 같고 이유만 signed_out
  const api = await middleware(request('/api/hub/notices', { cookie: SIGNED_OUT, mode: 'cors' }))
  assert.equal(api.status, 401)
  assert.equal(((await api.json()) as { reason: string }).reason, 'signed_out')
  assert.deepEqual(logs, [])
})

test('살아 있는 세션은 그대로 통과시킨다', async () => {
  const res = await middleware(request('/', { cookie: await session(now() + 60), mode: 'navigate' }))
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-middleware-next'), '1')
})

test('SESSION_SECRET 이 없으면 막고 config 오류를 남긴다', async () => {
  delete process.env.SESSION_SECRET
  const res = await middleware(request('/api/hub/notices', { cookie: await session(now() + 60), mode: 'cors' }))
  assert.equal(res.status, 401)
  assert.ok(logs.some((l) => l.event === 'session.no_secret'))
})

test('옛 주소(dvi-service-hub.vercel.app)는 같은 경로의 회사 도메인으로 308', async () => {
  const res = await middleware(new Request('https://dvi-service-hub.vercel.app/app/?x=1'))
  assert.equal(res.status, 308)
  assert.equal(res.headers.get('location'), `${HUB}/app/?x=1`)
})

test('앱의 로그아웃을 마친 Custom Tab(/?state=app-logout)은 로그인 검사 없이 앱으로 가는 App Link 로, 다른 state 는 그대로 검사', async () => {
  const res = await middleware(request('/?state=app-logout', { mode: 'navigate' }))
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('location'), `${HUB}/api/auth/return?logout=1`)
  assert.deepEqual(logs, [])
  const other = await middleware(request('/?state=x', { mode: 'navigate' }))
  assert.equal(new URL(other.headers.get('location')!).pathname, '/api/auth/refresh')
})

test('preview 배포와 로컬 vercel dev 는 로그인 없이 통과한다(목업 화면)', async () => {
  process.env.VERCEL_ENV = 'preview'
  assert.equal((await middleware(request('/', { mode: 'navigate' }))).headers.get('x-middleware-next'), '1')
  delete process.env.VERCEL_ENV
  const local = new Request('http://localhost:3000/', { headers: { 'sec-fetch-mode': 'navigate' } })
  assert.equal((await middleware(local)).headers.get('x-middleware-next'), '1')
})

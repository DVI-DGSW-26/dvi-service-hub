// api/auth/login.ts · callback.ts 의 앱 로그인 — 티켓은 App Link 로만 간다(옛 앱 주소 com.dviind.servicehub://auth 는 닫았다). pnpm test
//
// Edge 코드는 './session.js' 처럼 .js 로 .ts 를 가져온다 — middleware.test.ts 와 같이 불러오기 전에 .ts 로 돌린다

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { APP_LINK, AUTH_COOKIE, authCookie, signSession } from './session.ts'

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
const SECRET = 'test-secret'
const CHALLENGE = 'c'.repeat(43)
process.env.SESSION_SECRET = SECRET
process.env.OIDC_ISSUER = ISSUER
process.env.OIDC_CLIENT_ID = 'hub'
mock.method(globalThis, 'fetch', () =>
  Promise.resolve(Response.json({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/auth`, token_endpoint: `${ISSUER}/token`, end_session_endpoint: `${ISSUER}/logout` })),
)
// 로그는 JSON 한 줄씩 console 로 나간다 — 테스트 출력에 섞이지 않게
mock.method(console, 'log', () => undefined)
mock.method(console, 'info', () => undefined)
mock.method(console, 'warn', () => undefined)

const { default: login } = await import('../api/auth/login.ts')
const { default: callback } = await import('../api/auth/callback.ts')

test('앱이 link=1 로 시작한 로그인은 통합 로그인으로 보낸다', async () => {
  const res = await login(new Request(`${HUB}/api/auth/login?app=${CHALLENGE}&link=1`))
  assert.equal(res.status, 302)
  assert.ok(res.headers.get('location')?.startsWith(`${ISSUER}/auth?`))
})

test('link 없는 앱 로그인(옛 앱 주소로 받겠다는 것)은 통합 로그인으로 보내지 않고 오류 화면을 보인다', async () => {
  const res = await login(new Request(`${HUB}/api/auth/login?app=${CHALLENGE}`))
  assert.equal(res.headers.get('location'), null)
  assert.equal(res.headers.get('set-cookie'), null)
  assert.match(await res.text(), /app_link/)
})

test('웹 로그인은 그대로다', async () => {
  const res = await login(new Request(`${HUB}/api/auth/login?next=/%23/account`))
  assert.equal(res.status, 302)
  assert.ok(res.headers.get('location')?.startsWith(`${ISSUER}/auth?`))
})

test('앱 로그인을 마치면 티켓은 App Link 로 간다 — 옛 앱 주소로 가지 않는다', async () => {
  // 설정에서 보낸 일을 취소한 결과는 토큰 교환 없이 finish 를 지난다
  const state = 's'.repeat(32)
  const pending = await signSession(
    { state, nonce: 'n', verifier: 'v', next: '/#/account', action: 'UPDATE_PASSWORD', app: CHALLENGE, exp: Math.floor(Date.now() / 1000) + 600 },
    SECRET,
    AUTH_COOKIE,
  )
  const res = await callback(new Request(`${HUB}/api/auth/callback?state=${state}&error=cancelled&kc_action_status=cancelled`, {
    headers: { cookie: `${authCookie(state)}=${encodeURIComponent(pending)}` },
  }))
  assert.equal(res.status, 302)
  assert.ok(res.headers.get('location')?.startsWith(`${HUB}${APP_LINK}?ticket=`))
})

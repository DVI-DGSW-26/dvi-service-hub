// 세션 쿠키 한도(lib/keycloak.ts 의 COOKIE_MAX) — pnpm test
//
// 브라우저는 4096 바이트를 넘는 쿠키를 말없이 버린다. hub_session 이 버려지면 middleware 와 /api/auth/refresh 가 끝없이 주고받는다.
// Edge 코드는 './x.js' 로 .ts 를 가져온다 — middleware.test.ts 와 같이 불러오기 전에 .ts 로 돌린다

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'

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

const { COOKIE_MAX, sessionCookies, tooLarge } = await import('./keycloak.ts')

const claims = (perClient: number) => ({
  sub: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
  email: 'kim@dvi-ind.com',
  name: '김지현',
  sid: '7c9e6679-7425-40de-944b-e07fc1f0d479',
  resource_access: Object.fromEntries(
    Array.from({ length: 10 }, (_, c) => [`service-${c}`, { roles: Array.from({ length: perClient }, (_, r) => `role-service-${c}-${r}`) }]),
  ),
})

test('보통 계정은 세션 쿠키를 심고, 역할이 너무 많아 한도를 넘으면 심지 않고 안내로 멈춘다', async () => {
  const logs: string[] = []
  mock.method(console, 'error', (line: string) => logs.push((JSON.parse(line) as { event: string }).event))
  mock.method(console, 'warn', () => undefined)

  const ok = await sessionCookies({ refresh_token: 'rt', id_token: 'it' }, claims(3), null, 'secret')
  assert.notEqual(ok, 'too_large')
  if (ok !== 'too_large') assert.ok(ok.cookies[0].split(';')[0].length < COOKIE_MAX)

  assert.equal(await sessionCookies({ refresh_token: 'rt' }, claims(20), null, 'secret'), 'too_large')
  assert.equal(logs[0], 'session.too_large')
  // 리다이렉트가 아니라 안내 화면이다 — 여기서 멈춘다(로그인 오류 화면은 앱이 바꿔 치우지 않게 200)
  const page = tooLarge()
  assert.equal(page.headers.get('location'), null)
  assert.match(await page.text(), /관리자에게 알려 주세요/)
})

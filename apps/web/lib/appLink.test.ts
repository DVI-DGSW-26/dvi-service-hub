// 앱 로그인의 App Link(lib/session.ts 의 APP_LINK) — pnpm test
//
// 서버 · 앱 · 도메인 확인 파일이 같은 주소를 가리키는지, 앱이 열리지 않아 브라우저에 떴을 때 앱으로 넘기는 버튼이 맞는지 본다.
// Edge 코드는 './x.js' 로 .ts 를 가져온다 — middleware.test.ts 와 같이 불러오기 전에 .ts 로 돌린다

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { APP_LINK } from './session.ts'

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

const { config } = await import('../middleware.ts')
const { default: appReturn } = await import('../api/auth/return.ts')

const HUB = 'https://service-hub.dvi-ind.com'
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('도메인 확인 파일은 로그인 검사(middleware) 없이 열리고, 앱 패키지 · 서명 지문을 담는다', () => {
  const checked = new RegExp(`^${config.matcher[0]}$`)
  assert.equal(checked.test('/.well-known/assetlinks.json'), false)
  assert.equal(checked.test(APP_LINK), false)
  assert.equal(checked.test('/'), true)
  const [link] = JSON.parse(read('../public/.well-known/assetlinks.json')) as [{ relation: string[]; target: Record<string, unknown> }]
  assert.deepEqual(link.relation, ['delegate_permission/common.handle_all_urls'])
  assert.equal(link.target.package_name, 'com.dviind.servicehub')
  for (const print of link.target.sha256_cert_fingerprints as string[]) assert.match(print, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
})

test('앱은 같은 주소를 확인된 App Link 로 받는다(AndroidManifest)', () => {
  const manifest = read('../../mobile/android/app/src/main/AndroidManifest.xml')
  const filter = /<intent-filter android:autoVerify="true">([\s\S]*?)<\/intent-filter>/.exec(manifest)?.[1] ?? ''
  assert.match(filter, /android:scheme="https"/)
  assert.match(filter, new RegExp(`android:host="${new URL(HUB).host}"`))
  assert.match(filter, new RegExp(`android:path="${APP_LINK}"`))
})

test('App Link 가 브라우저에 뜨면 이 앱 패키지로만 넘기는 버튼을 보이고, 티켓이 없으면 첫 화면으로', () => {
  mock.method(console, 'info', () => undefined)
  const res = appReturn(new Request(`${HUB}${APP_LINK}?ticket=abc_-1`))
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer')
  return res.text().then((html) => {
    assert.ok(html.includes(`href="intent://service-hub.dvi-ind.com${APP_LINK}?ticket=abc_-1#Intent;scheme=https;package=com.dviind.servicehub;`))
    assert.ok(html.includes(`S.browser_fallback_url=${encodeURIComponent(`${HUB}/app/`)};end"`))
    const none = appReturn(new Request(`${HUB}${APP_LINK}`))
    assert.equal(none.status, 302)
    assert.equal(none.headers.get('location'), `${HUB}/`)
  })
})

test('앱의 로그아웃에서 돌아가는 App Link 가 브라우저에 뜨면 로그아웃했다는 말과 같은 버튼을 보인다', async () => {
  mock.method(console, 'info', () => undefined)
  const res = appReturn(new Request(`${HUB}${APP_LINK}?logout=1`))
  assert.equal(res.status, 200)
  const html = await res.text()
  assert.ok(html.includes('로그아웃했어요'))
  assert.ok(html.includes(`href="intent://service-hub.dvi-ind.com${APP_LINK}?logout=1#Intent;scheme=https;package=com.dviind.servicehub;`))
})

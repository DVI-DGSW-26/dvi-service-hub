// hooks/route.ts 의 홈 주소 모으기 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeUrl } from './route.ts'

const at = (href: string) => {
  const u = new URL(href, 'https://hub.test')
  return { href: u.href, pathname: u.pathname, search: u.search, hash: u.hash }
}

test('홈은 # 을 떼어 낸 주소 하나로 모은다', () => {
  assert.equal(homeUrl(at('/#/')), '/')
  assert.equal(homeUrl(at('/#')), '/')
  assert.equal(homeUrl(at('/#/home')), '/')
  // 모르는 조각도 화면은 홈이다
  assert.equal(homeUrl(at('/#/nowhere')), '/')
})

test('이미 깨끗한 홈 주소는 건드리지 않는다', () => {
  assert.equal(homeUrl(at('/')), null)
  assert.equal(homeUrl(at('/?from=app')), null)
})

test('쿼리는 남긴다', () => {
  assert.equal(homeUrl(at('/?from=app#/')), '/?from=app')
})

test('다른 화면의 주소는 그대로 둔다', () => {
  assert.equal(homeUrl(at('/#/systems')), null)
  assert.equal(homeUrl(at('/#/info/rules')), null)
  assert.equal(homeUrl(at('/#/account')), null)
})

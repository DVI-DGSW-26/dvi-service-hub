// lib/session.ts 의 앱 로그인 티켓 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHALLENGE, fromOtherSite, openTicket, sealTicket, toB64url } from './session.ts'

const secret = 'test-secret'
const verifier = 'v'.repeat(43)
const challenge = toB64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))

test('verifier 가 맞으면 쿠키와 돌아갈 주소가 나온다', async () => {
  assert.match(challenge, CHALLENGE)
  const ticket = await sealTicket(['hub_session=x'], '/#/account', challenge, secret)
  assert.deepEqual(await openTicket(ticket, verifier, secret), { c: ['hub_session=x'], n: '/#/account' })
})

test('verifier · 비밀키가 다르거나 티켓이 깨지면 열리지 않는다', async () => {
  const ticket = await sealTicket(['hub_session=x'], '/', challenge, secret)
  assert.equal(await openTicket(ticket, 'w'.repeat(43), secret), null)
  assert.equal(await openTicket(ticket, verifier, 'other'), null)
  assert.equal(await openTicket(ticket.slice(0, -2) + 'AA', verifier, secret), null)
  assert.equal(await openTicket('', verifier, secret), null)
})

test('수명이 끝난 티켓은 열리지 않는다', async (t) => {
  const ticket = await sealTicket(['hub_session=x'], '/', challenge, secret)
  t.mock.method(Date, 'now', () => Date.prototype.valueOf.call(new Date()) + 61_000)
  assert.equal(await openTicket(ticket, verifier, secret), null)
})

test('티켓을 내는 요청 — 다른 사이트의 폼은 막고, 앱 WebView(none) · 같은 주소는 받는다', () => {
  const at = (headers: Record<string, string>) => new Request('https://hub.test/api/auth/app', { method: 'POST', headers })
  assert.equal(fromOtherSite(at({ 'sec-fetch-site': 'none' })), false)
  assert.equal(fromOtherSite(at({ 'sec-fetch-site': 'same-origin' })), false)
  assert.equal(fromOtherSite(at({ 'sec-fetch-site': 'cross-site', origin: 'https://hub.test' })), true)
  assert.equal(fromOtherSite(at({ 'sec-fetch-site': 'same-site' })), true)
  // Sec-Fetch-Site 를 보내지 않는 옛 브라우저는 Origin 으로
  assert.equal(fromOtherSite(at({})), false)
  assert.equal(fromOtherSite(at({ origin: 'https://hub.test' })), false)
  assert.equal(fromOtherSite(at({ origin: 'https://evil.test' })), true)
  assert.equal(fromOtherSite(at({ origin: 'null' })), true)
})

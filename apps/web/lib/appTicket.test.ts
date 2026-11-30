// lib/session.ts 의 앱 로그인 티켓 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHALLENGE, openTicket, sealTicket, toB64url } from './session.ts'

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

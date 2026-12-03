// 지연 로딩 실패 뒤 캐시를 비워도 되는지(서버에 닿는지) — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hubReachable } from './hubReachable.ts'

const answer = (body: string, status = 200) => () => Promise.resolve(new Response(body, { status }))

test('새 index.html 이나 middleware 의 401 이 오면 닿는다', async () => {
  assert.equal(await hubReachable(answer('<script type="module" src="/assets/index-a.js"></script>')), true)
  assert.equal(await hubReachable(answer('{"code":"UNAUTHORIZED","source":"hub-web"}', 401)), true)
})

test('연결 오류 · 통신망 안내 화면 · 서버 오류면 닿지 못한다 — 받아 둔 화면을 비우지 않는다', async () => {
  assert.equal(await hubReachable(() => Promise.reject(new TypeError('Failed to fetch'))), false)
  assert.equal(await hubReachable(answer('<html>와이파이 로그인</html>')), false)
  assert.equal(await hubReachable(answer('gateway', 502)), false)
})

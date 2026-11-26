// zoom.ts 의 그림 확대 계산 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIT, MAX_SCALE, clampView, zoomAt } from './zoom.ts'

test('zoomAt — 누른 점은 키워도 제자리에 있다', () => {
  const v = zoomAt(FIT, 2, 100, -50)
  // 그림의 (100, -50) 점은 키운 뒤 x + s × 100 = 100 에 그대로
  assert.deepEqual(v, { s: 2, x: -100, y: 50 })
  assert.equal(v.x + v.s * 100, 100)
})

test('zoomAt — 1 배보다 작게, MAX_SCALE 보다 크게는 안 된다', () => {
  assert.equal(zoomAt(FIT, 0.5, 10, 10).s, 1)
  assert.equal(zoomAt({ s: 3, x: 0, y: 0 }, 9, 0, 0).s, MAX_SCALE)
})

test('clampView — 키운 그림 가장자리가 칸 안으로 들어오지 않는다', () => {
  const box = { w: 400, h: 800 }
  const img = { w: 400, h: 200 } // 가로를 채우고 위아래가 빈 그림
  // 2 배면 가로는 800 → 양쪽으로 200 까지, 세로는 400 이라 칸(800)보다 작아 가운데
  assert.deepEqual(clampView({ s: 2, x: 999, y: 300 }, img, box), { s: 2, x: 200, y: 0 })
  // 키우지 않으면 움직이지 않는다 (=== 로 — -0 이 나온다)
  assert.ok(clampView({ s: 1, x: -50, y: 0 }, img, box).x === FIT.x)
})

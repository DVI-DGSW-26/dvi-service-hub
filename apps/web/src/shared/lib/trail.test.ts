// lib/trail.ts 의 놓는 순간 빠르기 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { glide, releaseSpeed, type Trail } from './trail.ts'

test('손을 떼며 느려진 마지막 움직임이 아니라 최근 움직임으로 잰다', () => {
  const trail: Trail = []
  for (let t = 0; t <= 80; t += 4) trail.push({ t, p: t * 2 }) // 2px/ms 로 던지다
  trail.push({ t: 84, p: 161 }) // 떼는 순간 1px
  assert.ok(releaseSpeed(trail, 86, 100) > 1.5)
})

test('멈췄다 놓으면 0', () => {
  const trail: Trail = [{ t: 0, p: 0 }, { t: 10, p: 50 }]
  assert.equal(releaseSpeed(trail, 300, 100), 0)
})

/** cubic-bezier 의 첫 기울기(dy/dx) — 놓는 순간 빠르기(px/ms) = 기울기 · dist / duration */
const firstSlope = (easing: string) => {
  const [x1, y1] = easing.slice(13, -1).split(',').map(Number)
  return y1 / x1
}

test('놓는 순간 빠르기를 이어받는다', () => {
  for (const [dist, v] of [[240, 1], [240, 2], [100, 0.5], [300, 4]]) {
    const { duration, easing } = glide(dist, v, 160, 280)
    assert.ok(duration >= 160 && duration <= 280)
    assert.ok(Math.abs((firstSlope(easing) * dist) / duration - v) < 0.01, `${dist}px ${v}px/ms`)
  }
})

test('빨리 던져도 목표를 지나치지 않고, 멈췄다 놓으면 0 에서 출발한다', () => {
  const fast = glide(100, 10, 160, 280).easing.slice(13, -1).split(',').map(Number)
  assert.ok(fast[1] <= 1)
  assert.equal(glide(80, 0, 160, 280).easing, 'cubic-bezier(0.3333, 0, 0.6667, 1)')
  assert.equal(glide(80, -1, 160, 280).duration, 280)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_BEND, bend, lensMap } from './lens.ts'

const at = (map: Uint8ClampedArray, w: number, x: number, y: number) => [...map.slice((y * w + x) * 4, (y * w + x) * 4 + 2)]

test('bend — 끝에서 크게 휘고 안으로 갈수록 줄어 평평한 곳에서 0', () => {
  const steps = Array.from({ length: 11 }, (_, i) => bend(i / 10))
  assert.ok(steps.every(Number.isFinite))
  assert.ok(steps.slice(2).every((v, i) => v <= steps[i + 1]))
  assert.equal(bend(1), 0)
  assert.ok(MAX_BEND > 0.5 && MAX_BEND < 3)
})

test('lensMap — 가운데는 휘지 않고, 네 변은 모두 안쪽 화면을 가져온다', () => {
  const [w, h] = [200, 100]
  const map = lensMap(w, h, 24)
  assert.deepEqual(at(map, w, 100, 50), [128, 128])
  assert.ok(at(map, w, 0, 50)[0] > 200 && at(map, w, 199, 50)[0] < 56)
  assert.ok(at(map, w, 100, 0)[1] > 200 && at(map, w, 100, 99)[1] < 56)
  // 베낀 줄까지 위아래가 거울처럼 맞는다
  for (const x of [0, 5, 20, 100]) for (const y of [10, 24, 25, 40]) assert.ok(Math.abs(at(map, w, x, y)[0] - at(map, w, x, 99 - y)[0]) <= 1)
})

test('lensMap — 아주 작은 면 · 각진 모서리도 깨지지 않는다', () => {
  for (const [w, h, r] of [[1, 1, 0], [30, 8, 0], [40, 40, 999]]) assert.equal(lensMap(w, h, r).length, w * h * 4)
})

// lib/levels.ts 의 상세 설정 슬라이더 값 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GLASS_LEGACY, glassSee, parseLevel, wallVeil } from './levels.ts'

test('parseLevel — 없거나 못 읽으면 기본값, 범위 밖은 끝으로, 예전 값은 옮긴다', () => {
  assert.equal(parseLevel(null, 50), 50)
  assert.equal(parseLevel('', 50), 50)
  assert.equal(parseLevel('abc', 50), 50)
  assert.equal(parseLevel('73', 50), 73)
  assert.equal(parseLevel('140', 50), 100)
  assert.equal(parseLevel('-3', 50), 0)
  assert.equal(parseLevel('clear', 50, GLASS_LEGACY), 100)
  assert.equal(parseLevel('solid', 50, GLASS_LEGACY), 0)
})

test('glassSee — 가운데가 지금 모습, 양 끝이 -1 · 1', () => {
  assert.equal(glassSee(50), 0)
  assert.equal(glassSee(100), 1)
  assert.equal(glassSee(0), -1)
})

test('wallVeil — 가운데가 지금 덮개 0.55, 흐리게 끝 0.85, 선명하게 끝 0.35', () => {
  assert.equal(wallVeil(50), 0.55)
  assert.equal(wallVeil(0), 0.85)
  assert.equal(wallVeil(100), 0.35)
  assert.equal(wallVeil(75), 0.45)
})

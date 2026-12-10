// lib/fitSize.ts 의 줄일 크기 — image.ts 가 고른 사진을 이 크기로 푼다 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitSize } from './fitSize.ts'

test('긴 변을 max 로 줄이고 비율은 그대로, 작은 그림은 그대로', () => {
  assert.deepEqual(fitSize(16320, 12240, 1920), { width: 1920, height: 1440 })
  assert.deepEqual(fitSize(12240, 16320, 1920), { width: 1440, height: 1920 })
  assert.deepEqual(fitSize(800, 600, 1920), { width: 800, height: 600 })
  assert.deepEqual(fitSize(40000, 10, 1200), { width: 1200, height: 1 })
})

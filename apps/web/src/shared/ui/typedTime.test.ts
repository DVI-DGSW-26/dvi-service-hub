import { test } from 'node:test'
import assert from 'node:assert/strict'
import { typedTime } from './typedTime.ts'

test('숫자를 차례로 적으면 셋째 자리부터 끝 두 자리를 분으로 나눈다', () => {
  assert.deepEqual(['2', '22', '222', '2:222', '22:222'].map(typedTime), ['2', '22', '2:22', '22:22', '22:22'])
})

test('사람이 적은 : 와 지우는 중인 글은 그대로 둔다', () => {
  assert.deepEqual(['9:', '9:3', '9:30', '22:2', ''].map(typedTime), ['9:', '9:3', '9:30', '22:2', ''])
})

test('숫자가 아닌 글(오전 · 오후 · pm)은 건드리지 않는다', () => {
  assert.deepEqual(['오후 3', '3pm', '22-30'].map(typedTime), ['오후 3', '3pm', '22-30'])
})

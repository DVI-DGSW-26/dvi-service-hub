// lib/todayRows.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { todayRows } from './todayRows.ts'

interface Row { id: string; st: string }
const rows = (...sts: string[]): Row[] => sts.map((st, i) => ({ id: `${i}:${st}`, st }))
const pick = (items: Row[], visible: number) => todayRows(items, (s) => s.st, visible).map((s) => s.id)

test('진행 중 일정이 종일 일정보다 위에 온다', () => {
  assert.deepEqual(pick(rows('done', 'allDay', 'now', 'upcoming'), 3), ['2:now', '1:allDay', '3:upcoming'])
})

test('진행 중이 없으면 끝나지 않은 첫 일정부터 시간 순', () => {
  assert.deepEqual(pick(rows('done', 'done', 'allDay', 'upcoming', 'upcoming', 'upcoming'), 3), ['2:allDay', '3:upcoming', '4:upcoming'])
})

test('다 끝났으면 마지막 몇 건, 진행 중이 칸보다 많으면 진행 중만', () => {
  assert.deepEqual(pick(rows('done', 'done', 'done', 'done'), 3), ['1:done', '2:done', '3:done'])
  assert.deepEqual(pick(rows('done', 'done', 'now'), 3), ['2:now', '0:done', '1:done'])
  assert.deepEqual(pick(rows('now', 'now', 'now', 'now'), 3), ['0:now', '1:now', '2:now'])
})

test('남은 일정이 적으면 막 끝난 일정으로 아래 칸을 채운다', () => {
  assert.deepEqual(pick(rows('done', 'done', 'done', 'now', 'upcoming'), 3), ['3:now', '4:upcoming', '2:done'])
})

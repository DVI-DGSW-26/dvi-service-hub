// lib/entries.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryRangeError, mergeCalendar } from './entries.ts'

test('끝나는 날 — 비었거나 같으면 하루짜리, 빠르면 before, 양 끝 포함 31일까지', () => {
  assert.equal(entryRangeError('2026-11-01', ''), undefined)
  assert.equal(entryRangeError('2026-11-01', '2026-11-01'), undefined)
  assert.equal(entryRangeError('2026-11-02', '2026-11-01'), 'before')
  assert.equal(entryRangeError('2026-11-01', '2026-12-01'), undefined)
  assert.equal(entryRangeError('2026-11-01', '2026-12-02'), 'tooLong')
})

test('플로우 일정과 경조사를 첫날 순으로 합치고, 허브 id 에 hub- 를 붙인다', () => {
  const flow = [{ id: '7', kind: 'event' as const, title: 'A', date: '2026-11-10', source: 'flow' as const }]
  const merged = mergeCalendar(flow, [{ id: '7', kind: 'CONGRATS', title: 'B', date: '2026-11-03' }])
  assert.deepEqual(merged.map((e) => e.id), ['hub-7', '7'])
  assert.equal(merged[0].entryId, '7')
  assert.equal(merged[0].source, 'hub')
})

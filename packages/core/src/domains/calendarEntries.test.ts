// calendarEntries.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryRangeError, mergeCalendar, settleCalendar } from './calendarEntries.ts'

const flowEvent = { id: '7', kind: 'event' as const, title: 'A', date: '2026-11-10', source: 'flow' as const }
const hubEntry = { id: '9', kind: 'CONGRATS' as const, title: 'B', date: '2026-11-03' }
const ok = <T>(value: T): PromiseSettledResult<T> => ({ status: 'fulfilled', value })
const no = (reason: unknown): PromiseSettledResult<never> => ({ status: 'rejected', reason })

test('캘린더 — 한쪽이 실패해도 다른 쪽은 보이고 못 받은 쪽을 적는다', () => {
  assert.deepEqual(settleCalendar(ok([flowEvent]), ok([hubEntry])).failed, undefined)
  const hubDown = settleCalendar(ok([flowEvent]), no('hub 503'))
  assert.deepEqual(hubDown.events.map((e) => e.id), ['7'])
  assert.deepEqual(hubDown.failed, { source: 'hub', error: 'hub 503' })
  const flowDown = settleCalendar(no('flow 503'), ok([hubEntry]))
  assert.deepEqual(flowDown.events.map((e) => e.id), ['hub-9'])
  assert.equal(flowDown.failed?.source, 'flow')
})

test('캘린더 — 둘 다 실패하면 달 전체가 실패다(플로우 쪽 오류)', () => {
  assert.throws(() => settleCalendar(no(new Error('flow')), no(new Error('hub'))), /flow/)
})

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

import type { CalendarEntry, CalendarEntryKind, CalendarEvent } from '../../../shared/types/index.ts' // Node 테스트(entries.test.ts)도 읽어 상대 경로

/** 경조사 · 행사 점 색 — 행사는 기본 색(accent), 경사는 분홍, 조사는 회색 */
const KIND_COLOR: Partial<Record<CalendarEntryKind, string>> = { CONGRATS: '#E5578A', CONDOLENCE: '#7A7F87' }

/** 서버 한도 — 기간은 양 끝을 포함해 31일 이하 */
export const MAX_ENTRY_DAYS = 31

/** 플로우 일정과 허브 경조사 · 행사를 한 목록으로 — 첫날 순, 같은 날이면 원래 순서(플로우 먼저) */
export function mergeCalendar(flow: CalendarEvent[], entries: CalendarEntry[]): CalendarEvent[] {
  const hub = entries.map((e): CalendarEvent => ({ ...e, id: `hub-${e.id}`, entryId: e.id, source: 'hub', color: KIND_COLOR[e.kind] }))
  return [...flow, ...hub].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** 한 달 캘린더. 플로우 · 허브 중 한쪽만 못 받았으면 받은 쪽만 담고 failed 에 못 받은 쪽을 적는다 */
export interface CalendarMonth {
  events: CalendarEvent[]
  failed?: { source: 'flow' | 'hub'; error: unknown }
}

/** 두 곳의 결과를 합친다 — 한쪽이 실패해도 다른 쪽은 보인다. 둘 다 실패하면 플로우 쪽 오류를 던진다 */
export function settleCalendar(flow: PromiseSettledResult<CalendarEvent[]>, hub: PromiseSettledResult<CalendarEntry[]>): CalendarMonth {
  if (flow.status === 'rejected' && hub.status === 'rejected') throw flow.reason
  const events = mergeCalendar(flow.status === 'fulfilled' ? flow.value : [], hub.status === 'fulfilled' ? hub.value : [])
  if (flow.status === 'rejected') return { events, failed: { source: 'flow', error: flow.reason } }
  if (hub.status === 'rejected') return { events, failed: { source: 'hub', error: hub.reason } }
  return { events }
}

/** 끝나는 날 검사 — 첫날보다 빠르면 'before', 31일을 넘으면 'tooLong'. 비었거나 첫날과 같으면 하루짜리 */
export function entryRangeError(date: string, end: string): 'before' | 'tooLong' | undefined {
  if (!date || !end || end === date) return undefined
  if (end < date) return 'before'
  // YYYY-MM-DD 는 UTC 자정으로 읽혀 날 수가 서머타임과 상관없이 맞는다. 양 끝을 포함해 센다
  const days = (Date.parse(end) - Date.parse(date)) / 86_400_000 + 1
  return days > MAX_ENTRY_DAYS ? 'tooLong' : undefined
}

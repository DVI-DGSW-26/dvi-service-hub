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

/** 끝나는 날 검사 — 첫날보다 빠르면 'before', 31일을 넘으면 'tooLong'. 비었거나 첫날과 같으면 하루짜리 */
export function entryRangeError(date: string, end: string): 'before' | 'tooLong' | undefined {
  if (!date || !end || end === date) return undefined
  if (end < date) return 'before'
  // YYYY-MM-DD 는 UTC 자정으로 읽혀 날 수가 서머타임과 상관없이 맞는다. 양 끝을 포함해 센다
  const days = (Date.parse(end) - Date.parse(date)) / 86_400_000 + 1
  return days > MAX_ENTRY_DAYS ? 'tooLong' : undefined
}

// 오늘의 일정 · 회사 캘린더 API (포털 대시보드 명세 v0.5) — 화면은 이 함수를 직접 부르지 않고 scheduleQueries · calendarQueries 를 쓴다

import { queryOptions } from '@tanstack/react-query'
import { settleCalendar } from './calendarEntries.ts'
import { addDays } from '../format/calendar.ts'
import { FLOW_STALE } from '../shared/cache.ts'
import { seg, type Http, type Opts } from '../shared/http.ts'
import type { CalendarEntry, CalendarEntryInput, CalendarEvent, ScheduleDay } from '../shared/types.ts'

/** 오늘의 일정 — from ~ to(YYYY-MM-DD, 양 끝 포함 31일 이하)의 날짜마다 하루치. 빈 날도 온다 */
export const createScheduleApi = (http: Http) => ({
  range: (from: string, to: string, { signal }: Opts = {}) => http.get<ScheduleDay[]>('/schedule', { params: { from, to }, signal }),
})

/** 회사 캘린더 — 'YYYY-MM' 달에 걸친 일정, 한 건당 한 줄. 플로우 일정은 조회만 */
export const createCalendarApi = (http: Http) => ({
  month: (month: string, { signal }: Opts = {}) => http.get<CalendarEvent[]>('/calendar', { params: { month }, signal }),
  /** 허브의 경조사 · 행사 — 등록 · 삭제는 calendar:write 또는 admin */
  manual: (month: string, { signal }: Opts = {}) => http.get<CalendarEntry[]>('/calendar/manual', { params: { month }, signal }),
  create: (input: CalendarEntryInput) => http.post<CalendarEntry>('/calendar/manual', input),
  remove: (id: string) => http.delete(`/calendar/manual/${seg(id)}`),
})

export type ScheduleApi = ReturnType<typeof createScheduleApi>
export type CalendarApi = ReturnType<typeof createCalendarApi>

/** 오늘의 일정 창에서 넘겨 보는 지난 날 수 (오늘 포함 15일 — 서버 한도 31일) */
const SCHEDULE_PAST_DAYS = 14

export const scheduleKeys = {
  range: (from: string, to: string) => ['schedule', from, to] as const,
  month: (month: string) => ['calendar', month] as const,
  /** 경조사를 쓰거나 지우면 모든 달을 다시 받는다 */
  all: ['calendar'] as const,
}

export const createScheduleQueries = (api: ScheduleApi) => ({
  /**
   * 오늘과 지난 2주. 날짜 오름차순으로 오므로 마지막 칸이 오늘이다.
   * 오늘 패널 · 히어로 요약 · 전체 일정 창이 같은 요청 하나를 나눠 쓴다.
   */
  recent: (today: string) => {
    const from = addDays(today, -SCHEDULE_PAST_DAYS)
    return queryOptions({
      queryKey: scheduleKeys.range(from, today),
      queryFn: ({ signal }) => api.range(from, today, { signal }),
      staleTime: FLOW_STALE,
    })
  },
})

export const createCalendarQueries = (api: CalendarApi) => ({
  /**
   * 'YYYY-MM' 달 — 플로우 일정과 허브 경조사 · 행사를 함께 받아 합친다. 한쪽이 실패해도 다른 쪽은 보이고(settleCalendar),
   * 둘 다 실패해야 달 전체를 못 받은 것으로 본다. 화면은 일정 목록(select)을, 못 받은 쪽이 궁금한 곳(작성 창)은 select 를 덮어 CalendarMonth 를 받는다.
   * 달을 넘겨도 앞서 받은 달은 캐시에서 바로 그린다
   */
  month: (month: string) =>
    queryOptions({
      queryKey: scheduleKeys.month(month),
      queryFn: async ({ signal }) => {
        const [flow, entries] = await Promise.allSettled([api.month(month, { signal }), api.manual(month, { signal })])
        return settleCalendar(flow, entries)
      },
      // 한쪽을 못 받은 달은 다음에 볼 때 바로 다시 받는다
      staleTime: (q) => (q.state.data?.failed ? 0 : FLOW_STALE),
      select: (m) => m.events,
    }),
})

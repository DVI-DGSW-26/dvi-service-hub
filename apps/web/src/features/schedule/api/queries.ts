// 오늘의 일정 · 회사 캘린더 데이터 훅

import { queryOptions } from '@tanstack/react-query'
import { calendarApi, scheduleApi } from './schedule'
import { settleCalendar } from '../lib/entries'
import { FLOW_STALE } from '@/shared/constants'
import { addDays } from '@/shared/lib'
import { alreadyGone, useWrite } from '@/shared/api'
import type { CalendarEntryInput } from '@/shared/types'

/** 오늘의 일정 창에서 넘겨 보는 지난 날 수 (오늘 포함 15일 — 서버 한도 31일) */
export const SCHEDULE_PAST_DAYS = 14

const scheduleKeys = {
  range: (from: string, to: string) => ['schedule', from, to] as const,
  month: (month: string) => ['calendar', month] as const,
  /** 경조사를 쓰거나 지우면 모든 달을 다시 받는다 */
  all: ['calendar'] as const,
}

export const scheduleQueries = {
  /**
   * 오늘과 지난 2주. 날짜 오름차순으로 오므로 마지막 칸이 오늘이다.
   * 오늘 패널 · 히어로 요약 · 전체 일정 창이 같은 요청 하나를 나눠 쓴다.
   */
  recent: (today: string) => {
    const from = addDays(today, -SCHEDULE_PAST_DAYS)
    return queryOptions({
      queryKey: scheduleKeys.range(from, today),
      queryFn: ({ signal }) => scheduleApi.range(from, today, { signal }),
      staleTime: FLOW_STALE,
    })
  },
}

export const calendarQueries = {
  /**
   * 'YYYY-MM' 달 — 플로우 일정과 허브 경조사 · 행사를 함께 받아 합친다. 한쪽이 실패해도 다른 쪽은 보이고(settleCalendar),
   * 둘 다 실패해야 달 전체를 못 받은 것으로 본다. 화면은 일정 목록(select)을, 못 받은 쪽이 궁금한 곳(작성 창)은 select 를 덮어 CalendarMonth 를 받는다.
   * 달을 넘겨도 앞서 받은 달은 캐시에서 바로 그린다
   */
  month: (month: string) =>
    queryOptions({
      queryKey: scheduleKeys.month(month),
      queryFn: async ({ signal }) => {
        const [flow, entries] = await Promise.allSettled([calendarApi.month(month, { signal }), calendarApi.manual(month, { signal })])
        return settleCalendar(flow, entries)
      },
      // 한쪽을 못 받은 달은 다음에 볼 때 바로 다시 받는다
      staleTime: (q) => (q.state.data?.failed ? 0 : FLOW_STALE),
      select: (m) => m.events,
    }),
}

export const useCreateCalendarEntry = () => useWrite((input: CalendarEntryInput) => calendarApi.create(input), scheduleKeys.all)
export const useDeleteCalendarEntry = () => useWrite((id: string) => calendarApi.remove(id).catch(alreadyGone), scheduleKeys.all)

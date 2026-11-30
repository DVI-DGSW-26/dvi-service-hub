// 오늘의 일정 · 회사 캘린더 데이터 훅

import { queryOptions } from '@tanstack/react-query'
import { calendarApi, scheduleApi } from './schedule'
import { mergeCalendar } from '../lib/entries'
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
   * 'YYYY-MM' 달 — 플로우 일정과 허브 경조사 · 행사를 함께 받아 합친다. 둘 중 하나라도 실패하면 달 전체를 못 받은 것으로 본다.
   * 달을 넘겨도 앞서 받은 달은 캐시에서 바로 그린다
   */
  month: (month: string) =>
    queryOptions({
      queryKey: scheduleKeys.month(month),
      queryFn: async ({ signal }) => {
        const [flow, entries] = await Promise.all([calendarApi.month(month, { signal }), calendarApi.manual(month, { signal })])
        return mergeCalendar(flow, entries)
      },
      staleTime: FLOW_STALE,
    }),
}

export const useCreateCalendarEntry = () => useWrite((input: CalendarEntryInput) => calendarApi.create(input), scheduleKeys.all)
export const useDeleteCalendarEntry = () => useWrite((id: string) => calendarApi.remove(id).catch(alreadyGone), scheduleKeys.all)

// 오늘의 일정 · 회사 캘린더 데이터 훅
// API 함수 · 열쇠(queryKey) · queryOptions 는 @dvi/core 에 있다. 여기서는 웹의 http(hubApi)를 넣고 쓰기 훅을 붙인다.

import { createCalendarApi, createCalendarQueries, createScheduleApi, createScheduleQueries, scheduleKeys } from '@dvi/core'
import { alreadyGone, hubApi, useWrite } from '@/shared/api'
import type { CalendarEntryInput } from '@/shared/types'

const calendarApi = createCalendarApi(hubApi)

export const scheduleQueries = createScheduleQueries(createScheduleApi(hubApi))
export const calendarQueries = createCalendarQueries(calendarApi)

export const useCreateCalendarEntry = () => useWrite((input: CalendarEntryInput) => calendarApi.create(input), scheduleKeys.all)
export const useDeleteCalendarEntry = () => useWrite((id: string) => calendarApi.remove(id).catch(alreadyGone), scheduleKeys.all)

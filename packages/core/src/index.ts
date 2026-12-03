// @dvi/core — 웹 · 휴대폰 앱 · 데스크톱이 함께 쓰는, 플랫폼을 모르는 코드.
// DOM · window · localStorage · react-dom · CSS · 컴포넌트는 두지 않는다(tsconfig 의 lib 에 DOM 이 없어 쓰면 걸린다).
//
// API 는 앱이 만든 http 를 넣어 쓴다:
//   const notices = createNoticeQueries(createNoticesApi(http))
//   useQuery(notices.list())

// 공통 — http 모양 · 오류 · 데이터 모양
export { seg, unwrap } from './shared/http.ts'
export type { Envelope, Http, Opts, RequestConfig } from './shared/http.ts'
export { ApiError, isApiError } from './shared/errors.ts'
export type { ApiErrorCode, ErrorSource } from './shared/errors.ts'
export { alreadyGone } from './shared/alreadyGone.ts'
export { FLOW_STALE } from './shared/cache.ts'
export type * from './shared/types.ts'

// 문구 사전 · 다국어
export { ko } from './i18n/messages/ko.ts'
export type { Messages } from './i18n/messages/ko.ts'
export { en } from './i18n/messages/en.ts'
export { LANGS, LOCALE } from './i18n/langs.ts'
export { interpolate } from './i18n/interpolate.ts'
export { checkMessages } from './i18n/check.ts'
export type { Lang, Plural, Vars } from './i18n/types.ts'

// 날짜 · 시각 표기 · 달력 계산 · 공휴일
export { addDays, addMonths, dtf, eventsOn, fromIso, inMonth, monthKey, monthOf, monthTitle, monthWeeks, pad, toIso, weekdayNames } from './format/calendar.ts'
export type { Month } from './format/calendar.ts'
export { clockTime, dateTime, dateTimeRange, duration, formatDate, longToday, monthDay, nowMinutes, shortDate, toMinutes } from './format/format.ts'
export { isHoliday, lunarHoliday, monthDay as holidayMonthDay } from './format/holidays.ts'

// 기능마다 — API 함수(create*Api) · 열쇠(*Keys) · queryOptions(create*Queries) · 순수 로직
export { accountKeys, createAccountApi, createAccountQueries } from './domains/account.ts'
export type { AccountApi, FetchMe } from './domains/account.ts'
export { createNoticeQueries, createNoticesApi, noticeKeys } from './domains/notices.ts'
export type { NoticesApi } from './domains/notices.ts'
export { createCalendarApi, createCalendarQueries, createScheduleApi, createScheduleQueries, scheduleKeys } from './domains/schedule.ts'
export type { CalendarApi, ScheduleApi } from './domains/schedule.ts'
export { entryRangeError, mergeCalendar, settleCalendar } from './domains/calendarEntries.ts'
export type { CalendarMonth } from './domains/calendarEntries.ts'
export { endOf, startOf, statusOf } from './domains/scheduleStatus.ts'
export type { ScheduleStatus } from './domains/scheduleStatus.ts'
export { todayRows } from './domains/todayRows.ts'
export { greetings, plainGreeting } from './domains/greetings.ts'
export type { GreetingContext } from './domains/greetings.ts'
export { createMaintenanceApi, createMaintenanceQueries, maintenanceKeys } from './domains/maintenance.ts'
export type { MaintenanceApi } from './domains/maintenance.ts'
export { createNewsApi, createNewsQueries, NEWS_PAGE } from './domains/news.ts'
export type { NewsApi } from './domains/news.ts'
export { createFlowApi, createFlowQueries } from './domains/flow.ts'
export type { FlowApi, FlowPost, FlowPostPage } from './domains/flow.ts'
export { createServiceQueries, createServicesApi, serviceKeys } from './domains/services.ts'
export type { Access, AdminService, AuthMode, Category, HubMe, Service, ServiceInput, ServiceLink, ServicesApi } from './domains/services.ts'

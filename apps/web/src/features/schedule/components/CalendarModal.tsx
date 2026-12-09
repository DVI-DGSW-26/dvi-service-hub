import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { addMonths, eventsOn, fromIso, inMonth, monthKey, monthOf, monthTitle, type Month } from '@/shared/lib'
import { longToday, shortDate, useTitle } from '@/shared/format'
import { calendarQueries } from '../api/queries'
import { useMonthSwipe, type Dir } from '../hooks/useMonthSwipe'
import type { CalendarEntryKind, CalendarEvent } from '@/shared/types'
import { DV_BUTTON, DV_MODAL_EYEBROW, DV_MODAL_TITLE, DV_SIZE, Modal, useSheetSettled } from '@/shared/ui'
import { EventDot, MonthGrid, WeekdayRow } from './MonthGrid'

interface CalendarModalProps {
  open: boolean
  /** 열 때 고를 날짜 (YYYY-MM-DD) — 그 달로 연다 */
  start: string
  today: string
  onClose: () => void
}

/**
 * 회사 캘린더 크게 보기. 달력 칸마다 일정 이름을 보여주고, 좌우로 밀거나 ← → 키 · 버튼으로 달을 넘긴다.
 * 오른쪽(좁은 화면은 아래)에는 고른 날짜와 그달 전체 목록 — 칸에 다 못 담은 이름도 여기서 본다.
 */
export function CalendarModal({ open, start, today, onClose }: CalendarModalProps) {
  const titleId = useId()
  const { t, f, lang, locale } = useI18n()
  const title = useTitle()
  const [month, setMonth] = useState(() => monthOf(fromIso(start)))
  const [selected, setSelected] = useState(start)
  // 세 장(앞 · 이번 · 다음 달)이 각자 받은 것과 같은 캐시다. 닫힌 뒤에도 붙어 있어 열려 있을 때만 받는다
  const { data } = useQuery({ ...calendarQueries.month(monthKey(month)), enabled: open })
  const events = data ?? []
  const dayItems = eventsOn(events, selected)

  const { ahead, go, viewportRef, trackRef, bind } = useMonthSwipe((dir) => {
    const next = addMonths(month, dir)
    setMonth(next)
    // 고른 날이 새 달에 없으면 — 오늘이 그 달이면 오늘, 아니면 1일
    setSelected((s) => (inMonth(s, next) ? s : inMonth(today, next) ? today : `${monthKey(next)}-01`))
  }, open)
  const settled = useSheetSettled(open, viewportRef)

  const select = (iso: string) => {
    setSelected(iso)
    // 앞뒤 달 칸을 누르면 그 달로 넘긴다
    if (!inMonth(iso, month)) go(iso < monthKey(month) ? -1 : 1)
  }

  const goToday = () => {
    const target = monthOf(fromIso(today))
    const diff = (target.y - month.y) * 12 + (target.m - month.m)
    if (Math.abs(diff) === 1) go(diff as Dir)
    else if (diff) setMonth(target)
    setSelected(today)
  }

  const counts = f(t.calendar.eventCount, { count: events.length })
  // 디비전 — 달 넘기기 · 오늘은 Secondary 버튼(40px, 6px 모서리)
  const arrow =
    `grid size-11 flex-none cursor-pointer place-items-center rounded-xl text-fg ring-1 ring-line transition-[background-color,scale] duration-150 hover:bg-subtle active:scale-90 dv:size-10 dv:rounded-md dv:[&>svg]:size-[18px] ${DV_BUTTON.secondary}`
  // 넓은 화면은 제목 옆, 휴대폰 시트는 맨 아래(엄지 자리)에 같은 버튼을 둔다
  const prevButton = (
    <button type="button" onClick={() => go(-1)} aria-label={t.calendar.prev} className={arrow}>
      <ChevronLeft className="size-5" aria-hidden="true" />
    </button>
  )
  const nextButton = (
    <button type="button" onClick={() => go(1)} aria-label={t.calendar.next} className={arrow}>
      <ChevronRight className="size-5" aria-hidden="true" />
    </button>
  )
  // 오늘이 있는 달로 가서 오늘을 고른다
  const todayButton = (
    <button
      type="button"
      onClick={goToday}
      className={`h-11 cursor-pointer rounded-xl px-4 text-[15px] font-semibold ring-1 ring-line transition-[background-color,scale] duration-150 hover:bg-subtle active:scale-95 ${DV_SIZE.md} ${DV_BUTTON.secondary}`}
    >
      {t.calendar.today}
    </button>
  )

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} full>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-none flex-wrap items-end justify-between gap-4 border-b border-line p-5 pr-16 sm:p-7 sm:pr-20 dv:px-6 dv:py-5 dv:pr-16 dv:sm:px-6 dv:sm:py-5 dv:sm:pr-16">
          <div className="min-w-0">
            <p className={`text-[15px] font-semibold text-accent ${DV_MODAL_EYEBROW}`}>
              {t.calendar.title} · {t.calendar.today} {longToday(fromIso(today), lang)}
            </p>
            <h2 id={titleId} className={`mt-1.5 text-[clamp(22px,2.4vw,30px)]/[1.3] font-bold tracking-[-0.025em] ${DV_MODAL_TITLE}`} aria-live="polite">
              {monthTitle(addMonths(month, ahead), locale)}
            </h2>
            <p className="mt-1 text-base text-muted dv:text-sm">{counts}</p>
          </div>
          <div className="flex items-center gap-2 max-sm:hidden">
            {todayButton}
            {prevButton}
            {nextButton}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col @3xl:flex-row">
          <div className="flex h-[58%] flex-none flex-col px-2 pt-3 pb-2 sm:px-5 @3xl:h-auto @3xl:flex-1">
            <WeekdayRow className="mb-2" />
            {/* 세로 스크롤은 브라우저에, 가로 밀기는 여기서 */}
            <div ref={viewportRef} className="min-h-0 flex-1 touch-pan-y overflow-hidden select-none" {...bind}>
              <div ref={trackRef} className="flex h-full" style={{ transform: 'translate3d(-100%,0,0)' }}>
                {([-1, 0, 1] as const).map((offset) => {
                  const m = addMonths(month, offset)
                  // 보이는 달은 처음부터, 화면 밖의 앞 · 뒤 달은 시트가 다 열린 뒤에 그린다 — 세 장(칸 120여 개)을 한 번에 그리면 첫 그림이 무거워 시트가 튀어 나왔다
                  if (offset !== 0 && !settled) return <div key={offset} className="h-full w-full flex-none" />
                  return (
                    <MonthPane
                      key={monthKey(m)}
                      month={m}
                      today={today}
                      selected={selected}
                      onSelect={select}
                      // 옆 달은 넘기는 동안 보이기만 한다 — Tab 으로 들어가지 않게
                      inert={offset !== 0}
                      enabled={open}
                    />
                  )
                })}
              </div>
            </div>
            <p className="mt-2 hidden text-center text-[13px] text-muted sm:block dv:text-xs dv:text-fg-subtle">{t.calendar.swipeHint}</p>
          </div>

          <aside className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-5 py-5 @3xl:w-96 @3xl:flex-none @3xl:border-t-0 @3xl:border-l">
            <h3 className="text-base font-bold dv:font-semibold">{selected === today ? `${t.calendar.today} · ${shortDate(selected, lang)}` : longToday(fromIso(selected), lang)}</h3>
            {dayItems.length ? (
              <ul className="mt-3 space-y-2">
                {dayItems.map((e) => (
                  <EventRow key={e.id} event={e} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[15px] text-muted dv:text-sm">{t.calendar.dayEmpty}</p>
            )}

            <h3 className="mt-7 text-sm font-bold text-muted dv:mt-6 dv:text-[0.6875rem] dv:font-semibold dv:tracking-wide dv:text-fg-subtle">{t.calendar.monthList}</h3>
            {events.length ? (
              <ul className="mt-2 space-y-0.5">
                {events.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(inMonth(e.date, month) ? e.date : `${monthKey(month)}-01`)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-subtle"
                    >
                      <span className="w-[4.5rem] flex-none text-[13px] text-muted tabular-nums dv:text-xs">{shortDate(e.date, lang)}</span>
                      <EventDot event={e} className="size-2.5" />
                      <span className="min-w-0 truncate text-[15px] dv:text-sm">{title(e.title)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[15px] text-muted dv:text-sm">{t.calendar.monthEmpty}</p>
            )}
          </aside>
        </div>

        {/* 휴대폰 시트는 위와 같은 묶음을 엄지가 닿는 오른쪽 아래에 */}
        <div className="flex flex-none items-center justify-end gap-2 border-t border-line px-5 py-3 sm:hidden">
          {todayButton}
          {prevButton}
          {nextButton}
        </div>
      </div>
    </Modal>
  )
}

/** 넘기는 세 장 중 한 장 — 달마다 따로 불러와서, 옆 달도 미리 받아 둔다 */
function MonthPane({ month, today, selected, onSelect, inert, enabled }: { month: Month; today: string; selected: string; onSelect: (iso: string) => void; inert: boolean; enabled: boolean }) {
  const { data } = useQuery({ ...calendarQueries.month(monthKey(month)), enabled })
  return (
    <div className="h-full w-full flex-none" inert={inert}>
      <MonthGrid month={month} events={data ?? []} today={today} variant="full" selected={selected} onSelect={onSelect} className="h-full" />
    </div>
  )
}

/** 고른 날짜의 일정 한 줄 — 여러 날 일정이면 기간을 함께. 허브 경조사 · 행사는 종류 · 내용 · 링크까지 */
function EventRow({ event: e }: { event: CalendarEvent }) {
  const { t, f, lang } = useI18n()
  const title = useTitle()
  // 하루짜리는 기간을 적지 않는다 — 캘린더 API 에는 시각이 없어 '하루 일정'으로 적으면 시각이 있는 플로우 일정도 종일처럼 읽혔다
  const period = e.end && e.end !== e.date ? f(t.calendar.period, { start: shortDate(e.date, lang), end: shortDate(e.end, lang) }) : undefined
  const kind = e.source === 'hub' ? t.calendar.kind[e.kind as CalendarEntryKind] : undefined
  const meta = [kind, period].filter(Boolean).join(' · ')
  return (
    <li className="flex items-start gap-3 rounded-2xl bg-subtle p-3 ring-1 ring-line dv:rounded-lg">
      <span className="grid size-9 flex-none place-items-center rounded-xl bg-raised ring-1 ring-line dv:rounded-lg dv:bg-surface">
        <EventDot event={e} className="size-3" />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold dv:text-sm dv:font-semibold">{title(e.title)}</span>
        {meta && <span className="mt-0.5 block text-[13px] text-muted dv:text-xs">{meta}</span>}
        {e.body && <span className="mt-1.5 block text-sm/relaxed whitespace-pre-line break-keep">{e.body}</span>}
        {e.url && (
          <a href={e.url} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-0.5 text-sm font-semibold text-accent hover:underline">
            {t.calendar.open}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
        )}
      </span>
    </li>
  )
}

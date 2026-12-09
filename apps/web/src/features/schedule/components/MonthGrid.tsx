import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useI18n } from '@/shared/i18n'
import { eventsOn, inMonth, monthWeeks, toIso, weekdayNames, type Month } from '@/shared/lib'
import { longToday, useTitle } from '@/shared/format'
import type { CalendarEvent } from '@/shared/types'

/** 모달 칸에 이름으로 보여줄 개수 — 나머지는 '+n' */
const CHIPS = 3
/** 홈 카드 날짜 칸 사이를 옮기는 방향키 — 한 칸 · 한 주 */
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/**
 * 일정 색 점 — 플로우 일정 색(color), 없으면 강조색. 칸 · 점 · 목록이 같은 색을 쓴다.
 * 플로우는 분류 이름을 주지 않아 색으로만 구분한다 (명세 4.1).
 */
export function EventDot({ event, className = 'size-2' }: { event: CalendarEvent; className?: string }) {
  return (
    <span
      className={`flex-none rounded-full ${event.color ? '' : 'bg-accent-fill'} ${className}`}
      style={event.color ? { backgroundColor: event.color } : undefined}
      aria-hidden="true"
    />
  )
}

/** 일정이 있는 날 표시 — 홈 카드는 일정 수 · 색과 상관없이 점 하나(일정이 많으면 색 점이 날마다 셋씩 붙어 어지럽다). 색 · 이름은 크게 보기에서 */
export function DayDot() {
  return <span className="size-1.5 flex-none rounded-full bg-fg/35" aria-hidden="true" />
}

/** 칸 안 이름표 바탕 — 일정 색을 옅게 */
const chipStyle = (e: CalendarEvent) => (e.color ? { backgroundColor: `color-mix(in oklab, ${e.color} 18%, transparent)` } : undefined)

/** 요일 머리줄. 모달에서는 넘겨지는 달 밖에 따로 둔다 */
export function WeekdayRow({ className = '' }: { className?: string }) {
  const { locale } = useI18n()
  return (
    <div className={`grid grid-cols-7 text-center text-[13px] font-semibold text-muted ${className}`} aria-hidden="true">
      {weekdayNames(locale).map((w, i) => (
        <span key={w} className={i === 0 ? 'text-danger' : ''}>
          {w}
        </span>
      ))}
    </div>
  )
}

interface MonthGridProps {
  month: Month
  events: CalendarEvent[]
  /** 오늘 (YYYY-MM-DD) */
  today: string
  /** compact: 홈 카드 — 숫자와 점만 · full: 크게 보기 — 칸마다 이름 */
  variant: 'compact' | 'full'
  selected?: string
  onSelect: (iso: string) => void
  className?: string
}

/**
 * 한 달 달력. 칸을 누르면 그날을 고른다(홈 카드에서는 크게 보기를 그날로 연다).
 * 화면낭독기는 칸마다 '날짜, n건'으로 읽는다.
 */
export function MonthGrid({ month, events, today, variant, selected, onSelect, className = '' }: MonthGridProps) {
  const { t, f, lang } = useI18n()
  const title = useTitle()
  const full = variant === 'full'
  const weeks = monthWeeks(month, full)
  const days = weeks.flat().map(toIso)
  // 홈 카드는 날짜 칸 하나만 Tab 으로 들어가고(오늘, 없으면 1일) 칸 사이는 방향키로 옮긴다 — 42칸을 Tab 으로 다 지나야 다음 위젯으로 갔다.
  // 크게 보기(full)는 ← → 가 달 넘기기라(useMonthSwipe) 그대로 둔다
  const [cursor, setCursor] = useState('')
  const current = days.includes(cursor) ? cursor : days.includes(today) ? today : (days.find((d) => inMonth(d, month)) ?? days[0])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[e.key]
    if (full || !step || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    const next = Math.max(0, Math.min(days.length - 1, days.indexOf(current) + step))
    setCursor(days[next])
    e.currentTarget.querySelectorAll('button')[next].focus()
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 안쪽 날짜 버튼에서 올라오는 방향키만 받는다
    <div
      onKeyDown={onKeyDown}
      className={`grid grid-cols-7 ${full ? '' : 'gap-y-0.5'} ${className}`}
      style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))`, '--weeks': weeks.length } as CSSProperties}
    >
      {weeks.flat().map((date) => {
        const iso = toIso(date)
        const own = inMonth(iso, month)
        const items = own ? eventsOn(events, iso) : []
        const isToday = iso === today
        const isSelected = iso === selected
        const sunday = date.getDay() === 0
        const name = [longToday(date, lang), items.length ? f(t.calendar.dayCount, { count: items.length }) : ''].filter(Boolean).join(', ')

        // 이번 달이 아닌 날 — 클래식은 칸째 흐리게, 디비전은 흐리지 않고 fg-muted 글자로(흐리면 2.15:1 이라 날짜를 읽기 어렵다)
        // 홈 카드의 날짜 동그라미는 줄 높이(달력 높이 100cqh ÷ 주 수)에서 점 자리(0.5rem)를 뺀 만큼까지 줄어든다 — 휴대폰 크게(4×4)는 줄이 낮아 찌그러졌다
        const number = (
          <span
            className={`grid place-items-center rounded-full font-semibold tabular-nums ${full ? 'size-7 text-sm' : 'size-[min(1.75rem,calc(100cqh/var(--weeks)-0.5rem))] flex-none text-[13px] fit:size-6'} ${
              isToday ? 'bg-accent-fill text-white' : sunday && own ? 'text-danger' : own ? '' : 'dv:text-fg-muted'
            }`}
          >
            {date.getDate()}
          </span>
        )
        const dots = items.length > 0 && (
          <span className={`flex justify-center gap-0.5 ${full ? 'sm:hidden' : ''}`} aria-hidden="true">
            {full ? items.slice(0, 3).map((e) => <EventDot key={e.id} event={e} className="size-1.5" />) : <DayDot />}
          </span>
        )

        if (!full) {
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelect(iso)}
              onFocus={() => setCursor(iso)}
              tabIndex={iso === current ? 0 : -1}
              aria-label={name}
              title={items.map((e) => title(e.title)).join('\n') || undefined}
              className={`flex min-h-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-0.5 transition-colors hover:bg-subtle ${own ? '' : 'opacity-35 dv:opacity-100'}`}
            >
              {number}
              {dots || <span className="h-1.5" aria-hidden="true" />}
            </button>
          )
        }

        return (
          <button
            key={iso}
            type="button"
            onClick={() => onSelect(iso)}
            aria-label={name}
            aria-pressed={isSelected}
            className={`flex min-h-0 cursor-pointer flex-col gap-1 overflow-hidden border-t border-line p-1 text-left transition-colors max-sm:gap-0.5 max-sm:py-0.5 sm:p-1.5 ${
              isSelected ? 'bg-accent-soft' : 'hover:bg-subtle'
            } ${own ? '' : 'opacity-35 dv:opacity-100'}`}
          >
            <span className="flex justify-center">{number}</span>
            {dots}
            <span className="hidden min-h-0 flex-col gap-1 sm:flex">
              {items.slice(0, CHIPS).map((e) => (
                <span
                  key={e.id}
                  className={`flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] font-semibold ${e.color ? '' : 'bg-accent-soft text-accent'}`}
                  style={chipStyle(e)}
                >
                  <EventDot event={e} />
                  <span className="truncate">{title(e.title)}</span>
                </span>
              ))}
              {items.length > CHIPS && (
                <span className="px-1.5 text-xs font-semibold text-muted">{f(t.calendar.more, { count: items.length - CHIPS })}</span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

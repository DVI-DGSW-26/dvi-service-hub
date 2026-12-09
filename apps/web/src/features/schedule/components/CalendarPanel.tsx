import { useQuery } from '@tanstack/react-query'
import { CalendarHeart, Maximize2, PenLine } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { useNow, useClipRows, useLazyModal } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { dtf, eventsOn, lazyPreload, monthKey, monthOf, monthTitle, toIso, whenIdle } from '@/shared/lib'
import { longToday, shortDate, useTitle } from '@/shared/format'
import { isMini, type StackSize } from '@/shared/widget'
import { calendarQueries } from '../api/queries'
import type { CalendarMonth } from '../lib/entries'
import { useCanWrite } from '@/features/systems'
import type { CalendarEvent } from '@/shared/types'
import { CountTag, DV_BUTTON, DV_CHIP, DV_SIZE, DV_TONE, MiniPanel, Panel, SMALL_BODY, SmallPanel, SourceTag, LoadError, Skeleton } from '@/shared/ui'
import { DayDot, EventDot, MonthGrid, WeekdayRow } from './MonthGrid'

// 첫 화면 번들에서 빼고 한가할 때 미리 받는다 — 처음 누를 때 받고 기다리느라 늦게 열렸다
const CalendarModal = lazyPreload(() => import('./CalendarModal').then((m) => ({ default: m.CalendarModal })))
const CalendarComposer = lazyPreload(() => import('./CalendarComposer').then((m) => ({ default: m.CalendarComposer })))


/**
 * 회사 캘린더 — 플로우 "대외업무 공유방"의 이번 달 일정과 허브에 올린 경조사 · 행사를 점으로 보여준다.
 * 플로우 일정은 조회만(등록 · 수정은 플로우에서), 경조사 · 행사는 calendar:write 가 있으면 여기서 쓴다(보통 크기에서).
 * 날짜를 누르거나 오른쪽 위 버튼을 누르면 크게 보기(달마다 좌우로 넘기는 모달)가 열린다.
 * 아래 줄은 오늘부터 가장 가까운 일정 하나와 남은 개수. 한 화면 모드(fit) · 좁은 화면 크게(4×4)에서는 남는 높이에 맞춰 칸이 줄어든다.
 * 좁은 화면 넓게(4×2)는 오늘 날짜와 다가오는 일정, 보통(4×3)은 이번 주와 다가오는 일정 — 달력 한 달은 그 높이에 들어가지 않는다.
 */
export function CalendarPanel({ size, className = '' }: { size?: StackSize; className?: string }) {
  const { t, f, lang, locale } = useI18n()
  const title = useTitle()
  const now = useNow()
  const month = monthOf(now)
  const today = toIso(now)
  // 못 받은 쪽(failed)도 보려고 달 전체를 받는다 — 작성 창(CalendarComposer)과 같은 방식
  const { data, isPending: loading, error } = useQuery({ ...calendarQueries.month(monthKey(month)), select: (m: CalendarMonth) => m })
  const modal = useLazyModal(CalendarModal.preload)
  const composer = useLazyModal(CalendarComposer.preload)
  const canWrite = useCanWrite('calendar:write')
  const [start, setStart] = useState(today)
  useEffect(() => whenIdle(() => void CalendarModal.preload().catch(() => undefined)), [])
  // 작성 창도 쓸 수 있는 사람에게만 한가할 때 미리 받는다 — 누른 뒤 받는 동안(useLazyModal 이 받은 뒤 연다)에는 아무 반응이 없다
  useEffect(() => {
    if (canWrite) whenIdle(() => void CalendarComposer.preload().catch(() => undefined))
  }, [canWrite])
  const events = data?.events ?? []
  // 플로우 · 경조사 중 한쪽만 못 받은 달 — 받은 쪽만 보이니 빠진 쪽이 있다고 알린다. 다시 시도는 LoadError 가 이 달도 다시 받는다.
  // 좁은 화면 고정 칸 · 한 화면 모드(fit)는 버튼 높이만큼 일정 줄 · 달력이 눌려 글 한 줄만 — 못 받은 달은 다음에 볼 때 저절로 다시 받는다(queries 의 staleTime)
  const partialText = data?.failed && (data.failed.source === 'flow' ? t.calendar.partial.flow : t.calendar.partial.hub)
  const partialLine = (className: string) => <p className={`mt-1.5 flex-none truncate text-xs text-muted ${className}`}>{partialText}</p>
  const partial =
    partialText &&
    (size ? (
      partialLine('')
    ) : (
      <>
        <LoadError message={partialText} className="mt-2 text-xs fit:hidden" />
        {partialLine('hidden fit:block')}
      </>
    ))
  // 오늘부터 이달 끝까지. 아래 줄은 높이가 늘 같도록 가장 가까운 하나만 쓰고 나머지는 '외 n건' 으로 — 전체는 크게 보기에서
  const [next, ...later] = events.filter((e) => (e.end ?? e.date) >= today) as [CalendarEvent?, ...CalendarEvent[]]

  const openAt = (iso: string) => {
    setStart(iso)
    modal.show()
  }
  // 다가오는 일정 줄 — 넓게 · 보통에서 들어가는 만큼(useClipRows)
  const rows = useClipRows<HTMLUListElement>(size === 'w' || size === 'm')
  const upcoming = next ? (
    <ul ref={rows} className="min-h-0 flex-1 overflow-hidden">
      {[next, ...later].map((e) => (
        <li key={e.id}>
          <button
            type="button"
            onClick={() => openAt(e.date < today ? today : e.date)}
            className="-mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-subtle"
          >
            <EventDot event={e} className="size-2.5 flex-none" />
            <span className="min-w-0 truncate text-[15px] font-semibold dv:text-sm dv:font-medium">{title(e.title)}</span>
            <span className="ml-auto flex-none text-[13px] text-muted dv:text-xs">{e.date <= today ? t.calendar.today : shortDate(e.date, lang)}</span>
          </button>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-muted break-keep">{events.length ? t.calendar.noneLeft : t.calendar.monthEmpty}</p>
  )
  const bigView = modal.mounted && (
    <Suspense>
      <CalendarModal key={modal.key} open={modal.open} start={start} today={today} onClose={modal.close} />
    </Suspense>
  )

  // 아주 작은 칸 — 오늘 날짜, 한 줄 띠면 다가오는 일정까지. 누르면 크게 보기
  if (isMini(size)) {
    return (
      <MiniPanel
        size={size}
        title={t.calendar.title}
        icon={CalendarHeart}
        value={now.getDate()}
        detail={next ? `${next.date <= today ? t.calendar.today : shortDate(next.date, lang)} · ${title(next.title)}` : loading || error ? undefined : events.length ? t.calendar.noneLeft : t.calendar.monthEmpty}
        onClick={() => openAt(next && next.date > today ? next.date : today)}
        className={className}
      >
        {bigView}
      </MiniPanel>
    )
  }

  // 넓게(4×2) — 왼쪽에 오늘 요일 · 날짜를 크게, 오른쪽에 다가오는 일정
  if (size === 'w') {
    return (
      <SmallPanel title={t.calendar.title} icon={CalendarHeart} className={className}>
        <div className="flex min-h-0 flex-1 gap-4">
          <button type="button" onClick={() => openAt(today)} aria-haspopup="dialog" aria-label={t.calendar.expand} className={`${SMALL_BODY} flex-none`}>
            <span className="text-[13px] font-bold text-accent dv:text-xs dv:font-semibold">{dtf(locale, { weekday: 'long' }).format(now)}</span>
            <span className="text-[34px]/none font-bold tracking-[-0.03em] tabular-nums dv:text-3xl/none dv:tracking-normal">{now.getDate()}</span>
          </button>
          <div className="flex min-w-0 flex-1 flex-col border-l border-line pl-4">
            {loading ? <Skeleton className="h-16 w-full" /> : error ? <LoadError error={error} className="text-sm" /> : upcoming}
            {partial}
          </div>
        </div>
        {bigView}
      </SmallPanel>
    )
  }

  // 작게 — iOS 캘린더 작은 위젯처럼 오늘 요일 · 날짜를 크게, 아래에 다가오는 일정 하나. 누르면 크게 보기
  if (size === 's') {
    return (
      <SmallPanel title={t.calendar.title} icon={CalendarHeart} className={className}>
        <button type="button" onClick={() => openAt(next && next.date > today ? next.date : today)} aria-haspopup="dialog" aria-label={t.calendar.expand} className={SMALL_BODY}>
          <span className="text-[13px] font-bold text-accent dv:text-xs dv:font-semibold">{dtf(locale, { weekday: 'long' }).format(now)}</span>
          <span className="text-[34px]/none font-bold tracking-[-0.03em] tabular-nums dv:text-3xl/none dv:tracking-normal">{now.getDate()}</span>
          <span className="mt-auto w-full pt-3">
            {loading ? (
              <Skeleton className="h-9 w-full" />
            ) : error ? (
              <LoadError error={error} className="text-sm" />
            ) : next ? (
              <>
                <span className="flex items-center gap-1.5">
                  <EventDot event={next} className="size-2 flex-none" />
                  <span className="truncate text-sm font-semibold">{title(next.title)}</span>
                </span>
                <span className="block text-[13px] text-muted dv:text-xs">
                  {next.date <= today ? t.calendar.today : shortDate(next.date, lang)}
                  {later.length > 0 && ` · ${f(t.calendar.later, { count: later.length })}`}
                </span>
              </>
            ) : (
              <span className="block text-[13px] text-muted break-keep dv:text-xs">{events.length ? t.calendar.noneLeft : t.calendar.monthEmpty}</span>
            )}
          </span>
        </button>
        {bigView}
      </SmallPanel>
    )
  }

  // 디비전 — 카드 제목 줄의 Small 버튼(PDF 7.7) · 아이콘만 있는 Ghost 버튼
  const composeButton =
    `flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft ${DV_SIZE.sm} dv:text-brand-fg dv:hover:bg-surface-2`
  const iconButton =
    `grid size-9 cursor-pointer place-items-center rounded-xl text-muted transition-[background-color,color,scale] duration-150 hover:bg-subtle hover:text-fg active:scale-90 dv:rounded-md ${DV_BUTTON.ghost}`

  return (
    <Panel
      title={t.calendar.title}
      icon={CalendarHeart}
      meta={
        <>
          {/* 날짜는 옆 '오늘' 표시에 있다 — 좁은 칸에서는 월을 빼 제목 줄이 두세 줄로 늘어 달력 · 다가오는 일정을 밀어내지 않게.
              좁은 화면 보통(4×3) · 크게(4×4)와 넓은 화면 칸(size 없음, 가장 작은 6칸 폭이면 한 화면 높이에서 다가오는 일정 줄이 잘렸다) */}
          <span className={!size || size === 'm' || size === 'l' ? 'contents @max-[24rem]:hidden' : 'contents'}>
            <CountTag>{monthTitle(month, locale)}</CountTag>
          </span>
          {/* 오늘 — 달력 칸의 파란 테두리와 같은 날. 폭 360px 휴대폰의 크게(4×4)는 빼서 제목 줄을 한 줄로 — 오늘은 달력에 동그라미로 있다 */}
          <span className={size === 'l' ? 'contents @max-[21rem]:hidden' : 'contents'}>
            <SourceTag>
              {t.calendar.today} {shortDate(today, lang)}
            </SourceTag>
          </span>
        </>
      }
      toolbar={
        <div className="flex items-center gap-0.5">
          {canWrite && (
            <button type="button" onClick={composer.show} aria-haspopup="dialog" title={t.compose.calendar.open} className={composeButton}>
              <PenLine className="size-4" aria-hidden="true" />
              {/* 휴대폰 · 좁은 칸은 아이콘만 — 제목 줄이 두 줄로 밀리지 않게 */}
              <span className="max-sm:sr-only @max-[26rem]:sr-only dv:@max-[32rem]:sr-only">{t.compose.calendar.open}</span>
            </button>
          )}
          <button type="button" onClick={() => openAt(today)} aria-haspopup="dialog" aria-label={t.calendar.expand} title={t.calendar.expand} className={iconButton}>
            <Maximize2 className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      }
      className={`fit:overflow-hidden ${size === 'm' || size === 'l' ? '@container' : ''} ${className}`}
    >
      {error ? (
        <LoadError error={error} />
      ) : (
        // 넓은 화면 칸 판은 본문 높이(@container)가 낮으면 달력 한 달 대신 이번 주 한 줄 — 여섯 주가 들어가지 않아 날짜가 겹친다
        // 좁은 화면 크게(4×4)도 같다 — 휴대폰 폭에서는 본문이 낮아 날짜 칸을 줄인다(MonthGrid)
        <div className={`flex min-h-0 flex-1 flex-col ${size && size !== 'l' ? '' : '[container-type:size]'}`}>
          {/* 본문이 아주 낮으면(가장 작은 칸을 한 화면 높이로) 요일 줄을 빼고 이번 주 칸을 줄인다 — 날짜와 다가오는 일정이 남는다(docs/widget-overflow.md 5) */}
          <WeekdayRow className={`mb-1 [@container(max-width:240px)]:text-[11px] ${TINY_HIDE}`} />
          {loading ? (
            <Skeleton className={`h-56 fit:h-auto fit:flex-1 ${size ? 'h-auto flex-1' : ''}`} />
          ) : size === 'm' ? (
            <WeekStrip events={events} now={now} today={today} onSelect={openAt} />
          ) : (
            <>
              <MonthGrid month={month} events={events} today={today} variant="compact" onSelect={openAt} className={`fit:min-h-0 fit:flex-1 ${size ? 'min-h-0 flex-1 [container-type:size]' : SHORT_HIDE}`} />
              {!size && <WeekStrip events={events} now={now} today={today} onSelect={openAt} className={`hidden ${SHORT_SHOW}`} />}
            </>
          )}
          {size === 'm' ? (
            <div className="mt-2 flex min-h-0 flex-1 flex-col border-t border-line pt-2">{loading ? <Skeleton className="h-5 w-2/3" /> : upcoming}</div>
          ) : (
            <div className="mt-3 flex min-w-0 items-center gap-2.5 border-t border-line pt-3 fit:mt-2 fit:pt-2 [@container(max-height:185px)]:mt-1 [@container(max-height:185px)]:pt-1.5 max-sm:[@container(max-height:240px)]:mt-1.5 max-sm:[@container(max-height:240px)]:pt-1.5">
              {loading ? (
                <Skeleton className="h-5 w-2/3" />
              ) : next ? (
                <button
                  type="button"
                  onClick={() => openAt(next.date < today ? today : next.date)}
                  className="-mx-1.5 flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-subtle"
                >
                  <span className="flex-none text-[13px] font-semibold text-muted dv:text-xs dv:font-medium [@container(max-width:240px)]:hidden">{t.calendar.upNext}</span>
                  <EventDot event={next} className="size-2.5" />
                  <span className="min-w-0 truncate text-[15px] font-semibold dv:text-sm dv:font-medium">{title(next.title)}</span>
                  <span className="ml-auto flex-none text-[13px] text-muted dv:text-xs">{next.date <= today ? t.calendar.today : shortDate(next.date, lang)}</span>
                  {later.length > 0 && (
                    <span className={`flex-none rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted ring-1 ring-line [@container(max-width:240px)]:hidden ${DV_CHIP} ${DV_TONE.neutral}`}>
                      {f(t.calendar.later, { count: later.length })}
                    </span>
                  )}
                </button>
              ) : (
                <p className="flex-1 text-sm text-muted">{events.length ? t.calendar.noneLeft : t.calendar.monthEmpty}</p>
              )}
            </div>
          )}
          {partial}
          <p className="sr-only">{f(t.calendar.eventCount, { count: events.length })}</p>
        </div>
      )}
      {bigView}
      {composer.mounted && (
        <Suspense>
          <CalendarComposer key={composer.key} open={composer.open} onClose={composer.close} />
        </Suspense>
      )}
    </Panel>
  )
}

/** 달력 본문이 이 높이 아래면 한 달 대신 이번 주 한 줄 */
const SHORT_HIDE = '[@container(max-height:185px)]:hidden'
const SHORT_SHOW = '[@container(max-height:185px)]:grid'
/** 달력 본문이 이 높이 아래면 요일 줄도 뺀다 — 이번 주 날짜와 다가오는 일정만 */
const TINY_HIDE = '[@container(max-height:80px)]:hidden'

/** 이번 주 한 줄 — 날짜와 일정 점. 누르면 크게 보기를 그날로 연다(좁은 화면 보통 4×3 · 넓은 화면의 낮은 칸) */
function WeekStrip({ events, now, today, onSelect, className = '' }: { events: CalendarEvent[]; now: Date; today: string; onSelect: (iso: string) => void; className?: string }) {
  const { t, f, lang } = useI18n()
  const days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i))
  // 주가 달을 걸치면 이웃 달 일정도 — 두 달에 걸친 일정은 양쪽에 다 오니 id 로 한 번만
  const edge = [days[0], days[6]].find((d) => d.getMonth() !== now.getMonth())
  const { data: edgeEvents } = useQuery({ ...calendarQueries.month(monthKey(monthOf(edge ?? now))), enabled: !!edge })
  const all = edge && edgeEvents ? [...new Map([...events, ...edgeEvents].map((e) => [e.id, e])).values()] : events
  return (
    <div className={`grid grid-cols-7 ${className}`}>
      {days.map((d) => {
        const iso = toIso(d)
        const items = eventsOn(all, iso)
        return (
          <button
            key={iso}
            type="button"
            onClick={() => onSelect(iso)}
            aria-label={[longToday(d, lang), items.length ? f(t.calendar.dayCount, { count: items.length }) : ''].filter(Boolean).join(', ')}
            className="flex cursor-pointer flex-col items-center gap-0.5 rounded-xl py-1 transition-colors hover:bg-subtle dv:rounded-lg [@container(max-height:80px)]:py-0"
          >
            <span className={`grid size-8 place-items-center rounded-full text-sm font-semibold tabular-nums [@container(max-width:240px)]:size-6 [@container(max-height:80px)]:size-7 ${iso === today ? 'bg-accent-fill text-white dv:bg-brand dv:text-on-brand' : d.getDay() === 0 ? 'text-danger' : ''}`}>
              {d.getDate()}
            </span>
            <span className="flex h-1.5" aria-hidden="true">
              {items.length > 0 && <DayDot />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

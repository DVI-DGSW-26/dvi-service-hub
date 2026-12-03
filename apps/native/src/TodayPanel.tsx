// 오늘의 일정(4×3) — 웹 features/schedule/components/TodayPanel.tsx 의 Panel 모양 + ScheduleRow.tsx.
// 칸에 다 들어가지 않는 줄은 숨긴다(웹 useClipRows). '전체 N건' 은 보이기만 한다 — 전체 일정 시트는 앱에 없다.
import { useQuery } from '@tanstack/react-query'
import { clockTime, duration, endOf, interpolate, ko, monthDay, nowMinutes, startOf, statusOf, toIso, todayRows, type ScheduleItem, type ScheduleStatus } from '@dvi/core'
import { CalendarDays, Check, ChevronRight, Clock } from 'lucide-react-native'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AccessibilityInfo, Animated, Easing, View } from 'react-native'
import { scheduleQueries } from './api'
import { alpha } from './theme'
import { Glass, keepAll, Txt, useTheme } from './ui'

const t = ko
const title = (s: string) => s.trim() || t.common.untitled
// ko 는 단수 · 복수 문구가 같다 — 영어를 넣으면 웹 I18nProvider 처럼 Intl.PluralRules 로 고른다
const plural = (e: { one: string; other: string }, count: number) => interpolate(e.other, { count })

export function TodayPanel({ height }: { height: number }) {
  const th = useTheme()
  const [date] = useState(() => new Date())
  const now = nowMinutes(date)
  const { data, isPending, error } = useQuery({ ...scheduleQueries.recent(toIso(date)), select: (days) => days.at(-1)?.items })
  const items = data ?? []
  const shown = todayRows(items, (s) => statusOf(s, now), 12)

  return (
    <Glass style={{ height, padding: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: th['accent-soft'] }}>
            <CalendarDays size={18} strokeWidth={2.2} color={th.accent} />
          </View>
          <Txt accessibilityRole="header" size={18} weight={700} tracking={-0.015} numberOfLines={1}>
            {t.schedule.title}
          </Txt>
          <View style={{ borderRadius: 999, backgroundColor: th['accent-soft'], paddingHorizontal: 10, paddingVertical: 2 }}>
            <Txt size={12} weight={600} color={th.accent}>
              {t.schedule.source}
            </Txt>
          </View>
        </View>
        {data && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
            <Txt size={14} weight={600} color={th.accent}>
              {plural(t.schedule.viewAll, items.length)}
            </Txt>
            <ChevronRight size={16} color={th.accent} />
          </View>
        )}
      </View>
      {isPending ? (
        <View style={{ gap: 8 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ height: 64, borderRadius: 16, backgroundColor: th.subtle }} />
          ))}
        </View>
      ) : error ? (
        <Txt size={16} color={th.muted}>
          {error.message}
        </Txt>
      ) : items.length ? (
        <>
          <NowGuide items={items} now={now} date={date} />
          <ClipList>
            {shown.map((s) => (
              <Row key={s.id} item={s} now={now} />
            ))}
          </ClipList>
        </>
      ) : (
        <Txt size={16} color={th.muted} style={{ paddingVertical: 16 }}>
          {t.schedule.empty}
        </Txt>
      )}
    </Glass>
  )
}

/** 남는 높이를 채우는 목록 — 다 들어가지 않는 줄은 숨긴다(반쯤 잘린 줄이 보이지 않게). 줄 사이 6(space-y-1.5) */
function ClipList({ children }: { children: ReactElement[] }) {
  const [box, setBox] = useState(0)
  const [bottoms, setBottoms] = useState<Record<number, number>>({})
  return (
    <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} onLayout={(e) => setBox(e.nativeEvent.layout.height)}>
      {children.map((c, i) => (
        <View
          key={c.key}
          style={{ marginTop: i ? 6 : 0, opacity: box && (bottoms[i] ?? 0) > box + 0.5 ? 0 : 1 }}
          onLayout={(e) => {
            const b = e.nativeEvent.layout.y + e.nativeEvent.layout.height
            setBottoms((m) => (m[i] === b ? m : { ...m, [i]: b }))
          }}
        >
          {c}
        </View>
      ))}
    </View>
  )
}

/** 지금 기준 안내 한 줄 — '지금 오후 2:13 · 진행 중 일정 47분 남음' (패널이라 진행 중 일정 이름은 뺀다) */
function NowGuide({ items, now, date }: { items: ScheduleItem[]; now: number; date: Date }) {
  const th = useTheme()
  const hhmm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  const current = items.find((s) => statusOf(s, now) === 'now')
  const next = items.find((s) => statusOf(s, now) === 'upcoming')
  const until = (at: number) => duration(at - now, t.common.duration)
  const guide = current ? interpolate(t.schedule.currentLeft, { left: until(endOf(current)) }) : next ? interpolate(t.schedule.untilNext, { wait: until(startOf(next)) }) : t.schedule.allDone
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, borderRadius: 16, backgroundColor: th['accent-soft'], paddingHorizontal: 16, paddingVertical: 12, marginBottom: 12 }}>
      <Clock size={20} color={th.accent} />
      <Txt size={16} weight={700} color={th.accent}>
        {interpolate(t.schedule.now, { time: clockTime(hhmm, 'ko') })}
      </Txt>
      <Txt size={15} weight={500}>
        {guide}
      </Txt>
    </View>
  )
}

/** 일정 한 줄 — 시각은 크게, 상태는 글자로. 진행 중만 옅은 초록 면 */
function Row({ item: s, now }: { item: ScheduleItem; now: number }) {
  const th = useTheme()
  const st = statusOf(s, now)
  const done = st === 'done'
  const timeColor = done ? th.muted : st === 'now' ? th.live : th.fg
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 12 },
        st === 'now' && { backgroundColor: th['live-soft'], boxShadow: `0 0 0 1px ${alpha(th.live, 0.35)}` },
      ]}
    >
      <View style={{ width: 84 }}>
        <Txt size={17} weight={700} color={timeColor} style={{ fontVariant: ['tabular-nums'] }}>
          {s.allDay ? t.schedule.allDay : s.start && clockTime(s.start, 'ko')}
        </Txt>
        {s.allDay && s.startDate && s.endDate && s.startDate !== s.endDate && (
          <Txt size={14} color={th.muted} style={{ marginTop: 2, fontVariant: ['tabular-nums'] }}>
            ~ {monthDay(s.endDate, 'ko')}
          </Txt>
        )}
        {!s.allDay && s.end && (
          <Txt size={14} color={th.muted} style={{ marginTop: 2, fontVariant: ['tabular-nums'] }}>
            ~ {clockTime(s.end, 'ko')}
          </Txt>
        )}
      </View>
      <View style={{ width: 4, height: 40, borderRadius: 2, backgroundColor: s.color ?? th['accent-fill'], opacity: done ? 0.3 : 1 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={16} weight={done ? 500 : st === 'now' ? 700 : 600} color={done ? th.muted : th.fg}>
          {keepAll(title(s.title))}
        </Txt>
      </View>
      <StatusBadge status={st} />
    </View>
  )
}

/** 상태 표시 — 진행 중은 꽉 찬 초록 + 퍼지는 점, 예정 · 종일은 회색 테두리, 끝남은 바탕 없이 */
function StatusBadge({ status }: { status: ScheduleStatus }) {
  const th = useTheme()
  const base = { flexDirection: 'row', alignItems: 'center', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 } as const
  if (status === 'now') {
    return (
      <View style={[base, { gap: 4, backgroundColor: th['live-fill'], boxShadow: `0 2px 8px -2px ${th['live-fill']}` }]}>
        <View style={{ width: 6, height: 6 }}>
          <Pulse />
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' }} />
        </View>
        <Txt size={13} weight={700} color="#fff">
          {t.schedule.status.now}
        </Txt>
      </View>
    )
  }
  if (status === 'upcoming' || status === 'allDay') {
    return (
      <View style={[base, { boxShadow: `inset 0 0 0 1px ${alpha(th.fg, 0.2)}` }]}>
        <Txt size={13} weight={600} color={alpha(th.fg, 0.8)}>
          {t.schedule.status[status]}
        </Txt>
      </View>
    )
  }
  return (
    <View style={[base, { gap: 6 }]}>
      <Check size={14} strokeWidth={2.5} color={th.muted} />
      <Txt size={13} weight={500} color={th.muted}>
        {t.schedule.status.done}
      </Txt>
    </View>
  )
}

/** 진행 중 점에서 퍼지는 고리(theme.css 의 live) — 동작 줄이기면 그리지 않는다 */
function Pulse() {
  const v = useRef(new Animated.Value(0)).current
  const [reduce, setReduce] = useState(true)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce)
  }, [])
  useEffect(() => {
    if (reduce) return
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.bezier(0, 0, 0.2, 1), useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [reduce, v])
  if (reduce) return null
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#fff',
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
      }}
    />
  )
}

// 인사 카드(4×3) — 웹 features/hero/components/HeroCard.tsx 의 휴대폰 '보통(m)' 모양: 날짜 · 인사 · 안내 + 전사 공지 한 줄.
// 요약 알약(일정 · 점검 수)과 건물 그림은 웹도 휴대폰에서 숨긴다.
import { useQuery } from '@tanstack/react-query'
import { greetings, ko, longToday, plainGreeting, type Notice } from '@dvi/core'
import { Megaphone } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { PanResponder, Pressable, View } from 'react-native'
import { noticeQueries } from './api'
import { NoticeSheet } from './NoticeSheet'
import { Badge, Txt, useTheme } from './ui'

const t = ko

export function HeroCard({ name, height }: { name?: string; height: number }) {
  const th = useTheme()
  // 한 번 고른 자리 · 시각은 그대로 — 켜 둔 채 시간대가 바뀌어도 같은 문구
  // shortcut: 날짜는 연 때 것 그대로다(웹은 자정에 바꾼다), 앱을 오래 켜 두는 일이 생기면 useNow 처럼 분마다 다시 그린다
  const [pick] = useState(Math.random)
  const [now] = useState(() => new Date())
  // shortcut: 방문 기록 · 날씨 인사는 아직 없다(웹은 localStorage 에 모은다), 앱에 저장소를 들일 때 readGreetingContext 를 옮긴다
  const lines = name ? greetings(now, name, t.greetings) : [plainGreeting(now, t.greetings)]
  const line = lines[Math.floor(pick * lines.length)]

  return (
    <View
      style={{
        height,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: th['glass-border'],
        backgroundImage: th.hero,
        boxShadow: th['glass-shadow'],
        padding: 20,
        gap: 16,
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* 칸이 모자라면 여기만 줄어든다 — 들어가지 않는 줄은 옆 칸으로 넘겨 통째로 숨긴다(웹의 flex-wrap 과 같다) */}
      <View style={{ flexShrink: 1, minHeight: 0, flexWrap: 'wrap', alignContent: 'flex-start', overflow: 'hidden' }}>
        <Txt size={15} weight={600} color={th.accent} style={{ width: '100%' }}>
          {longToday(now, 'ko')}
        </Txt>
        <Txt size={25} lh={31.25} weight={700} tracking={-0.03} textBreakStrategy="balanced" style={{ width: '100%', marginTop: 8 }}>
          {line} 👋
        </Txt>
        <Txt size={15} lh={24.375} color={th.muted} style={{ width: '100%', marginTop: 8 }}>
          {t.home.hero.lead}
        </Txt>
      </View>
      <NoticeTicker />
    </View>
  )
}

/** 전사 공지 한 줄 — 표시 · 제목. 좌우로 쓸면 이전 · 다음, 누르면 펼쳐 본다(공지 쓰기는 앱에 없다) */
function NoticeTicker() {
  const th = useTheme()
  const { data, isPending, error } = useQuery(noticeQueries.list())
  const [index, setIndex] = useState(0)
  const [detail, setDetail] = useState<number | null>(null)
  const notices = data ?? []
  const n = notices[index] as Notice | undefined
  // 새로 받으면 맨 앞 — 가장 최근 공지부터
  const [seen, setSeen] = useState(data)
  if (seen !== data) {
    setSeen(data)
    setIndex(0)
  }
  const count = useRef(0)
  count.current = notices.length
  // 가로로 40 넘게, 세로보다 크게 움직이면 한 칸(왼쪽으로 쓸면 다음). 위아래는 화면 스크롤 그대로
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderRelease: (_, g) => {
        const len = count.current
        if (len > 1 && Math.abs(g.dx) >= 40) setIndex((i) => (i + (g.dx < 0 ? 1 : -1) + len) % len)
      },
    }),
  ).current

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 8,
        paddingRight: 12,
        paddingLeft: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: th['hero-glass-border'],
        backgroundColor: th['hero-glass-bg'],
        boxShadow: th['hero-glass-shadow'],
      }}
    >
      <View accessibilityLabel={t.home.notice.label} style={{ padding: 6, borderRadius: 12, backgroundColor: th['accent-fill'] }}>
        <Megaphone size={16} color="#fff" />
      </View>
      <View {...swipe.panHandlers} style={{ flex: 1, minWidth: 0 }} accessibilityLiveRegion="polite">
        {isPending ? (
          <View style={{ height: 48, borderRadius: 8, backgroundColor: th.dark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)' }} />
        ) : error ? (
          <Txt size={15} color={th.muted}>
            {error.message}
          </Txt>
        ) : n ? (
          <Pressable onPress={() => setDetail(index)} accessibilityRole="button" accessibilityHint={t.home.notice.more} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {n.important && <Badge label={t.home.notice.important} />}
            <Txt size={16} weight={700} numberOfLines={1} style={{ flexShrink: 1 }}>
              {n.title}
            </Txt>
          </Pressable>
        ) : (
          <Txt size={15} color={th.muted}>
            {t.home.notice.empty}
          </Txt>
        )}
      </View>
      <NoticeSheet
        items={notices}
        index={detail}
        onIndexChange={(i) => {
          setDetail(i)
          // 펼쳐서 넘긴 공지를 닫은 뒤에도 공지 줄에 그대로
          if (i !== null) setIndex(i)
        }}
      />
    </View>
  )
}


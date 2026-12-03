// 공지 펼쳐 보기 — 웹 shared/ui/DetailModal.tsx 를 휴대폰에서 연 모양(Modal.tsx 의 아래 시트, 화면의 85% 높이).
// 손잡이를 끌어 내리거나, 위 어두운 막 · 닫기 버튼 · 뒤로 가기로 닫는다. 이전 · 다음으로 다른 공지로 넘긴다.
import { formatDate, ko, type Notice } from '@dvi/core'
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Linking, Modal, PanResponder, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { alpha } from './theme'
import { Badge, Glass, keepAll, Txt, useTheme } from './ui'

const t = ko
/** overlay.css 의 sheet-in(380ms) · sheet-out(170ms) 곡선 */
const IN = Easing.bezier(0.32, 0.72, 0, 1)
const OUT = Easing.bezier(0.4, 0, 1, 1)

interface Props {
  items: Notice[]
  /** 보고 있는 공지. null 이면 닫힘 */
  index: number | null
  onIndexChange: (i: number | null) => void
}

export function NoticeSheet({ items, index, onIndexChange }: Props) {
  const th = useTheme()
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const sheetH = height * 0.85
  const y = useRef(new Animated.Value(1)).current
  // 닫히는 동안에도 보던 글을 그린다
  const [shown, setShown] = useState<number | null>(index)
  const open = index !== null
  if (open && shown !== index) setShown(index)

  useEffect(() => {
    if (open) Animated.timing(y, { toValue: 0, duration: 380, easing: IN, useNativeDriver: true }).start()
    else Animated.timing(y, { toValue: 1, duration: 170, easing: OUT, useNativeDriver: true }).start(() => setShown(null))
  }, [open, y])

  const close = useRef(() => {})
  close.current = () => onIndexChange(null)
  // 손잡이 끌기 — 손을 따라 내려가고, 1/4 넘게 · 빠르게 내리면 닫는다. 아니면 제자리로
  const drag = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy) / sheetH),
      onPanResponderRelease: (_, g) => {
        if (g.dy > sheetH / 4 || g.vy > 1) close.current()
        else Animated.timing(y, { toValue: 0, duration: 250, easing: IN, useNativeDriver: true }).start()
      },
    }),
  ).current

  const n = shown === null ? undefined : items[shown]
  if (!n) return null
  const step = (d: number) => onIndexChange(((shown ?? 0) + d + items.length) % items.length)
  const nav = { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: th.subtle, boxShadow: `0 0 0 1px ${th.line}` } as const

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close.current()}>
      <Animated.View style={{ flex: 1, backgroundColor: th.backdrop, opacity: y.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
        <Pressable style={{ flex: 1 }} onPress={() => close.current()} accessibilityLabel={t.common.close} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: sheetH, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, sheetH] }) }] }}
      >
        <Glass strong radius={24} style={{ flex: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: insets.bottom, overflow: 'hidden' }}>
          <View {...drag.panHandlers} style={{ position: 'absolute', left: 64, right: 64, top: 0, height: 32, zIndex: 5, alignItems: 'center', paddingTop: 8 }}>
            <View style={{ width: 40, height: 6, borderRadius: 3, backgroundColor: alpha(th.fg, 0.25) }} />
          </View>
          <Pressable
            onPress={() => close.current()}
            accessibilityRole="button"
            accessibilityLabel={t.common.close}
            style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: th.surface, boxShadow: `0 2px 8px rgba(0, 0, 0, 0.15), 0 0 0 1px ${th.line}` }}
          >
            <X size={20} color={th.fg} />
          </Pressable>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, paddingRight: 64 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {n.important && <Badge label={t.home.notice.important} />}
              <Txt size={15} weight={600} color={th.accent}>
                {t.home.notice.label} · {formatDate(n.date, 'ko')}
              </Txt>
            </View>
            <Txt accessibilityRole="header" size={22} lh={29.7} weight={700} tracking={-0.025} style={{ marginTop: 8 }}>
              {keepAll(n.title)}
            </Txt>
            {n.summary ? (
              <Txt size={16} color={th.muted} style={{ marginTop: 8 }}>
                {keepAll(n.summary)}
              </Txt>
            ) : null}
            {n.body ? (
              <Txt selectable size={17} lh={29.75} color={alpha(th.fg, 0.9)} style={{ marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: th.line }}>
                {keepAll(n.body)}
              </Txt>
            ) : null}
          </ScrollView>

          {(n.url ?? items.length > 1) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: th.line, paddingHorizontal: 24, paddingVertical: 16 }}>
              {n.url ? (
                <Pressable
                  onPress={() => void Linking.openURL(n.url ?? '')}
                  accessibilityRole="link"
                  style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, backgroundColor: th['accent-fill'], paddingHorizontal: 20 }}
                >
                  <Txt size={15} weight={600} color="#fff">
                    {t.home.notice.original}
                  </Txt>
                  <ExternalLink size={16} color="#fff" />
                </Pressable>
              ) : (
                <View />
              )}
              {items.length > 1 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel={t.home.notice.prev} style={nav}>
                    <ChevronLeft size={20} color={th.fg} />
                  </Pressable>
                  <Txt size={15} weight={500} color={th.muted} style={{ width: 48, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                    {(shown ?? 0) + 1} / {items.length}
                  </Txt>
                  <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel={t.home.notice.next} style={nav}>
                    <ChevronRight size={20} color={th.fg} />
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </Glass>
      </Animated.View>
    </Modal>
  )
}

// 화면 조각 — 글자(웹 Pretendard 굵기 · line-height 를 맞춘 Text), 유리 패널(styles/glass.css 의 .glass)
import { createContext, useContext, useState, type ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { normal, THEMES, type Theme } from './theme'

export const ThemeContext = createContext<Theme>(THEMES.light)
export const useTheme = () => useContext(ThemeContext)

/** 굵기마다 따로 넣은 Pretendard(app.json 의 expo-font) — fontWeight 를 같이 주면 Android 가 한 번 더 굵게 그린다 */
const FAMILY = { 400: 'Pretendard-Regular', 500: 'Pretendard-Medium', 600: 'Pretendard-SemiBold', 700: 'Pretendard-Bold' }
export type Weight = keyof typeof FAMILY

interface TxtProps extends TextProps {
  size: number
  weight?: Weight
  /** 줄 높이(px). 없으면 웹의 line-height: normal */
  lh?: number
  color?: string
  /** letter-spacing(em) — Tailwind 의 tracking-[…] */
  tracking?: number
  style?: StyleProp<TextStyle>
  children: ReactNode
}

export function Txt({ size, weight = 400, lh, color, tracking, style, ...rest }: TxtProps) {
  const t = useTheme()
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: FAMILY[weight], fontSize: size, lineHeight: lh ?? normal(size), color: color ?? t.fg, includeFontPadding: false },
        tracking ? { letterSpacing: tracking * size } : null,
        style,
      ]}
    />
  )
}

/**
 * 한국어 낱말 안에서 줄을 바꾸지 않는다(CSS word-break: keep-all) — 낱말 안 글자 사이에 U+2060(word joiner)을 넣는다.
 * Android Text 에는 keep-all 이 없다
 */
export const keepAll = (s: string) => s.replace(/\S+/g, (w) => [...w].join('⁠'))

/**
 * CSS 각도 그라데이션의 시작 · 끝 점 — w×h 상자에서 deg 방향(0 = 위쪽, 시계 방향)으로 지나는 선.
 * 유리 테두리(::after 의 160deg)를 SVG 로 그릴 때 쓴다
 */
function gradientLine(w: number, h: number, deg: number) {
  const r = (deg * Math.PI) / 180
  const half = (Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r))) / 2
  const [dx, dy] = [Math.sin(r) * half, -Math.cos(r) * half]
  return { x1: w / 2 - dx, y1: h / 2 - dy, x2: w / 2 + dx, y2: h / 2 + dy }
}

/** .glass::after — 가장자리를 따라 밝아지는 1px 테두리(위 왼쪽 · 아래 오른쪽) */
function Rim({ radius, rim, openBottom }: { radius: number; rim: number; openBottom: boolean }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: -1 }, openBottom && { bottom: -radius }]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id="rim" gradientUnits="userSpaceOnUse" {...gradientLine(size.w, size.h, 160)}>
              <Stop offset="0" stopColor="#fff" stopOpacity={rim} />
              <Stop offset="0.32" stopColor="#fff" stopOpacity={0} />
              <Stop offset="0.68" stopColor="#fff" stopOpacity={0} />
              <Stop offset="1" stopColor="#fff" stopOpacity={rim * 0.45} />
            </LinearGradient>
          </Defs>
          <Rect x={0.5} y={0.5} width={size.w - 1} height={size.h - 1} rx={radius - 0.5} fill="none" stroke="url(#rim)" strokeWidth={1} />
        </Svg>
      )}
    </View>
  )
}

/**
 * 유리 겉틀 — 반투명 면 · 테두리 · 위쪽 하이라이트 · 그림자(.glass) + 비스듬한 광택(::before) + 밝은 테두리(::after).
 * 패널은 웹에서도 뒤를 흐리지 않는다(glass.css). strong 은 모달 시트(.glass-strong) — 흐림 대신 불투명(theme 의 sheet)
 */
export function Glass({ radius = 24, strong = false, style, children }: { radius?: number; strong?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme()
  return (
    <View
      style={[
        { borderRadius: radius, borderWidth: 1, borderColor: t['glass-border'], backgroundColor: strong ? t.sheet : t['glass-bg'], boxShadow: t.glassShadow },
        style,
      ]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundImage: t.sheen }]} />
      {children}
      {/* 시트는 아래가 화면 끝에 붙어 모서리가 없다 — 둥근 아랫변은 화면 밖으로(시트가 잘라낸다) */}
      <Rim radius={radius} rim={t.rim} openBottom={strong} />
    </View>
  )
}

/** '중요' — 빨간 바탕 흰 글자 */
export function Badge({ label }: { label: string }) {
  const th = useTheme()
  return (
    <View style={{ flex: 0, borderRadius: 6, backgroundColor: th['danger-fill'], paddingHorizontal: 8, paddingVertical: 2 }}>
      <Txt size={12} weight={700} color="#fff">
        {label}
      </Txt>
    </View>
  )
}

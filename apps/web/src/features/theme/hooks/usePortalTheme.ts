import { useEffect, useState } from 'react'
import { ACCENTS, CARD_SEE_DEFAULT, GLASS_SEE_DEFAULT, WALL_VEIL_DEFAULT, applyAccent, applyCardSee, applyWallVeil, applyGlass, applyGlassSee, applySystemBars, applyMotion, resolveMode, savedCardSee, savedGlass, savedGlassSee, savedMotion, savedWallVeil, savedWallpaperPages, type Motion, type ThemeMode } from '../lib/theme'
import { KEYS, currentDesign, motionOff, readPref, setDesign as saveDesign, useDesign, writePref, type Design } from '@/shared/lib'

/**
 * 밝기가 확 뒤집히지 않게 화면 전체를 한 장으로 겹쳐 넘긴다(View Transition, styles/widgets/stack.css 의 .theme-fade) — 애니메이션 '켜기'에서만,
 * OS 다크 모드를 따라 바뀔 때만. 설정에서 직접 바꾸면 바로 바뀐다 — 넘기는 0.4초 동안 브라우저가 누름을 <html> 로 보내 시트가 닫히고 아무것도 눌리지 않았다.
 * '가볍게' · '끄기'는 바로 바뀐다. 요소마다 색 전환을 걸면 바뀌는 동안 매 프레임 화면 전체를 다시 칠해 휴대폰에서 0.5초씩 멈췄다
 */
function switchTheme(change: () => void) {
  const root = document.documentElement
  if (root.dataset.motion !== 'full' || motionOff() || !('startViewTransition' in document)) {
    change()
    return
  }
  root.classList.add('theme-fade')
  void document.startViewTransition(change).finished.finally(() => root.classList.remove('theme-fade'))
}

/** 폰 상태 표시줄 · 앱 전환 화면 색 — 클래식은 styles/theme.css, 디비전은 styles/dvision.css 의 --color-bg(canvas) 와 맞춘다 */
const BAR_BG = {
  classic: { light: '#f3f4f7', dark: '#14161a' },
  dvision: { light: '#f2f3f7', dark: '#0a0c17' },
} as const

function applyMode(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t
  const bg = BAR_BG[currentDesign()][t]
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  applySystemBars(t, bg)
}

export function usePortalTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const t = readPref(KEYS.mode)
    return t === 'light' || t === 'dark' ? t : 'system'
  })
  const [accent, setAccentState] = useState(() => readPref(KEYS.accent) ?? ACCENTS[0].id)
  const [glass, setGlassState] = useState(savedGlass)
  const [motion, setMotionState] = useState(savedMotion)
  const [glassSee, setGlassSeeState] = useState(savedGlassSee)
  const [cardSee, setCardSeeState] = useState(savedCardSee)
  const [wallVeil, setWallVeilState] = useState(savedWallVeil)
  const [wallpaperPages, setWallpaperPagesState] = useState(savedWallpaperPages)
  const design = useDesign()

  // '시스템'이면 OS 설정이 바뀔 때 따라간다
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => applyMode(resolveMode(mode))
    apply()
    if (mode !== 'system') return
    const onChange = () => switchTheme(apply)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [mode])

  const setMode = (m: ThemeMode) => {
    applyMode(resolveMode(m))
    writePref(KEYS.mode, m === 'system' ? null : m)
    setModeState(m)
  }

  const setAccent = (id: string) => {
    applyAccent(id)
    writePref(KEYS.accent, id)
    setAccentState(id)
  }

  const setDesign = (d: Design) => {
    saveDesign(d)
    // 바탕색이 디자인마다 달라 상태 표시줄도 다시 칠한다
    applyMode(resolveMode(mode))
  }

  const setGlass = (on: boolean) => {
    applyGlass(on)
    // 기본값이 기기마다 달라 켬 · 끔을 둘 다 적어 둔다
    writePref(KEYS.glass, on ? 'on' : 'off')
    setGlassState(on)
  }

  const setMotion = (m: Motion) => {
    applyMotion(m)
    // 기본값이 기기마다 달라 고른 값을 늘 적어 둔다
    writePref(KEYS.motion, m)
    setMotionState(m)
  }

  // 슬라이더는 끄는 동안 계속 부른다 — 화면에 바로 입히고, 기본값이면 저장값을 지운다
  const setGlassSee = (v: number) => {
    applyGlassSee(v)
    writePref(KEYS.glassTint, v === GLASS_SEE_DEFAULT ? null : String(v))
    setGlassSeeState(v)
  }

  const setCardSee = (v: number) => {
    applyCardSee(v)
    writePref(KEYS.cardSee, v === CARD_SEE_DEFAULT ? null : String(v))
    setCardSeeState(v)
  }

  const setWallVeil = (v: number) => {
    applyWallVeil(v)
    writePref(KEYS.wallVeil, v === WALL_VEIL_DEFAULT ? null : String(v))
    setWallVeilState(v)
  }

  const setWallpaperPages = (on: boolean) => {
    writePref(KEYS.wallpaperPages, on ? null : 'off')
    setWallpaperPagesState(on)
  }

  return { mode, setMode, design, setDesign, accent, setAccent, glass, setGlass, glassSee, setGlassSee, cardSee, setCardSee, wallVeil, setWallVeil, wallpaperPages, setWallpaperPages, motion, setMotion }
}

export type PortalTheme = ReturnType<typeof usePortalTheme>

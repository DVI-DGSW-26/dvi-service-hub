import { useEffect, useRef, useState } from 'react'
import { fitImage, ImageTooLargeError, KEYS, native, readPref, readPrefJson, writePref } from '@/shared/lib'
import { CENTER, MAX_ZOOM, type DecorPos } from '../lib/wallpaper'
import { knownImage, type DecorKind } from '../lib/presets'

export type { DecorKind }
export type { DecorPos }
/** 복원 경로에서 그림을 넣지 못한 까닭 — 꾸미기 메뉴의 안내 문구 이름(widgets.decor) */
export type DecorFailure = 'notReceived' | 'unreadable' | 'tooLarge' | 'notSaved'

/** 긴 변 최대 px — 배경은 화면을 덮고, 인사 카드 그림은 카드를 덮는다 */
const MAX: Record<DecorKind, number> = { wallpaper: 1920, hero: 1200 }
const KEY: Record<DecorKind, string> = { wallpaper: KEYS.wallpaper, hero: KEYS.heroImage }
const POS_KEY: Record<DecorKind, string> = { wallpaper: KEYS.wallpaperPos, hero: KEYS.heroPos }

const clamp = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : fallback)

function loadPos(kind: DecorKind): DecorPos {
  // 없거나 깨졌으면 null — 칸마다 기본값(가운데 · 확대 없음)으로
  const p = readPrefJson(POS_KEY[kind]) as Partial<DecorPos> | null
  return { x: clamp(p?.x, 0, 100, CENTER.x), y: clamp(p?.y, 0, 100, CENTER.y), zoom: clamp(p?.zoom, 1, MAX_ZOOM, CENTER.zoom) }
}

/**
 * 홈 꾸미기 — 대시보드 배경 · 인사 카드 그림. 위젯 편집의 꾸미기 메뉴에서 바꾸고, 줄인 그림과 자리를 이 브라우저에 저장한다.
 * 위치 조정 중(adjusting)에는 그 그림의 pos 를 바꿔 보다가 완료하면 저장하고, 취소하면 저장해 둔 자리로 돌아간다
 */
export function useDecor(onRestoredPick?: () => void) {
  const [images, setImages] = useState(() => ({ wallpaper: knownImage('wallpaper', readPref(KEY.wallpaper)), hero: knownImage('hero', readPref(KEY.hero)) }))
  const [saved, setSaved] = useState(() => ({ wallpaper: loadPos('wallpaper'), hero: loadPos('hero') }))
  const [pos, setPos] = useState(saved)
  const [adjusting, setAdjusting] = useState<DecorKind | null>(null)
  // 복원 경로에서 그림을 넣지 못한 칸과 까닭 — 그 칸의 꾸미기 메뉴(DecorMenu)가 takeFailed 로 한 번만 받아 열리며 안내로 보인다.
  // failed 는 메뉴를 깨우는 신호, 받을 것은 ref — 같은 칸의 메뉴가 둘이거나 effect 가 두 번 돌아도(StrictMode) 하나만 연다
  const [failed, setFailed] = useState<{ kind: DecorKind; reason: DecorFailure } | null>(null)
  const unshown = useRef<{ kind: DecorKind; reason: DecorFailure } | null>(null)

  const savePos = (kind: DecorKind, p: DecorPos) => {
    setSaved((s) => ({ ...s, [kind]: p }))
    setPos((s) => ({ ...s, [kind]: p }))
    writePref(POS_KEY[kind], p === CENTER ? null : JSON.stringify(p))
  }

  /**
   * 그림을 바꾼다 — 고른 파일, 기본 배경 주소(lib/presets), null 이면 기본으로. 못 읽는 파일이면 throw, 저장 공간이 모자라면 이번 화면에만 두고 false.
   * 고른 파일은 가운데에서 위치 조정을 시작한다. 기본 배경은 칸에 맞게 그려 두어 바로 쓴다
   */
  const set = async (kind: DecorKind, pick: File | string | null) => {
    const url = typeof pick === 'string' ? pick : pick && (await fitImage(pick, MAX[kind]))
    setImages((s) => ({ ...s, [kind]: url }))
    savePos(kind, CENTER)
    try {
      if (url) localStorage.setItem(KEY[kind], url)
      else localStorage.removeItem(KEY[kind])
      if (pick instanceof File) setAdjusting(kind)
      return true
    } catch {
      // 예전 그림이 남아 새로고침 때 되살아나지 않게
      try { localStorage.removeItem(KEY[kind]) } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ }
      return false
    }
  }

  // 고르는 동안 앱이 메모리에서 내려갔다 돌아오면 DecorMenu 는 사라졌다 — 고른 그림을 그 칸에 넣고, 고를 때처럼 위치 조정과 편집(onRestoredPick)을 연다.
  // 한 번만 듣는다 — set 은 state setter 만 쓰고 onRestoredPick 도 setter 하나라 첫 클로저가 낡지 않는다
  useEffect(() => {
    native.onRestoredPhoto((file) => {
      const kind = readPref(KEYS.decorPicking)
      writePref(KEYS.decorPicking, null)
      if (kind !== 'wallpaper' && kind !== 'hero') return
      // 넣지 못하면 고른 그림이 말없이 사라지지 않게 편집과 그 칸의 메뉴를 열어 까닭을 보인다(failed) — 화면에 뜨는 알림 부품이 따로 없다
      const fail = (reason: DecorFailure) => {
        unshown.current = { kind, reason }
        setFailed(unshown.current)
        onRestoredPick?.()
      }
      void file.then(
        (f) =>
          set(kind, f).then(
            (saved) => (saved ? onRestoredPick?.() : fail('notSaved')),
            (e: unknown) => fail(e instanceof ImageTooLargeError ? 'tooLarge' : 'unreadable'),
          ),
        () => fail('notReceived'),
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 위 주석: 첫 클로저로 충분하다
  }, [])

  return {
    ...images,
    pos,
    adjusting,
    startAdjust: setAdjusting,
    /** 조정 중인 그림의 자리를 바꾼다(저장은 endAdjust) */
    movePos: (p: DecorPos) => adjusting && setPos((s) => ({ ...s, [adjusting]: p })),
    /** 위치 조정을 마친다 — keep 이면 지금 자리를 저장, 아니면 저장해 둔 자리로 */
    endAdjust: (keep: boolean) => {
      if (!adjusting) return
      setAdjusting(null)
      if (keep) savePos(adjusting, pos[adjusting])
      else setPos((s) => ({ ...s, [adjusting]: saved[adjusting] }))
    },
    set,
    failed,
    /** 그 칸의 받지 않은 실패를 한 번만 돌려준다 */
    takeFailed: (kind: DecorKind) => {
      const f = unshown.current
      if (f?.kind !== kind) return null
      unshown.current = null
      return f
    },
  }
}

export type Decor = ReturnType<typeof useDecor>

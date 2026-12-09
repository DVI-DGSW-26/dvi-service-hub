import { useEffect, type RefObject } from 'react'

/** 펼친 메뉴를 바깥 클릭 · Esc 로 닫는다. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      // 테마를 겹쳐 넘기는 동안(usePortalTheme 의 switchTheme)은 누름이 전부 <html> 로 온다 — 바깥 누름이 아니다
      if (document.documentElement.classList.contains('theme-fade')) return
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    // Esc 는 메뉴만 닫는다 — window 까지 올라가면 홈 편집(App)도 함께 끝난다
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, open, close])
}

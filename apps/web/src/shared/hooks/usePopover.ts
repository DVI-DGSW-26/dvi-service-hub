import { useLayoutEffect, useRef, useState } from 'react'
import { useDismiss } from './useDismiss'

/**
 * 버튼 + 펼침 패널 한 쌍. 바깥 클릭 · Esc 로 닫힌다.
 * 닫힐 때 초점이 패널 안에 있었으면(패널과 함께 지워져 body 로 떨어진다) 여는 버튼(ref 안의 첫 버튼)으로 돌려준다 — 휴대폰 시트는 열면 초점이 시트로 들어간다
 */
export function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  useDismiss(ref, open, close)
  const was = useRef(false)
  useLayoutEffect(() => {
    const lost = () => document.activeElement === document.body
    // 여는 버튼이 아직 숨어 있으면 보일 때까지 프레임마다(10 프레임까지) — 휴대폰 탭 바(편집 독의 배경 버튼)는 시트가 닫히고 두 프레임 뒤에 보인다(layout.css)
    let tries = 0
    const back = () => {
      if (!lost()) return
      ref.current?.querySelector('button')?.focus({ preventScroll: true })
      if (lost() && ++tries < 10) requestAnimationFrame(back)
    }
    if (was.current && !open) back()
    was.current = open
  }, [open])
  return { open, toggle: () => setOpen((o) => !o), close, ref }
}

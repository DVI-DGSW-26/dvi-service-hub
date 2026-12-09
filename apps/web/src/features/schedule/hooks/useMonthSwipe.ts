import { startTransition, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { project, settle, snap, spring, step, motionOff } from '@/shared/lib'
import { DRAG_START, VELOCITY_WINDOW } from '@/shared/constants'

export type Dir = -1 | 1

/** 가로 휠(트랙패드)을 이만큼 굴리면 한 달 넘긴다 */
const WHEEL_STEP = 60

/**
 * 달 넘기기. 이전 · 이번 · 다음 달 세 장을 가로로 늘어놓고 손가락(마우스)을 따라 민다.
 * 놓을 때 속도까지 셈해 반 장을 넘으면 옆 달로, 아니면 제자리로 스프링이 데려간다.
 * 옆 달에 닿으면 달을 바꾸고 세 장을 다시 가운데로 맞춘다 — 같은 프레임이라 화면은 움직이지 않는다.
 * 매 프레임은 React 를 거치지 않고 style 만 바꾼다.
 *
 * ← → 키는 keyboard 가 켜져 있는 동안 문서 전체에서 받는다. 달력 안에서만 받으면 날짜 칸을 누른 뒤
 * 넘길 때 그 칸이 옆 달(inert)로 밀려나 초점이 사라지고, 그다음 키부터는 아무 데도 닿지 않는다.
 */
export function useMonthSwipe(onCommit: (dir: Dir) => void, keyboard: boolean) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const s = useRef(spring(0))
  const raf = useRef(0)
  /** 지금 넘어가는 중인 방향 (0: 제자리로) */
  const pending = useRef<0 | Dir>(0)
  /** 화면에 알릴 넘어가는 방향 — 제목은 미끄러짐이 끝나기 전에 갈 달을 보여 준다(끝난 뒤에 바꾸면 0.7초쯤 늦었다) */
  const [ahead, setAhead] = useState<0 | Dir>(0)
  const drag = useRef<{ id: number; x0: number; y0: number; from: number; live: boolean; history: { t: number; p: number }[] } | null>(null)
  /** 방금 끌기를 마쳤으면 이어지는 클릭(날짜 고르기)을 먹는다 */
  const dragged = useRef(false)
  const wheel = useRef({ sum: 0, lockUntil: 0 })
  const commitRef = useRef(onCommit)

  useLayoutEffect(() => {
    commitRef.current = onCommit
  })
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- 숨겨져 폭이 0 이어도 1 (넘김 거리가 0 이 되지 않게)
  const width = () => viewportRef.current?.clientWidth || 1
  const paint = () => {
    if (trackRef.current) trackRef.current.style.transform = `translate3d(calc(-100% + ${s.current.x}px),0,0)`
  }

  /** 옆 달로 바꾸고 그만큼 되돌려 놓는다 — 달리던 중이면 그 자리 · 속도 그대로 이어 간다 */
  const commit = (dir: Dir) => {
    const w = width()
    pending.current = 0
    s.current.to += dir * w
    // 연달아 넘기면 세 장 밖(빈 곳)까지 밀릴 수 있어 옆 달 자리까지만 둔다
    s.current.x = Math.max(-w, Math.min(w, s.current.x + dir * w))
    flushSync(() => {
      commitRef.current(dir)
      setAhead(0)
    })
    paint()
  }

  // 제목은 낮은 우선순위로 바꾼다 — 바로 바꾸면 달력 전체를 다시 그리느라(CPU 4 배에서 230ms 넘게) 놓은 뒤 첫 프레임이 그만큼 멈췄다
  const showAhead = (dir: 0 | Dir) => startTransition(() => setAhead(dir))

  /**
   * 스프링을 프레임마다 — since(ms, 이벤트 timeStamp 와 같은 시계)부터 흐른 시간만큼 첫 프레임을 움직인다.
   * 손을 떼면 손가락을 마지막으로 본 시각을 준다 — 지금(performance.now())에서 세면 놓은 프레임의 rAF 가 그보다 앞서거나 같아 한 프레임 멈췄다
   */
  const run = (since = Number(document.timeline.currentTime ?? performance.now())) => {
    cancelAnimationFrame(raf.current)
    let last = since
    const tick = (now: number) => {
      step(s.current, Math.min(0.064, Math.max(0, now - last) / 1000), 1, 0.4)
      last = now
      if (settle(s.current, 0.5)) {
        if (pending.current) commit(pending.current)
        paint()
        return
      }
      paint()
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  const go = (dir: Dir) => {
    if (pending.current) commit(pending.current)
    if (motionOff()) {
      commit(dir)
      snap(s.current, 0)
      paint()
      return
    }
    pending.current = dir
    showAhead(dir)
    s.current.to = -dir * width()
    run()
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    dragged.current = false
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: s.current.x, live: false, history: [] }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dx = e.clientX - d.x0
    if (!d.live) {
      if (Math.abs(e.clientY - d.y0) > DRAG_START && Math.abs(e.clientY - d.y0) > Math.abs(dx)) drag.current = null // 세로 스크롤
      if (Math.abs(dx) <= DRAG_START || !drag.current) return
      d.live = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      cancelAnimationFrame(raf.current)
      // 넘어가던 중에 잡으면 그 달을 먼저 확정하고 지금 자리에서 잇는다
      if (pending.current) commit(pending.current)
      d.from = s.current.x - dx
    }
    const w = width()
    s.current.x = s.current.to = Math.max(-w, Math.min(w, d.from + dx))
    s.current.v = 0
    d.history.push({ t: e.timeStamp, p: e.clientX })
    paint()
  }

  const onPointerUp = (e: ReactPointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (!d.live) return
    dragged.current = true
    const recent = d.history.filter((h) => e.timeStamp - h.t <= VELOCITY_WINDOW)
    const last = recent[recent.length - 1]
    const v = recent.length > 1 ? ((last.p - recent[0].p) / (last.t - recent[0].t || 1)) * 1000 : 0
    const w = width()
    const landing = s.current.x + project(v)
    const dir: 0 | Dir = landing < -w / 2 ? 1 : landing > w / 2 ? -1 : 0
    if (motionOff()) {
      if (dir) commit(dir)
      snap(s.current, 0)
      paint()
      return
    }
    s.current.v = v
    pending.current = dir
    showAhead(dir)
    s.current.to = -dir * w
    run(d.history.at(-1)?.t)
  }

  const onClickCapture = (e: ReactMouseEvent) => {
    if (!dragged.current) return
    dragged.current = false
    e.stopPropagation()
    e.preventDefault()
  }

  // go 는 ref 만 다루므로 처음 만든 것을 계속 써도 된다
  useEffect(() => {
    if (!keyboard) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if ((e.target as Partial<HTMLElement>).closest?.('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      go(e.key === 'ArrowLeft' ? -1 : 1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go 는 ref 만 다뤄 처음 것으로 충분하다. 넣으면 렌더마다 다시 건다
  }, [keyboard])

  // 트랙패드 가로 밀기 — 한 번 밀면 잠깐 잠가서 관성으로 여러 달이 넘어가지 않게 한다
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      const w = wheel.current
      if (e.timeStamp < w.lockUntil) return
      w.sum += e.deltaX
      if (Math.abs(w.sum) < WHEEL_STEP) return
      go(w.sum > 0 ? 1 : -1)
      w.sum = 0
      w.lockUntil = e.timeStamp + 450
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  return {
    ahead,
    viewportRef,
    trackRef,
    go,
    bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  }
}

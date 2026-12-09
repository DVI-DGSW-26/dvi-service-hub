import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * 휴대폰: #/account/devices 처럼 하위 주소로 처음 들어오거나 다른 화면에서 오면 맨 위 대신 그 칸(find) 제목을 상단 바 아래로. top 이면(display) 맨 위 그대로.
 * 화면을 옮길 때의 '맨 위로'(useHashRoute)는 부모의 layout effect 라 그 뒤(microtask, 그리기 전)에 옮긴다.
 * 이미 다른 자리면(상세 설정을 닫고 돌아올 때 scrollOnArrive) 두고, 이 주소를 새로 고침 · 뒤로 가기로 다시 열면 브라우저에 맡긴다.
 * 받는 중인 칸(스켈레톤)이 받은 내용으로 바뀌면 브라우저 스크롤 고정이 기준을 잃어 제목이 100px 남짓 밀렸다 — 사용자가 손대기 전까지
 * 제목을 처음 보인 자리에 붙든다(끝까지 못 올라가는 아래 칸도 그 자리). 받는 동안 Suspense 가 숨겼다 보이면 effect 가 다시 돌아 붙든 자리(hold)를 이어 쓴다
 */
export function useArriveAtSection(boxRef: RefObject<HTMLElement | null>, top: boolean, find: () => Element | null | undefined) {
  const hold = useRef<number | 'done'>(undefined)
  useLayoutEffect(() => {
    if (hold.current === 'done') return
    if (hold.current === undefined) {
      const doc = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      if (top || matchMedia('(width >= 64rem)').matches || (doc && doc.type !== 'navigate' && doc.name.endsWith(location.hash))) {
        hold.current = 'done'
        return
      }
    }
    let off = false
    let stop = () => void (off = true)
    queueMicrotask(() => {
      const box = boxRef.current
      const target = find()
      if (off || !box || !target) return
      if (hold.current === undefined) {
        if (scrollY !== 0) return void (hold.current = 'done')
        const bar = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
        // 12px — 칸 사이 간격(gap-5 · dv:gap-4)보다 조금 좁게, 위 칸 끝이 비치지 않게
        scrollTo({ top: scrollY + target.getBoundingClientRect().top - bar - 12, behavior: 'instant' })
        hold.current = target.getBoundingClientRect().top
      }
      const keep = hold.current
      if (keep === 'done') return
      const ro = new ResizeObserver(() => scrollBy({ top: target.getBoundingClientRect().top - keep, behavior: 'instant' }))
      ro.observe(box)
      const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
      const release = () => {
        hold.current = 'done'
        stop()
      }
      stop = () => {
        ro.disconnect()
        for (const e of events) removeEventListener(e, release)
      }
      for (const e of events) addEventListener(e, release, { passive: true })
    })
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 이 화면에 들어올 때 한 번만. 같은 화면에서 주소가 바뀌는 것(PC 메뉴)은 옮기지 않는다
  }, [])
}

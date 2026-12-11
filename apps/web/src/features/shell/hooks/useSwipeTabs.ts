import { useEffect, useRef } from 'react'
import { hrefOf, type Page } from '@/shared/hooks'
import { DRAG_START, FLING_SPEED, GLIDE, VELOCITY_WINDOW } from '@/shared/constants'
import { glide, motionOff, releaseSpeed, rubberband, type Trail } from '@/shared/lib'
import { NAV_ITEMS } from '../lib/navItems'

/** 화면 폭의 이만큼 넘게 밀고 놓으면 넘긴다 */
const COMMIT = 0.3
/** 옆이 위 · 아래보다 이만큼 커야 탭 넘기기로 본다 — 비스듬한 스크롤을 빼앗지 않게 */
const SLOPE = 1.2

/** 쓰는 중 — 민 손가락(id) · 시작점 · 민 거리(dx) · 지난 자리(trail, 빠르기용) · 정한 방향 */
interface Swipe { id: number; x: number; y: number; dx: number; trail: Trail; axis?: 'x' | 'y' }

/** 목록에서 민 손가락 — 다른 손가락 · 손날이 닿아도 처음 손가락만 따른다 */
const finger = (list: TouchList, id: number) => Array.from(list).find((t) => t.identifier === id)

/**
 * 손가락 아래가 스스로 옆으로 움직이는 곳인지 — 거기서 시작한 밀기는 그쪽 몫이다.
 * touch-action 이 pan-y · none 인 곳(카드 페이지 · 공지 넘기기 · 달력 등이 직접 받는다), 옆으로 스크롤되는 곳, 입력칸
 */
function ownsSwipe(target: EventTarget | null) {
  for (let el = target instanceof Element ? target : null; el && el.id !== 'main'; el = el.parentElement) {
    const s = getComputedStyle(el)
    if (/pan-y|none/.test(s.touchAction) && !s.touchAction.includes('pan-x')) return true
    if (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth) return true
    if (el.matches('input, textarea, select, [contenteditable]')) return true
  }
  return false
}

/**
 * 홈 배경(decor 의 Wallpaper)을 옆 탭 쪽으로 p(0~1)만큼 — 홈은 선명, 홈 밖은 흐리게(다른 화면 배경을 껐으면 숨김).
 * 밀기가 끝나면(to) 그 탭 값으로 300ms 에 마저 가고, 제자리로 돌아오면(to 없음) 적어 둔 값을 걷어 원래대로 돌아간다(styles/home.css 의 transition).
 * 넘어간 뒤 Wallpaper 가 적어 둔 값을 걷는다 — 그때는 새 화면의 값과 같다
 */
function blendWallpaper(from: Page, to: Page | null, p: number, live: boolean) {
  const w = document.querySelector<HTMLElement>('.wallpaper')
  if (!w) return
  if (live) w.dataset.swiping = ''
  else delete w.dataset.swiping
  if (!to) {
    w.style.removeProperty('--wall-muted')
    w.style.removeProperty('--wall-shown')
    return
  }
  const off = 'pagesOff' in w.dataset
  const state = (pg: Page) => (pg === 'home' ? [0, 1] : [1, off ? 0 : 1])
  const [m0, s0] = state(from)
  const [m1, s1] = state(to)
  w.style.setProperty('--wall-muted', String(m0 + (m1 - m0) * p))
  w.style.setProperty('--wall-shown', String(s0 + (s1 - s0) * p))
}

/** 옆 탭 화면(SwipePeek)을 드러낸다 — 처음 드러낼 때 상단 바 바로 아래부터 보이게 자리를 잡는다 */
function showPeek(el: HTMLElement) {
  if (!('swiping' in el.dataset)) {
    const bar = document.querySelector('.app-bar')?.getBoundingClientRect().bottom ?? 0
    el.style.setProperty('--peek-top', `${Math.max(0, bar - el.getBoundingClientRect().top)}px`)
  }
  el.dataset.swiping = ''
}

/**
 * 본문을 놓은 자리에서 x(px)까지 — 손 빠르기(v, px/ms, 오른쪽이 +)를 그대로 이어받는다(glide).
 * 시작 시각을 지금 프레임으로 박아 둔다 — 두지 않으면 합성기가 받아 갈 때까지 한 프레임 멈췄다가 출발했다
 */
function slideTo(el: HTMLElement, x: number, v: number) {
  const from = parseFloat(el.style.transform.slice('translateX('.length)) || 0
  const to = x ? `translateX(${x}px)` : 'none'
  const a = el.animate([{ transform: `translateX(${from}px)` }, { transform: to }], glide(x - from, v * Math.sign(x - from), GLIDE.min, GLIDE.max))
  a.startTime = document.timeline.currentTime
  el.style.transform = x ? to : ''
  return a.finished
}

/**
 * 좁은 화면에서 본문(#main)을 옆으로 밀어 탭을 넘긴다 — 앱의 탭처럼 본문이 손을 따라오고, 놓으면 넘어가거나 제자리로.
 * 처음 DRAG_START 만큼 움직인 방향으로 정하고, 옆이면 그때부터 화면 스크롤을 막는다. 끝 탭에서 더 밀면 고무줄처럼 조금만.
 * React 의 터치 핸들러는 passive 라 막을 수 없어 직접 건다.
 * 리스너는 한 번만 걸고 지금 탭은 ref 로 읽는다 — 탭이 바뀔 때마다 다시 걸면 손가락이 닿은 채 바뀐 순간 옛 리스너가 반쯤 민 본문을 남겼다
 */
export function useSwipeTabs(page: Page, enabled: boolean) {
  const pageRef = useRef(page)
  useEffect(() => {
    pageRef.current = page
  }, [page])

  useEffect(() => {
    if (!enabled) return
    /** dx 쪽(왼쪽으로 밀면 다음)에 있는 탭 */
    const neighbor = (dx: number) =>
      NAV_ITEMS[NAV_ITEMS.findIndex((n) => n.page === pageRef.current) + (dx < 0 ? 1 : -1)] as (typeof NAV_ITEMS)[number] | undefined
    const main = () => document.getElementById('main')
    let s: Swipe | null = null
    /** 밀어 넘긴 탭 — 새 화면으로 바뀔 때까지(본문이 화면 밖에 있는 동안) 다시 밀지 않는다 */
    let leaving: Page | null = null

    const down = (e: TouchEvent) => {
      // 옆으로 미는 중에 닿은 둘째 손가락 · 손날은 무시한다 — 전에는 밀기를 버려 본문이 반쯤 민 자리에 멈춰 남았다
      if (s?.axis === 'x' && finger(e.touches, s.id)) return
      const t = e.touches[0]
      if (leaving === pageRef.current) return void (s = null)
      leaving = null
      // #main 밖(탭 바 · 상단 바)은 조상마다 스타일을 읽는 ownsSwipe 까지 가지 않는다
      const free = e.touches.length === 1 && (e.target as Element).closest('#main') && !document.querySelector('dialog[open]') && !ownsSwipe(e.target)
      s = free ? { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, trail: [] } : null
    }
    const move = (e: TouchEvent) => {
      const t = s && finger(e.touches, s.id)
      if (!s || !t) return
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      const decided = s.axis
      s.axis ??= Math.hypot(dx, dy) < DRAG_START ? undefined : Math.abs(dx) > Math.abs(dy) * SLOPE ? 'x' : 'y'
      if (s.axis !== 'x') return
      e.preventDefault()
      s.trail.push({ t: e.timeStamp, p: dx })
      s.dx = dx
      const el = main()
      if (!el) return
      // 제자리로 돌아가는 중에 다시 잡으면 그 움직임을 멈추고 손을 따른다 — 안 멈추면 움직임이 끝나는 순간 손 자리로 튄다
      if (!decided) el.getAnimations().forEach((a) => a.cancel())
      // 옆에 드러나는 자리에 옆 탭 화면(SwipePeek) — 끝 탭이라 옆이 없으면 고무줄만.
      // 내려 본 자리에서 밀면 옆 화면은 상단 바 바로 아래부터 보인다
      const side = neighbor(dx)
      blendWallpaper(pageRef.current, side?.page ?? null, Math.min(1, Math.abs(dx) / innerWidth), true)
      if (side) showPeek(el)
      else delete el.dataset.swiping
      el.style.transform = `translateX(${neighbor(dx) ? dx : rubberband(dx, innerWidth)}px)`
    }
    const up = (e: TouchEvent) => {
      // 민 손가락이 떨어질 때만 — 다른 손가락 · 손날이 떨어진 것은 밀기를 끝내지 않는다
      if (s && !finger(e.changedTouches, s.id)) return
      const done = s
      s = null
      const el = main()
      if (done?.axis !== 'x' || !el) return
      const next = neighbor(done.dx)
      const v = releaseSpeed(done.trail, e.timeStamp, VELOCITY_WINDOW)
      const flung = Math.abs(v) > FLING_SPEED && Math.sign(v) === Math.sign(done.dx)
      if (next && (Math.abs(done.dx) > innerWidth * COMMIT || flung)) {
        // 밀던 쪽으로 마저 내보낸 뒤 탭을 옮긴다. 그 자리에는 옆 화면(SwipePeek)이 이미 들어와 있어,
        // 새 화면은 들어오는 움직임 없이 그 자리에 바로 바꿔 놓는다(App 의 usePageIn 이 data-swiped 를 본다) — 두 번 들어오지 않게
        blendWallpaper(pageRef.current, next.page, 1, false)
        leaving = pageRef.current
        el.dataset.swiped = ''
        const go = () => (location.hash = hrefOf(next.page))
        if (motionOff()) return go()
        slideTo(el, Math.sign(done.dx) * innerWidth, v).then(go, go)
        return
      }
      blendWallpaper(pageRef.current, null, 0, false)
      // 넘어가면 자리표시는 새 화면이 그려질 때 걷힌다(App 의 usePageIn) — 제자리로 돌아오면 다 돌아온 뒤에
      const settled = () => delete el.dataset.swiping
      if (motionOff()) {
        el.style.transform = ''
        settled()
      } else slideTo(el, 0, v).then(settled, settled)
    }

    // 시스템이 터치를 가져가면(가장자리 뒤로 가기 등) 넘기지 않고 제자리로
    const cancel = (e: TouchEvent) => {
      if (s && !finger(e.changedTouches, s.id)) return
      if (s) Object.assign(s, { dx: 0, trail: [] })
      up(e)
    }

    addEventListener('touchstart', down, { passive: true })
    addEventListener('touchmove', move, { passive: false })
    addEventListener('touchend', up)
    addEventListener('touchcancel', cancel)
    return () => {
      removeEventListener('touchstart', down)
      removeEventListener('touchmove', move)
      removeEventListener('touchend', up)
      removeEventListener('touchcancel', cancel)
    }
  }, [enabled])
}

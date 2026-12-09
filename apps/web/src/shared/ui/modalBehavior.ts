import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { project } from '@/shared/lib'
import { PHONE, SHEET_IN } from '@/shared/constants'

/** 끌어 내려 닫을 때 남은 거리를 내려가는 최대 시간 */
const SHEET_MS = 240

/**
 * 화면 문구(text)에 쓰는 Pretendard 조각을 앱이 한가할 때 미리 받는다. 글꼴은 글자 범위(unicode-range)별 조각(92개, 하나 약 34KB)으로 나뉘어
 * 처음 보는 글자가 그려질 때에야 받는다 — 그래서 처음 여는 시트는 대체 글꼴로 그려졌다가 약 0.1초 뒤 조각이 오면 줄 높이가 바뀌어,
 * 내용 높이를 따르는 시트(테마 · 사용자 메뉴)가 올라오는 도중 640 → 633px 로 줄었다(클래식, 디비전은 591 → 587px).
 * 한국어 문구 전체가 쓰는 조각은 17개이고 홈이 이미 12~13개를 받아 더 받는 것은 몇 개뿐이다. 여는 것을 미루지는 않는다 — 첫 누름이 늦어 보이는 것이 더 거슬린다.
 * 글꼴 stylesheet 는 load 전에 붙으니 load 뒤에 부른다
 */
export function preloadFonts(text: string) {
  if (!('fonts' in document)) return
  const chars = [...new Set(text)].join('')
  const run = () => void document.fonts.load(`1em ${getComputedStyle(document.body).fontFamily}`, chars).catch(() => undefined)
  const idle = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 1000))
  if (document.readyState === 'complete') idle()
  else addEventListener('load', idle, { once: true })
}

/**
 * 무거운 본문(조직도 나무 · 캘린더 달 세 장)은 시트가 다 열린 뒤(dialog 의 여는 애니메이션이 끝난 뒤)에 그린다 — 올라오는 동안은 머리말만.
 * 한 번에 그리면 dialog 를 연 첫 그림이 무거워 시트가 화면에 나오기까지 몇 프레임이 걸렸고, 올라오는 도중에 그리면 그 프레임들이 멈췄다가
 * 건너뛰었다(에뮬레이터 WebView 133, 운영 빌드, 주 스레드 4배 느리게). 여는 것을 미루지는 않는다(preloadFonts 와 같은 원칙).
 * inside 는 dialog 안의 아무 요소. 애니메이션을 껐으면 바로 그린다. 닫히는 동안은 본문을 그대로 두고, 다시 열 때(붙인 채 여닫는 사내정보의 조직도) 다시 미룬다
 */
export function useOpenedBody(open: boolean, inside: RefObject<HTMLElement | null>) {
  const [ready, setReady] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setReady(false)
  }
  useEffect(() => {
    if (!open || ready) return
    let live = true
    // 끌기를 시작하면(useSheetDrag 가 finish) · 닫으면(sheet-out 으로 바뀌어 cancel) 끝난 것으로 본다
    const anims = inside.current?.closest('dialog')?.getAnimations() ?? []
    void Promise.allSettled(anims.map((a) => a.finished)).then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [open, ready, inside])
  return ready
}

/**
 * 휴대폰 시트를 끌어 내려 닫기. 손잡이뿐 아니라 시트 어디서든 — 누른 곳이 맨 위까지 스크롤된 상태에서
 * 아래로 끌면 내용 대신 시트가 손가락과 1:1 로 내려온다(가로로 넘기는 목록 · 스크롤 중인 목록은 그대로).
 * 뒤의 어두운 막도 내려온 만큼 옅어진다(--sheet-drag). 놓을 때의 속도로 멈출 자리를 내다봐
 * 시트 높이의 1/3 을 넘으면 그 속도 그대로 내려가 닫히고, 아니면 제자리로 돌아간다.
 * 휴대폰은 손가락이라 터치 이벤트로 받는다 — 맨 위에서 아래로 끄는 첫 움직임을 취소해야 브라우저가 스크롤로 가져가지 않는다.
 */
export function useSheetDrag(panel: RefObject<HTMLElement | null>, dialog: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const el = panel.current
    const d = dialog.current
    if (!el || !d || !open) return
    let s: { x0: number; y0: number; last: number; t: number; v: number; mode: 'idle' | 'drag' | 'pass'; handle: boolean } | null = null

    // 옮기는 것은 판이 아니라 dialog — 휴대폰 시트의 dialog 는 열려 있는 내내 제 층(overlay.css 의 will-change)이라 옮겨도 다시 그리지 않는다.
    // 판을 옮기면 끄는 첫 프레임에 판이 새 층이 되며 큰 유리(흐림)를 다시 그려, 한두 프레임 머리 · 아래쪽이 비고 뒤 막이 걷혀 보였다
    const move = (y: number) => {
      d.style.transform = `translateY(${y}px)`
      d.style.setProperty('--sheet-drag', String(Math.max(0, y) / el.offsetHeight))
    }
    const settle = (y: string, ms: number, ease: string) => {
      d.style.transition = `transform ${ms}ms ${ease}, --sheet-drag ${ms}ms ${ease}`
      d.style.transform = `translateY(${y})`
      d.style.setProperty('--sheet-drag', y === '0' ? '0' : '1')
    }
    // 제자리로 돌아오면 끌기 전 그대로 — 남은 transform 은 안의 fixed 판(날짜 고르기)의 기준을 바꾼다
    const back = () => {
      // 제자리로 올라가는 것도 시트가 열릴 때와 같은 시간 · 곡선(motion.ts 의 SHEET_IN)
      settle('0', SHEET_IN.ms, SHEET_IN.ease)
      const done = (e: TransitionEvent) => {
        if (e.target !== d || e.propertyName !== 'transform') return
        d.removeEventListener('transitionend', done)
        if (s?.mode === 'drag' || 'closing' in d.dataset) return
        d.style.removeProperty('transform')
        d.style.removeProperty('transition')
        d.style.removeProperty('--sheet-drag')
      }
      d.addEventListener('transitionend', done)
    }

    const onStart = (e: TouchEvent) => {
      if (e.touches.length > 1 || !matchMedia(PHONE).matches) {
        s = null
        return
      }
      const p = e.touches[0]
      const handle = !!(e.target as Element).closest('[data-sheet-handle]')
      s = { x0: p.clientX, y0: p.clientY, last: p.clientY, t: e.timeStamp, v: 0, mode: 'idle', handle }
    }
    const onMove = (e: TouchEvent) => {
      if (!s || s.mode === 'pass') return
      const p = e.touches[0]
      if (s.mode === 'idle') {
        const dx = p.clientX - s.x0
        const dy = p.clientY - s.y0
        // 조금 움직인 뒤에 방향을 정한다 — 누르기만 한 탭 · 살짝 떨린 손은 그대로 둔다
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        const down = dy > 0 && Math.abs(dy) > Math.abs(dx)
        s.mode = s.handle || (down && !canScroll(e.target, d, -1)) ? 'drag' : 'pass'
        if (s.mode === 'pass') return
        // 끌기 시작한 자리를 0 으로 — 방향을 정하느라 움직인 몇 px 만큼 튀지 않게
        s.y0 = p.clientY
        d.style.transition = 'none'
        // 올라오는 중(sheet-in)에 잡으면 그 애니메이션이 인라인 transform 을 덮는다 — 끝으로 보내고 손을 따른다
        d.getAnimations().forEach((a) => a.finish())
      }
      e.preventDefault()
      const dt = e.timeStamp - s.t
      // 최근 움직임에 무게를 둔 속도 — 놓는 순간의 손 빠르기
      if (dt > 0) s.v = 0.8 * (((p.clientY - s.last) / dt) * 1000) + 0.2 * s.v
      s.last = p.clientY
      s.t = e.timeStamp
      const dy = p.clientY - s.y0
      // 위로는 올라가지 않는다 — 바닥에 붙은 시트라 올리면 아래가 뜬 게 보인다
      move(Math.max(0, dy))
    }
    const onEnd = (e: TouchEvent) => {
      const g = s
      s = null
      if (g?.mode !== 'drag') return
      // 끝에 멈췄다 놓으면 속도는 0
      const v = e.timeStamp - g.t > 80 ? 0 : g.v
      const dy = Math.max(0, g.last - g.y0)
      const h = el.offsetHeight
      if (dy + project(v, 0.998) > h / 3) { // 시트는 스크롤처럼 길게 미끄러진다
        // 손 속도를 이어받아 남은 거리를 내려간다 (느리게 놓아도 SHEET_MS 안에)
        const ms = Math.min(SHEET_MS, Math.max(120, ((h - dy) / Math.max(v, 1)) * 1000))
        d.dataset.dragged = ''
        settle('100%', ms, 'cubic-bezier(0.2, 0.6, 0.4, 1)')
        close.current()
      } else back()
    }
    const onCancel = () => {
      if (s?.mode === 'drag') back()
      s = null
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onCancel)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onCancel)
    }
  }, [panel, dialog, open])
}

/**
 * 뒤로 가기(휴대폰 뒤로 단추 · 브라우저 뒤로)로 닫기. 열 때 방문 기록을 하나 쌓고, 뒤로 가서 그 기록이 빠지면 닫는다.
 * 닫기 단추 · Esc · 바깥 누름으로 닫으면 쌓아 둔 기록을 되돌린다. 모달 위에 모달이 뜨면 기록도 차례로 쌓여 하나씩 닫힌다.
 * 하나가 닫히며 다른 하나가 열리면(메뉴 시트 → 로그아웃 확인) 새 창이 닫히는 창의 칸을 넘겨받는다.
 * 주소(#/...)는 바꾸지 않으니 화면 이동(hashchange)은 일어나지 않는다.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const id = useId()
  const close = useRef(onClose)
  // 지금 열려 있는지 — 정리 뒤 곧바로 다시 붙는 경우(개발 모드 StrictMode)를 가려낸다
  const active = useRef(false)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open) return
    active.current = true
    closing.delete(id)
    const modals = () => (history.state as { portalModals?: string[] } | null)?.portalModals
    const mine = () => modals()?.includes(id)
    if (!mine()) {
      // 같은 순간에 닫히는 창(메뉴 시트 → 로그아웃 확인)의 기록 칸은 넘겨받는다. 새 칸을 쌓으면 닫히는 창의 history.back() 이 이 칸을 빼 곧바로 닫힌다
      const stale = (modals() ?? []).filter((m) => closing.has(m))
      stale.forEach((m) => closing.delete(m))
      const rest = (modals() ?? []).filter((m) => !stale.includes(m))
      const state = { ...(history.state as object | null), portalModals: [...rest, id] }
      if (stale.length) history.replaceState(state, '')
      else history.pushState(state, '')
    }
    const onPop = () => {
      if (!mine()) close.current()
    }
    addEventListener('popstate', onPop)
    return () => {
      active.current = false
      closing.add(id)
      removeEventListener('popstate', onPop)
      // 한 박자 뒤에 — 그새 다시 열렸으면(StrictMode 의 정리 → 재실행) 기록을 그대로 둔다.
      // 뒤로 가기로 닫혔으면 기록은 이미 빠졌고, 다른 창이 넘겨받았으면 closing 에서 빠져 있다
      window.setTimeout(() => {
        if (closing.delete(id) && !active.current && mine()) history.back()
      })
    }
  }, [open, id])
}

/** 정리됐지만 아직 기록 칸을 되돌리지 않은 창(useBackToClose 의 id) */
const closing = new Set<string>()

const SCROLL_KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, End: 1, ' ': 1, ArrowUp: -1, PageUp: -1, Home: -1 }

/** 누른 자리부터 모달 끝까지 올라가며, 이 방향으로 더 스크롤할 수 있는 상자가 있는지 */
function canScroll(target: EventTarget | null, root: HTMLElement, dir: number) {
  for (let el = target as HTMLElement | null; el && el !== root; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
      if (dir < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true
    }
  }
  return false
}

/**
 * 모달이 떠 있는 동안 뒤 화면 스크롤을 막는다. overflow:hidden 은 스크롤바를 없애 화면이 밀리므로 쓰지 않고,
 * 모달 안에서 더 굴릴 곳이 없는 휠 · 터치 · 키 입력만 취소한다.
 */
export function useScrollTrap(ref: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    const d = ref.current
    if (!d || !open) return
    let touchX = 0
    let touchY = 0
    // 취소할 수 없는 입력(트랙패드 관성 등)으로 밀려도 열 때 자리로 되돌린다.
    // 떠 있는 동안 뒤 화면이 바뀌면(홈 위에 띄우는 상세 설정, ThemeMenu) 새 화면이 정한 첫 자리(useHashRoute 의 맨 위)를 새 기준으로 삼는다
    let { scrollX: x, scrollY: y } = window
    let moved = false
    const onScroll = () => {
      if (moved) {
        moved = false
        x = window.scrollX
        y = window.scrollY
      } else if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y)
    }
    const onRoute = () => void (moved = true)
    const onWheel = (e: WheelEvent) => {
      if (!canScroll(e.target, d, Math.sign(e.deltaY))) e.preventDefault()
    }
    const onTouchStart = (e: TouchEvent) => {
      touchX = e.touches[0].clientX
      touchY = e.touches[0].clientY
    }
    const onTouchMove = (e: TouchEvent) => {
      const { clientX, clientY } = e.touches[0]
      // 가로로 넘기는 목록(조직도 팀 · 오늘 일정 날짜)은 그대로 — 뒤 화면은 가로로 스크롤되지 않는다(styles/base.css 의 overflow-x: clip)
      if (Math.abs(clientX - touchX) > Math.abs(clientY - touchY)) return
      if (!canScroll(e.target, d, Math.sign(touchY - clientY))) e.preventDefault()
    }
    const onKey = (e: KeyboardEvent) => {
      const dir = SCROLL_KEYS[e.key]
      const el = e.target as HTMLElement
      if (!dir || el.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === ' ' && el.closest('button, a')) return // 스페이스는 버튼 누름
      if (!canScroll(el, d, dir)) e.preventDefault()
    }
    d.addEventListener('wheel', onWheel, { passive: false })
    d.addEventListener('touchstart', onTouchStart, { passive: true })
    d.addEventListener('touchmove', onTouchMove, { passive: false })
    d.addEventListener('keydown', onKey)
    addEventListener('scroll', onScroll)
    addEventListener('hashchange', onRoute)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('hashchange', onRoute)
      d.removeEventListener('wheel', onWheel)
      d.removeEventListener('touchstart', onTouchStart)
      d.removeEventListener('touchmove', onTouchMove)
      d.removeEventListener('keydown', onKey)
    }
  }, [ref, open])
}

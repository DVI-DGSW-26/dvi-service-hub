import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { StackLayout } from '../hooks/useStackLayout'
import { useI18n } from '@/shared/i18n'
import { haptic, motionOff } from '@/shared/lib'
import { EASE, SHEET_IN } from '@/shared/constants'
import { type Item } from '../lib/widgetLayout'
import { STACK_CELLS, blocked, keepEdge, makeRoom, shifted, stackSizeOf } from '../lib/stackLayout'
import { type StackSize } from '@/shared/widget'
import { text, type WidgetDef } from '../lib/widgetDef'
import { StackFrame, type Side } from './StackFrame'
import { fromOverlay } from '../hooks/useLongPress'
import { reach } from '../lib/reach'
interface StackBoardProps {
  layout: StackLayout
  defs: WidgetDef[]
  editing: boolean
  /** 홈 편집을 켠다 — 쉴 때 위젯을 길게 누르면 상단 바의 홈 편집과 같은 편집으로 들어간다 */
  onEdit: () => void
  /** 위젯을 골랐는지 — App 이 아래 막대(편집 독 · 탭 바)를 숨긴다 */
  onPick: (picking: boolean) => void
  /** 끌어 옮긴 위젯을 놓았다 — 놓기를 완료로 보고 편집을 끝낸다 */
  onDone: () => void
  /** 위젯 하나 — WidgetGrid 의 것을 그대로 쓴다. stack 은 칸 수(크기 손잡이를 끄는 동안은 놓으면 될 크기), overlay 는 고른 위젯 위에 얹는 테두리 · 손잡이 */
  renderWidget: (c: Item, index: number, list: Item[], opts: { stack: StackSize; overlay?: ReactNode }) => ReactNode
}

/** 이만큼(ms) 누르고 있으면 위젯이 들린다(쉴 때는 편집이 켜지며) — 그 전에 움직이면 스크롤(터치) · 글자 고르기(마우스) */
const HOLD = 350
/** 끄는 위젯이 화면 위 · 아래 끝 이만큼(px) 안에 오면 화면이 따라 스크롤된다 — 끝에 가까울수록 빠르게, 맨 끝에서 초당 SCROLL_MAX(px) */
const EDGE = 100
const SCROLL_MAX = 1100
/**
 * 좁은 화면의 위젯 판 — 4칸 격자에 좁은 화면 순서 · 크기(1×1 ~ 4×4, lib/widgetLayout.ts 의 STACK_CELLS)대로 쌓는다. 편집은 홈 화면 그 자리에서(삼성 One UI 처럼).
 * 쉴 때: 누르면 위젯 기능(링크 등)이 그대로 돈다. 길게 누르면 홈 편집이 켜지고(상단 바의 홈 편집과 같은 상태) 그 위젯이 골라진다.
 * 편집 중: 위젯을 누르면 그 위젯에만 테두리 · 변 손잡이, 다시 누르거나 바깥 · Esc 면 꺼진다. 좌우 손잡이는 가로 칸 수, 위아래는 세로 칸 수
 *   (그 위젯이 그릴 수 있는 것만, 놓으면 저장). 반 칸을 넘을 때마다 위젯이 칸 단위로 늘거나 줄며 짧게 진동하고, 아래 위젯은 그때 같이 밀려 내려가거나 올라와 빈칸을 채운다. 테두리는 늘 위젯 크기 그대로 함께 바뀐다.
 *   고른 동안 아래 막대는 숨는다.
 * 옮기기: 길게 누른 채 움직이면 위젯이 손을 따라 뜨고(테두리는 숨김), 놓일 칸에 점선 자리가 보인다. 손이 다른 위젯의 앞쪽 반이면 그 앞, 뒤쪽 반이면 뒤
 *   — 4칸보다 좁은 위젯은 좌우 반, 4칸 폭은 위아래 반. 이미 그 자리면 그대로라 크기가 달라도 오가지 않는다. 비키는 위젯은 미끄러지고, 끝에 대면 스크롤된다.
 *   놓으면 그걸 완료로 보고 편집이 끝난다.
 * 키보드는 편집 중 위젯에 초점을 두고 화살표로 옮기고, Enter 로 골라 손잡이로 간다. 넓은 화면 칸 배치는 건드리지 않는다.
 */
export function StackBoard({ layout, defs, editing, onEdit, onPick, onDone, renderWidget }: StackBoardProps) {
  const { t } = useI18n()
  const boardRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const byType = new Map(defs.map((d) => [d.type, d]))
  // 끄는 동안의 순서 — 놓기 전에는 저장하지 않는다. 화면 끝 자동 스크롤(requestAnimationFrame)은 처음 렌더의 함수를 계속 불러 ref 에도 둔다
  const [preview, setPreview] = useState<string[] | null>(null)
  const order = useRef<string[] | null>(null)
  // 크기 손잡이를 끄는 동안 놓으면 될 크기 — 저장 전이지만 판은 이 크기의 칸으로 놓는다(이웃도 그에 맞춰 비킨다, StackFrame)
  const [look, setLook] = useState<{ i: string; size: StackSize } | null>(null)
  const show = (next: string[] | null) => {
    order.current = next
    setPreview(next)
  }
  const ids = preview ?? layout.items.map((c) => c.i)
  const items = ids.map((i) => layout.items.find((c) => c.i === i)).filter((c): c is Item => c !== undefined && byType.has(c.i))
  const sizeOf = (i: string) => stackSizeOf(byType.get(i)?.stack ?? ['m'], layout.sizes[i])

  const el = (i: string) => boardRef.current?.querySelector<HTMLElement>(`:scope > [data-type="${i}"]`)
  const children = () => [...(boardRef.current?.querySelectorAll<HTMLElement>(':scope > [data-type]') ?? [])]
  /** 위젯마다 지금 화면 자리 — 판을 다시 놓기 직전에 재 두고 slide 에 넘긴다 */
  const rects = () => new Map(children().map((c) => [c.dataset.type, c.getBoundingClientRect()]))
  /** 다시 놓인 위젯을 재 둔 옛 자리(old)에서 새 자리로 미끄러뜨린다(FLIP). skip 은 제자리에 두는 위젯(손에 든 · 크기를 바꾼 위젯) */
  const slide = (old: Map<string | undefined, DOMRect>, skip: string | undefined, ms: number) => {
    if (motionOff()) return
    for (const c of children()) {
      const from = old.get(c.dataset.type)
      if (!from || c.dataset.type === skip) continue
      const to = c.getBoundingClientRect()
      const [dx, dy] = [from.left - to.left, from.top - to.top]
      if (dx || dy) c.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: ms, easing: EASE })
    }
  }

  /** 누른 위젯 — lifted 는 길게 눌러 골라졌는지, moved 는 그 뒤 움직여 옮기는 중인지. ox · oy 는 잡은 점이 위젯 왼쪽 위에서 떨어진 거리 */
  const held = useRef<{ i: string; id: number; x: number; y: number; lifted: boolean; moved: boolean; timer: number; ox: number; oy: number } | null>(null)
  /** 순서를 바꾸기 직전 위젯 자리 — 다시 그린 뒤 그만큼 미끄러지게 */
  const before = useRef<Map<string | undefined, DOMRect> | null>(null)
  const scroll = useRef(0)
  /** 길게 눌러 편집을 켰으면 손을 뗄 때의 누르기(링크 열기 등)는 버린다 — 다음에 누를 때 푼다 */
  const swallow = useRef(false)
  /** 크기를 바꾸며 붙든 끝이 움직이지 않게 — 판 위 빈 자리(top, 화면 맨 위라 더 못 올린 만큼, lib/stackLayout.ts 의 makeRoom)와 문서 높이(body min-height).
   * 문서는 편집 동안 줄지 않고 필요하면 늘어난다 — 줄면 스크롤이 당겨져 화면 아래쪽 위젯의 끝이 움직였고, 화면보다 짧은 홈은 더 내릴 수 없었다.
   * 놓는 순간 걷는다(settle). 스타일로 바로 건다(flushSync 뒤 같은 틀에서 재야 해서) */
  const room = useRef(0)
  /** 끄는 동안 손잡이가 손에 닿는 화면 안(lib/reach.ts) — 끄기 처음에 한 번 잰다 */
  const view = useRef<ReturnType<typeof reach> | null>(null)
  const hold = (top: number, height: number) => {
    room.current = top
    if (boardRef.current) boardRef.current.style.paddingTop = top ? `${top}px` : ''
    document.body.style.minHeight = height ? `${height}px` : ''
  }
  /** 길게 눌러 편집을 켠 위젯의 화면 위치 — 편집 안내 줄이 생겨 판이 밀려도 손 아래 그대로 있게 스크롤로 되돌린다 */
  const anchor = useRef<{ i: string; top: number } | null>(null)

  // 고른 위젯(테두리 · 손잡이) — 편집이 끝나면 함께 꺼진다
  const [picked, setPicked] = useState<string | null>(null)
  if (!editing && picked) setPicked(null)
  useEffect(() => onPick(!!picked), [picked, onPick])
  useEffect(() => () => onPick(false), [onPick])
  // 판이 편집 중에 사라지면(다른 화면으로) 붙든 문서 높이를 걷는다
  useEffect(() => () => void (document.body.style.minHeight = ''), [])
  useLayoutEffect(() => {
    const a = anchor.current
    anchor.current = null
    const node = a && el(a.i)
    if (node) scrollBy(0, node.getBoundingClientRect().top - a.top)
  }, [editing])
  // 실제 폰은 든 뒤 움직이면 브라우저가 스크롤로 가져가 pointercancel 을 보낸다 — 든 동안만 막는다.
  // touch-action 은 손을 댈 때 정해져 나중에 바꿀 수 없고, React 의 onTouchMove 는 passive 라 직접 단다
  useEffect(() => {
    const stop = (e: TouchEvent) => held.current?.lifted && e.preventDefault()
    document.addEventListener('touchmove', stop, { passive: false })
    return () => document.removeEventListener('touchmove', stop)
  }, [])
  // 고른 위젯 밖을 누르거나 Esc 면 꺼진다 — Esc 는 편집 끝내기(App)보다 먼저 받아 거기서 멈춘다
  useEffect(() => {
    if (!picked) return
    const outside = (e: globalThis.PointerEvent) => !el(picked)?.contains(e.target as Node) && setPicked(null)
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
      e.stopPropagation()
      setPicked(null)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', esc)
      // 크기 손잡이를 끄는 중에 고르기가 풀렸다(다른 손가락 · Esc · 편집 끝) — 손잡이가 놓기 전에 사라져 resize 가 불리지 않는다. 미리 보던 크기 · 빈 자리를 걷고 처음 크기로
      const node = el(picked)
      if (node?.dataset.resizing === undefined) return
      delete node.dataset.resizing
      setLook(null)
      hold(0, 0)
    }
  }, [picked])

  /** 들린 위젯을 손에 붙이고, 놓일 칸에 점선 자리를 둔다 — offset 값은 translate(FLIP 포함)를 빼고 잰 칸 자리 */
  const follow = () => {
    const h = held.current
    const node = h ? el(h.i) : undefined
    const board = boardRef.current
    if (!h?.moved || !node || !board) return
    const b = board.getBoundingClientRect()
    node.style.translate = `${h.x - h.ox - b.left - node.offsetLeft}px ${h.y - h.oy - b.top - node.offsetTop}px`
    Object.assign(slotRef.current?.style ?? {}, { left: `${node.offsetLeft}px`, top: `${node.offsetTop}px`, width: `${node.offsetWidth}px`, height: `${node.offsetHeight}px` })
  }
  /** 손 아래 위젯의 앞 · 뒤로 — 바뀌면 순서만 미리 보여 준다 */
  const reorder = () => {
    const h = held.current
    const cur = order.current
    if (!h?.moved || !cur) return
    const target = children().find((c) => {
      if (c.dataset.type === h.i) return false
      const r = c.getBoundingClientRect()
      return h.x >= r.left && h.x <= r.right && h.y >= r.top && h.y <= r.bottom
    })
    const type = target?.dataset.type
    if (!target || type === undefined) return
    const r = target.getBoundingClientRect()
    // data-stack 은 DOM 에서 읽어 모르는 값일 수 있다
    const cells = STACK_CELLS[target.dataset.stack as StackSize] as [number, number] | undefined
    const narrow = cells !== undefined && cells[0] < 4
    const after = narrow ? h.x > r.left + r.width / 2 : h.y > r.top + r.height / 2
    const next = cur.filter((i) => i !== h.i)
    next.splice(next.indexOf(type) + (after ? 1 : 0), 0, h.i)
    if (next.join() === cur.join()) return
    before.current = rects()
    show(next)
  }
  // 순서가 바뀐 뒤 — 비킨 위젯은 옛 자리에서 미끄러져 오고, 들린 위젯 · 점선 자리는 새 칸 기준으로 다시
  useLayoutEffect(() => {
    const old = before.current
    before.current = null
    if (old) slide(old, held.current?.i, 200)
    follow()
  })

  // 골라진 뒤에는 터치로 움직여도 화면이 스크롤되지 않게 — 브라우저가 미리 알도록 판에 늘 걸어 두고, 고른 동안만 막는다.
  // 캡처로 먼저 받아 위젯 안(업무시스템 카드 넘기기 등)으로 내려보내지 않는다 — 위젯과 안의 카드가 같이 움직이지 않게
  useEffect(() => {
    const board = boardRef.current
    const block = (e: TouchEvent) => {
      if (!held.current?.lifted) return
      e.preventDefault()
      e.stopPropagation()
    }
    board?.addEventListener('touchmove', block, { capture: true, passive: false })
    return () => board?.removeEventListener('touchmove', block, { capture: true })
  }, [])

  /** 길게 눌렀다 — 쉴 때면 편집을 켜고, 그 위젯을 고른다. 실제로 움직이기 전까지는 고른 그대로 */
  const lift = () => {
    const h = held.current
    const node = h && el(h.i)
    if (!h || !node) return
    const r = node.getBoundingClientRect()
    Object.assign(h, { lifted: true, ox: h.x - r.left, oy: h.y - r.top })
    if (!editing) {
      swallow.current = true
      anchor.current = { i: h.i, top: r.top }
      onEdit()
    }
    setPicked(h.i)
    haptic(10)
  }
  /** 골라진 채 움직이기 시작 — 옮기는 중으로 */
  const startMove = () => {
    const h = held.current
    const node = h ? el(h.i) : undefined
    if (!h || !node) return
    h.moved = true
    node.dataset.lifted = ''
    show(layout.items.map((c) => c.i))
    // 화면 끝에 대고 있으면 따라 스크롤 — 들어간 깊이의 제곱으로 빨라지고, 프레임 간격(dt)만큼 움직여 화면 빠르기와 상관없이 고르다.
    // 스크롤된 만큼 손 아래 위젯이 바뀌니 다시 견준다
    // 간격은 프레임 시각끼리만 잰다 — 첫 프레임은 잴 앞 프레임이 없어 움직이지 않는다
    let last = 0
    const tick = (now: number) => {
      const g = held.current
      if (!g?.moved) return
      const dt = last ? Math.min(now - last, 32) : 0
      last = now
      const depth = g.y < EDGE ? g.y - EDGE : g.y > innerHeight - EDGE ? g.y - innerHeight + EDGE : 0
      const dy = Math.sign(depth) * SCROLL_MAX * Math.min(1, Math.abs(depth) / EDGE) ** 2 * (dt / 1000)
      if (Math.abs(dy) >= 0.5) {
        scrollBy(0, dy)
        follow()
        reorder()
      }
      scroll.current = requestAnimationFrame(tick)
    }
    scroll.current = requestAnimationFrame(tick)
  }
  const drop = () => {
    const h = held.current
    held.current = null
    if (!h) return
    clearTimeout(h.timer)
    if (!h.moved) return
    cancelAnimationFrame(scroll.current)
    const node = el(h.i)
    if (node) {
      delete node.dataset.lifted
      // 손에서 칸 자리로 내려앉는다
      const from = node.style.translate
      node.style.translate = ''
      if (!motionOff()) node.animate([{ translate: from }, { translate: '0 0' }], { duration: 220, easing: EASE })
    }
    if (order.current) layout.move(h.i, order.current.indexOf(h.i))
    show(null)
    // 옮기고 놓으면 그대로 완료 — 고른 채 남겨 두지 않고 편집을 끝낸다(길게 눌러 고르기만 했으면 크기 손잡이를 쓰게 편집 그대로)
    onDone()
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swallow.current = false
    const i = (e.target as Element).closest<HTMLElement>('[data-type]')?.dataset.type
    // 쉴 때는 위젯 안 버튼(한 줄 위젯은 통째로 버튼)을 길게 눌러도 든다 — 짧게 누르면 버튼 그대로. 편집 중 버튼은 손잡이 · 빼기뿐이라 들지 않는다(내용은 inert)
    if (e.button !== 0 || i === undefined || fromOverlay(e) || (e.target as Element).closest(editing ? 'button, input, .no-drag' : 'input, .no-drag')) return
    held.current = { i, id: e.pointerId, x: e.clientX, y: e.clientY, lifted: false, moved: false, timer: window.setTimeout(lift, HOLD), ox: 0, oy: 0 }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current
    if (h?.id !== e.pointerId) return
    const far = Math.hypot(e.clientX - h.x, e.clientY - h.y) >= 6
    // 골라지기 전에 움직이면 스크롤 · 글자 고르기 — 길게 누르기를 그만둔다
    if (!h.lifted) {
      if (far) drop()
      return
    }
    if (!h.moved) {
      if (!far) return
      if (e.pointerType !== 'touch') e.currentTarget.setPointerCapture(e.pointerId)
      startMove()
    }
    h.x = e.clientX
    h.y = e.clientY
    follow()
    reorder()
  }

  /**
   * 위젯 i 의 칸 크기를 바꾼다(change) — 바뀐 칸으로 판을 다시 놓고, 이웃 위젯을 바뀌기 직전 자리에서 새 자리로 미끄러뜨린다(FLIP). 바꾼 위젯은 그 자리에 바로.
   * 끄는 동안(반 칸마다 미리 보기)과 놓을 때 · 키보드 한 단계가 같이 쓴다 — 키우면 아래 위젯이 밀려 내려가고, 줄이면 올라와 빈칸을 채운다.
   * 손잡이는 자기 쪽 끝만 움직인다 — 위 손잡이(t)면 아래 끝, 다른 손잡이는 위 끝이 제자리에 있게 스크롤한다(lib/stackLayout.ts 의 keepEdge).
   * size 를 주면(끄는 동안) 그 크기로 끄는 끝이 손 닿는 화면 밖으로 나가거나 붙들 끝이 움직일 때(lib/stackLayout.ts 의 shifted) 바꾸지 않고 false — 손잡이가 고무줄 저항으로 알린다(StackFrame).
   * 폭 · 높이는 이어 바꾸지 않는다 — 바뀌는 동안 새 모양이 칸 사이 크기로 그려져 카드가 겹쳤다.
   * View Transition 은 쓰지 않는다 — 바뀌는 동안 화면 전체를 그림으로 덮어 테두리가 그 아래로 들어갔다
   */
  const reflow = (i: string, side: Side, change: () => void, size?: StackSize) => {
    // 막혔는지는 이 위젯만 재고 본다 — 막힌 채 끄는 동안 판 전체를 재지 않게. 손 닿는 화면 안은 끄기마다 한 번(settle 이 걷는다)
    const [was, cur] = [el(i)?.getBoundingClientRect(), look?.i === i ? look.size : sizeOf(i)]
    if (size && was && blocked(was, was.height + (STACK_CELLS[size][1] - STACK_CELLS[cur][1]) * cell()[1], (view.current ??= reach()), side === 't')) return false
    const first = rects()
    hold(room.current, document.documentElement.scrollHeight)
    flushSync(change)
    const node = el(i)
    if (node && was) {
      const now = node.getBoundingClientRect()
      // 붙들 끝이 움직이는 크기(그 자리에 들어가지 않는다)면 그리기 전에 되돌린다 — look 은 이 렌더의 값(바꾸기 전)이다
      if (size && shifted(was, now, side)) { flushSync(() => setLook(look)); return false }
      const r = makeRoom(keepEdge(was, now, side === 't'), scrollY, room.current)
      hold(r.top, Math.max(document.documentElement.scrollHeight, scrollY + r.by + innerHeight))
      if (r.by) scrollBy({ top: r.by, behavior: 'instant' })
    }
    // 크기를 바꾼 위젯은 미끄러뜨리지 않는다 — 옛 자리에서 오면 위 손잡이로 키울 때 아래 끝이 260ms 동안 내려갔다 돌아와 잡지 않은 쪽이 자라 보였다
    slide(first, i, 260)
    return true
  }
  /** 크기 손잡이를 놓았다(키보드면 한 단계) — 그 크기로 저장한다. 크기가 그대로면(누르기만 했거나 처음 크기로 되돌려 놓았다) 저장하지 않는다 — 기본 크기를 저장값으로 굳히지 않게 */
  const resize = (i: string, s: StackSize, side: Side) => {
    reflow(i, side, () => {
      setLook(null)
      if (s !== sizeOf(i)) layout.resize(i, s)
    })
    settle(i)
  }
  /**
   * 놓았다 — 끄는 동안 둔 빈 자리 · 문서 높이를 걷는다. 걷어 위젯 i 가 움직인 만큼 먼저 스크롤로 되돌려 화면에서 아무것도 움직이지 않게 하고,
   * 스크롤로 못 받는 만큼(짧은 홈 · 화면 맨 위 · 맨 아래)만 지금 제자리로 미끄러진다 — 놓아 제자리로 가는 움직임이라 시트와 같은 시간 · 곡선(SHEET_IN). 나중에(편집을 끝낼 때) 따로 움직이지 않게 놓는 순간에 한다
   */
  const settle = (i: string) => {
    const first = rects()
    const was = first.get(i)
    hold(0, 0)
    view.current = null
    const now = el(i)?.getBoundingClientRect()
    if (was && now && now.top !== was.top) scrollBy({ top: now.top - was.top, behavior: 'instant' })
    slide(first, undefined, SHEET_IN.ms)
  }
  /** 한 칸(+ 간격)의 [폭, 높이] — 높이는 그려진 첫 줄에서 잰다(넓은 화면은 폭보다 낮다, styles/widgets/stack.css) */
  const cell = (): [number, number] => {
    const board = boardRef.current
    // 간격은 CSS 값(styles/widgets/board.css 의 1rem) 그대로 — 글자 크기 설정으로 1rem 이 16px 가 아닐 수 있다
    const css = board && getComputedStyle(board)
    const [gx, gy] = css ? [parseFloat(css.columnGap), parseFloat(css.rowGap)] : [16, 16]
    const w = ((board?.clientWidth ?? 0) + gx) / 4
    const row = css ? parseFloat(css.gridTemplateRows) : NaN
    return [w, Number.isNaN(row) ? w : row + gy]
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const node = e.target as HTMLElement
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
    const i = node.dataset.type
    if (!editing || !i) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setPicked(picked === i ? null : i); return;
    }
    if (!d) return
    e.preventDefault()
    layout.move(i, ids.indexOf(i) + d)
    requestAnimationFrame(() => el(i)?.focus())
  }

  return (
    // 칸 폭을 판 폭에서 정하려고 한 겹 감싼다(styles/widgets/stack.css 의 .stack-wrap)
    <div className="stack-wrap">
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 위젯(listitem)에서 올라온 누르기 · 키를 판이 한꺼번에 받는다. 초점은 위젯에 간다 */}
      <div
        ref={boardRef}
        role="list"
        aria-label={editing ? t.widgets.editHintStack : undefined}
        className="widget-board relative"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        // 편집 중 들지 않고 뗐으면 누르기 — 그 위젯 테두리를 켜고, 이미 켜져 있으면 끈다
        onPointerUp={() => {
          const h = held.current
          if (editing && h && !h.lifted) setPicked((p) => (p === h.i ? null : h.i))
          drop()
        }}
        onPointerCancel={drop}
        // 안드로이드는 길게 누르면 이미지 · 링크 메뉴가 떠 끌기를 끊는다
        onContextMenu={(e) => held.current && e.preventDefault()}
        onClickCapture={(e) => {
          if (!swallow.current) return
          swallow.current = false
          e.preventDefault()
          e.stopPropagation()
        }}
        onKeyDown={onKeyDown}
      >
        {items.map((c, index) => {
          const def = byType.get(c.i)
          if (!def) return null
          const stack = look?.i === c.i ? look.size : sizeOf(c.i)
          return renderWidget(c, index, items, { stack, overlay: picked === c.i ? <StackFrame name={text(def.title, t)} sizes={def.stack ?? ['m']} current={stack} cell={cell} onPreview={(size, side) => reflow(c.i, side, () => setLook({ i: c.i, size }), size)} onResize={(next, side) => resize(c.i, next, side)} /> : undefined })
        })}
        {/* 옮기는 중 놓일 칸 — follow 가 자리 · 크기를 맞춘다 */}
        {preview && <div ref={slotRef} aria-hidden="true" className="stack-slot" />}
      </div>
    </div>
  )
}

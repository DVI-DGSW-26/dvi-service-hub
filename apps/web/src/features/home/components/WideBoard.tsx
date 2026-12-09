import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import GridLayout, { type Compactor, type Layout, type LayoutItem } from 'react-grid-layout'
import { calcGridItemPosition, setTransform } from 'react-grid-layout/core'
import type { WideLayout } from '../hooks/useWideLayout'
import { useI18n } from '@/shared/i18n'
import { grow, minProps, nudge, place, reach, span, type Cell, type Page } from '../lib/widgetLayout'
import { guides, type Side } from '../lib/guides'
import { COLS, EDGE, FLIP_HOLD, GAP, ROWS, SLIDE } from '../lib/constants'
import { useGuides } from '../hooks/useGuides'
import { useResumeDrag } from '../hooks/useResumeDrag'
import type { PickUp } from '../hooks/useLongPress'
import { readTranslate } from '../lib/readTranslate'
import { GALLERY, galleryDrag } from '../lib/widgetDef'

interface WideBoardProps {
  layout: WideLayout
  pageCount: number
  /** 판 폭(px) · 칸 한 개 폭 · 행 높이 — WidgetGrid 가 잰다 */
  width: number
  colW: number
  rowH: number
  editing: boolean
  /** 판 바깥 틀(WidgetGrid) — 끝에 닿았는지 재고, 초점 줄 위젯을 찾고, 옆 페이지에서 이어 끈다 */
  viewRef: RefObject<HTMLDivElement | null>
  /** 누른 자리 — 틀이 누를 때마다 적는다 */
  downAtRef: RefObject<{ x: number; y: number }>
  /** 마우스로 길게 눌러 편집을 켠 위젯 — 편집이 켜지면 그 자리에서 이어 끈다(useLongPress) */
  pickUpRef: RefObject<PickUp | null>
  /** 길게 눌러 집어 든 위젯을 옮기고 놓으면 편집을 끝낸다 */
  onDone: () => void
  /** 위젯을 끄는 중 — 그동안 틀의 휠 페이지 넘기기를 쉰다(usePageNav) */
  draggingRef: RefObject<boolean>
  /** 끄는 위젯이 판 왼쪽(-1) · 오른쪽(1) 끝에 닿았다 — 틀이 끝을 비춘다 */
  onEdge: (dir: number) => void
  /** 위젯 하나 — WidgetGrid 의 것을 그대로 쓴다. width 는 칸이 그려진 폭(px), onKeyDown 은 키보드로 옮기기 · 크기 */
  renderWidget: (c: Page[number], index: number, list: Page, opts: { width: number; onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void }) => ReactNode
}

// react-grid-layout 은 이것들을 같은 객체인지로 비교한다 — 렌더마다 새로 만들면 위젯이 모두 다시 그려진다
const MARGIN = [GAP, GAP] as const
const PADDING = [0, 0] as const
// 왼쪽 위 모서리는 빼기(−) 단추 자리라 뺀다
const HANDLES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw'] as const
/** 갤러리에서 끌어 오는 동안 판에 놓이는 자리표시 */
const DROP = '__drop__'

/** 갤러리 자리표시를 뺀 위젯들 */
const clean = (l: Layout): Page => l.filter((c) => c.i !== DROP)

const point = (e: Event) => ('touches' in e ? ((e as TouchEvent).changedTouches.item(0) ?? { clientX: 0, clientY: 0 }) : (e as MouseEvent))

/**
 * 넓은 화면(PC) 위젯 판 — 페이지마다 COLS × ROWS 칸에 위젯을 놓인 그대로 둔다(lib/widgetLayout.ts 의 기준 — 손댄 위젯과 그 자리 위젯만 움직인다). 끌기 · 크기 조절 손놀림은 react-grid-layout 이 한다.
 * 페이지들은 옆으로 이어 붙이고(WidgetGrid 의 트랙이 보고 있는 페이지만큼 옮긴다), 끄는 위젯을 판 왼쪽 · 오른쪽 끝에 놓으면 옆 페이지(오른쪽 끝 페이지면 새 페이지)의 빈칸으로.
 * 놓을 수 없는 자리(비킬 곳이 없는 꽉 찬 판 등)에 놓으면 마지막으로 놓을 수 있던 자리로, 그런 자리가 없었으면 원래 자리로 돌아간다.
 * 키보드는 위젯에 초점을 두고 화살표로 옮기고(이웃과 바꾸기 포함) Shift + 화살표로 크기, PageUp · PageDown 으로 페이지, Delete 로 뺀다(갤러리가 있을 때만).
 * 크기를 바꾸는 동안 잡은 변이 다른 위젯의 같은 쪽 변과 나란하면 기준선을 긋는다(피그마처럼).
 */
export function WideBoard({ layout, pageCount, width, colW, rowH, editing, viewRef, downAtRef, pickUpRef, onDone, draggingRef, onEdge, renderWidget }: WideBoardProps) {
  const { t, f } = useI18n()
  const edgeRef = useRef(0)
  /** 끝에 대고 기다리는 중인 페이지 넘기기 · 마지막 손 위치 · 넘긴 뒤 새 페이지에서 이어 끌 위젯 */
  const flip = useRef(0)
  const hand = useRef({ x: 0, y: 0, touch: false })
  const resume = useRef<string | null>(null)
  const { guideRef, drawGuides } = useGuides()
  /** 끌거나 크기를 바꾸는 위젯, 그때의 배치(base) · 마지막으로 놓을 수 있던 배치(last) · 크기 조절이면 잡은 변(sides) */
  const active = useRef<{ i: string; drag: boolean; base: LayoutItem[]; last: LayoutItem[]; sides: Side[]; aim?: Cell } | null>(null)
  // 크기를 바꾸는 동안 놓으면 될 칸 수(onResize) — 위젯을 그 크기 모양으로 그린다. 저장은 놓을 때(onResizeStop)
  const [live, setLive] = useState<{ i: string; w: number; h: number } | null>(null)
  // 우리 규칙(lib/widgetLayout.ts 의 place)을 react-grid-layout 의 compactor 로 — 끄는 동안 미리보기가 놓은 결과와 같다.
  // allowOverlap 이면 react-grid-layout 은 손 아래 칸에 위젯을 옮기기만 하고 겹친 위젯을 밀지 않는다. 비키는 것은 place 가 끌기 시작한 배치에서 매번 다시 정한다.
  // 놓을 수 없는 자리면 마지막으로 놓을 수 있던 배치를 돌려준다(놓일 자리가 거기 머문다). 끌지 않을 때는 손대지 않는다.
  // 한 번만 만든다(같은 객체여야 다시 계산하지 않는다)
  const [compactor] = useState<Compactor>(() => ({
    type: 'vertical',
    allowOverlap: true,
    compact: (l) => {
      const a = active.current
      const me = a && l.find((c) => c.i === a.i)
      if (!a || !me) return l
      a.last = place(a.base, { ...me }, a.drag, a.aim) ?? a.last
      // 기준선은 크기를 맞출 때만, 잡은 변만 — 옮길 때는 자리표시로 충분하다
      if (!a.drag) drawGuides(guides(a.last, a.i, a.sides))
      // react-grid-layout 이 돌려받은 배치를 고쳐 쓴다(moveElement) — 늘 새 객체로
      return a.last.map((c) => ({ ...c }))
    },
  }))
  // 받지 않은 끌기 · 크기 조절을 되돌린다 — react-grid-layout 은 바뀐 배치를 안에 들고 있어 다시 만들어야 한다.
  // 그 페이지 판 하나만(key) — 다 다시 만들면 모든 위젯이 새로 마운트돼 페이지가 넘어가는 동안 버벅인다
  const [revs, setRevs] = useState<Record<number, number>>({})
  const rebuild = (p: number) => setRevs((r) => ({ ...r, [p]: (r[p] ?? 0) + 1 }))
  // 끄는 중에 편집이 끝나면(Esc 등) react-grid-layout 은 멈춤 콜백(onDragStop · onResizeStop) 없이 손잡이를 떼어 낸다 —
  // 놓으면 될 크기(live) · 손에 붙인 위치와 크기(인라인)가 남는다. 저장하지 않고 걷어 그 페이지 판을 저장된 배치로 다시 만든다
  if (!editing && live) setLive(null)
  useEffect(() => {
    if (editing || !active.current) return
    active.current = null
    draggingRef.current = false
    clearTimeout(flip.current)
    edgeRef.current = 0
    onEdge(0)
    drawGuides([])
    setRevs((r) => ({ ...r, [layout.page]: (r[layout.page] ?? 0) + 1 }))
  }, [editing, draggingRef, onEdge, drawGuides, layout.page])

  const { pages, page } = layout
  // 넓은 화면은 보고 있는 페이지와 그 양옆만 위젯을 그린다 — 메모리 · 데이터 구독이 위젯 전체가 아니라 보이는 만큼만.
  // 페이지가 미끄러지는 동안은 그려 둔 것을 그대로 두고(떠나는 페이지가 비지 않게), 다 넘어간 뒤에 새 양옆을 그린다(미끄러지는 중에 위젯을 새로 그리면 버벅인다)
  const [near, setNear] = useState({ page, pages: [page] })
  if (near.page !== page) setNear({ page, pages: [...near.pages, page] })
  useEffect(() => {
    const id = window.setTimeout(() => setNear({ page, pages: [page - 1, page, page + 1] }), SLIDE)
    return () => clearTimeout(id)
  }, [page])

  // 틀(.widget-view)은 누른 위젯에서 찾는다 — renderWidget 에 넘기는 키보드 핸들러가 ref 를 읽으면 React Compiler 가 렌더 중 ref 읽기로 본다
  const focus = (view: Element | null, type?: string) => type && requestAnimationFrame(() => view?.querySelector<HTMLElement>(`[data-type="${type}"]`)?.focus())

  /** 끌기 · 크기 조절을 시작할 때 손 위치 · 위젯 자리와 크기(px) */
  /** ox · oy — 잡은 점이 위젯 왼쪽 위에서 떨어진 거리(px). 옆 페이지에서 이어 끌 때 같은 점을 다시 잡는다 */
  const grab = useRef({ x: 0, y: 0, left: 0, top: 0, width: 0, height: 0, ox: 0, oy: 0 })
  // eslint-disable-next-line max-params -- react-grid-layout 이 정한 콜백 모양(layout, oldItem, newItem, placeholder, e, node)
  const start = (drag: boolean) => (l: Layout, item: LayoutItem | null, _n?: unknown, _p?: unknown, e?: Event, node?: HTMLElement | null) => {
    const base = l.map((c) => ({ ...c }))
    // 크기 조절의 node 는 손잡이다 — 이름(react-resizable-handle-se 등)의 n · e · s · w 가 잡은 변
    const axis = drag ? '' : (/handle-(\w+)/.exec(node?.className ?? '')?.[1] ?? '')
    const sides = Array.from(axis).map((k) => ({ n: 't', e: 'r', s: 'b', w: 'l' })[k] as Side)
    active.current = item ? { i: item.i, drag, base, last: base, sides } : null
    const el = drag ? node : node?.closest<HTMLElement>('.react-grid-item')
    if (!e || !el) return
    const [left, top] = readTranslate(el)
    const { clientX: x, clientY: y } = drag ? { clientX: downAtRef.current.x, clientY: downAtRef.current.y } : point(e)
    const box = el.getBoundingClientRect()
    grab.current = { x, y, left, top, width: el.offsetWidth, height: el.offsetHeight, ox: x - box.left, oy: y - box.top }
  }
  // eslint-disable-next-line max-params -- react-grid-layout 이 정한 콜백 모양(layout, oldItem, newItem, placeholder, e, node)
  const onDrag = (_l: Layout, _o: unknown, _n: unknown, _p: unknown, e: Event, node: HTMLElement | null) => {
    draggingRef.current = true
    // 끄는 위젯을 손에 붙인다 — react-grid-layout 은 위젯의 칸 자리가 바뀔 때만 다시 그리는데, 놓을 수 없는 자리에서는 칸 자리가
    // 마지막으로 놓을 수 있던 자리에 머문다(그대로 두면 위젯이 멈춰 있다 한꺼번에 따라온다)
    const p = point(e)
    hand.current = { x: p.clientX, y: p.clientY, touch: 'touches' in e }
    const g = grab.current
    if (node) node.style.transform = `translate(${g.left + p.clientX - g.x}px, ${g.top + p.clientY - g.y}px)`
    // 손이 가리키는 칸 — 놓을 자리는 이것으로 고른다(compactor 가 이 뒤에 돈다)
    if (active.current) active.current.aim = { x: Math.floor((g.left + g.ox + p.clientX - g.x) / (colW + GAP)), y: Math.floor((g.top + g.oy + p.clientY - g.y) / (rowH + GAP)) }
    const v = viewRef.current?.getBoundingClientRect()
    if (!v) return
    const x = p.clientX
    const dir = x > v.right - EDGE ? 1 : x < v.left + EDGE && page > 0 ? -1 : 0
    // 끝에 FLIP_HOLD 동안 대고 있으면 놓지 않아도 옆 페이지로 넘긴다(반자동) — 혼자 있는 위젯을 마지막 페이지 뒤로 보내는 것은 같은 판이라 빼고
    const i = active.current?.i
    if (dir !== edgeRef.current) {
      clearTimeout(flip.current)
      const alone = page + dir >= pageCount && layout.items.length === 1
      if (dir && i && !alone) flip.current = window.setTimeout(() => carry(i, dir), FLIP_HOLD)
    }
    edgeRef.current = dir
    onEdge(dir)
  }
  /** 끄는 위젯의 왼쪽 위 모서리가 지금 놓일 칸 — 옆 페이지 판도 같은 자리 · 크기라 그대로 쓴다 */
  const cellAt = (x: number, y: number) => {
    const g = grab.current
    return { x: Math.round((g.left + x - g.x) / (colW + GAP)), y: Math.round((g.top + y - g.y) / (rowH + GAP)) }
  }
  /**
   * 끄는 중에 옆 페이지로 — 마우스는 손을 뗀 것처럼 옛 판의 끌기를 끝내(react-grid-layout 이 스스로 정리) 끝에 놓을 때처럼 옆 페이지
   * 손 아래 칸에 옮기고, 새 판이 들어오면 거기서 다시 눌러 이어 끈다. 터치는 떼기를 만들 수 없어 옮긴 뒤 옛 판만 다시 만든다(거기 놓인다)
   */
  const carry = (i: string, dir: number) => {
    const { x, y, touch } = hand.current
    if (!touch) {
      resume.current = i
      return void document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x, clientY: y, button: 0 }))
    }
    const ok = layout.toPage(i, page + dir, cellAt(x, y))
    edgeRef.current = 0
    onEdge(0)
    if (!ok) return
    draggingRef.current = false
    active.current = null
    rebuild(page)
  }
  useResumeDrag({ resume, hand, grab, downAt: downAtRef, viewRef })
  /** 길게 눌러 집어 든 위젯의 누른 자리 — 옮기고 놓으면 편집을 끝낸다(좁은 화면 StackBoard 와 같다) */
  const held = useRef<{ x: number; y: number } | null>(null)
  // 마우스로 길게 눌러 편집을 켰으면 손을 떼기 전에 그 위젯을 그 자리에서 다시 눌러 바로 끌게 한다(useResumeDrag 와 같은 방법).
  // 편집이 켜진 렌더 뒤라 react-grid-layout 의 끌기가 켜져 있다
  useEffect(() => {
    const p = pickUpRef.current
    if (!editing || !p) return
    pickUpRef.current = null
    const el = viewRef.current?.querySelector<HTMLElement>(`.widget-page:not(.invisible) [data-type="${p.i}"]`)
    if (!el) return
    held.current = { x: p.x, y: p.y }
    downAtRef.current = { x: p.x, y: p.y }
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: p.x, clientY: p.y, button: 0, buttons: 1 }))
  }, [editing, pickUpRef, viewRef, downAtRef])
  /**
   * 손에 붙였던 위젯을 놓인 칸 자리 · 크기로 — react-grid-layout 은 칸 자리 · 크기가 그대로면 다시 그리지 않아,
   * 놓을 수 없던 자리에서 놓으면 손에 붙인 transform · 크기가 남아 이웃을 덮는다(편집을 마쳐야 돌아왔다)
   */
  const settle = (el: Element | null | undefined, l: Layout, i: string) => {
    const c = l.find((x) => x.i === i)
    const at = { margin: MARGIN, containerPadding: PADDING, containerWidth: width, cols: COLS, rowHeight: rowH, maxRows: ROWS }
    if (el instanceof HTMLElement && c) Object.assign(el.style, setTransform(calcGridItemPosition(at, c.x, c.y, c.w, c.h)))
  }
  // eslint-disable-next-line max-params -- react-grid-layout 이 정한 콜백 모양(layout, oldItem, newItem, placeholder, e, node)
  const onDragStop = (l: Layout, _o: unknown, item: { i: string } | null, _p: unknown, e: Event, node: HTMLElement | null) => {
    draggingRef.current = false
    drawGuides([])
    const dir = edgeRef.current
    clearTimeout(flip.current)
    edgeRef.current = 0
    onEdge(0)
    active.current = null
    // 옆 페이지로 넘겨 이어 끄는 동안은 집어 든 그대로
    const h = held.current
    if (!dir) held.current = null
    if (!item) return
    // 옆 페이지의 손 아래 칸으로(안 되면 첫 빈칸) — 들어갈 자리가 없으면 되돌린다
    if (dir) {
      if (layout.toPage(item.i, page + dir, cellAt(point(e).clientX, point(e).clientY))) return
      resume.current = null
      held.current = null
      rebuild(page); return;
    }
    if (!layout.commitPage(clean(l), item.i)) { rebuild(page); return; }
    settle(node, l, item.i)
    // 그 자리에서 놓기만 했으면 편집 그대로 — 크기를 바꾸거나 다시 옮길 수 있게
    if (h && Math.hypot(point(e).clientX - h.x, point(e).clientY - h.y) > 8) onDone()
  }
  // 크기도 손에 붙인다 — 끌기와 같은 까닭(react-grid-layout 은 칸 수가 바뀔 때만 다시 그리고, 이웃이 비킬 곳이 없으면 칸 수가 머문다).
  // 다만 이웃은 덮지 않는다 — 받아들여질 배치에서 이웃 · 판 끝에 닿으면 거기서 살짝만 버티고 멈춘다. 놓으면 자리표시 크기로 내려앉는다
  // eslint-disable-next-line max-params -- react-grid-layout 이 정한 콜백 모양(layout, oldItem, newItem, placeholder, e, node)
  const onResize = (_l: Layout, _o: unknown, item: LayoutItem | null, ph: LayoutItem | null, e: Event, node: HTMLElement | null) => {
    const el = node?.closest<HTMLElement>('.react-grid-item')
    const a = active.current
    if (!node || !el || !item || !a) return
    const next = place(a.base, { ...item }, false) ?? a.last
    // 자리표시는 react-grid-layout 이 손이 바란 자리 · 크기로 그린다 — 받아들여질 것(place, 안 되면 마지막으로 되던 것)으로 바꿔 둔다
    const ok = next.find((c) => c.i === item.i)
    if (ph && ok) Object.assign(ph, { x: ok.x, y: ok.y, w: ok.w, h: ok.h })
    // 위젯 모양도 놓으면 될 칸 수로 — 본체는 아래에서 손에 붙이고, 그 안은 그 크기 단계의 배치 · 줄 수로 그린다
    if (ok) setLive((v) => (v?.i === ok.i && v.w === ok.w && v.h === ok.h ? v : { i: ok.i, w: ok.w, h: ok.h }))
    const p = point(e)
    const g = grab.current
    const dx = p.clientX - g.x
    const dy = p.clientY - g.y
    // 띠를 그리는 위젯은 띠 폭 이상일 때만 띠 높이까지, 작게 높이보다 낮을 때는 띠 폭까지만 줄어든다(minProps)
    const m = layout.minCells(item.i)
    const min = { w: m.band && item.h < m.h ? m.band.w : m.w, h: m.band && item.w >= m.band.w ? m.band.h : m.h }
    const cw = colW + GAP
    const rh = rowH + GAP
    const axis = /handle-(\w+)/.exec(node.className)?.[1] ?? ''
    // 손이 들어선 다음 칸까지 — 그 칸이 받아들여지면(이웃이 비킬 수 있으면) 변은 반 칸을 기다리지 않고 손을 따라간다.
    // react-grid-layout 의 칸 수는 반 칸을 넘어야 바뀌어, 그 전까지 변이 칸 경계에 멈췄다 한 번에 뛰었다. 이웃은 그대로 반 칸에서 비킨다
    const ahead = { ...item }
    const [x0, x1] = [Math.max(0, Math.floor((g.left + dx) / cw)), Math.min(COLS, Math.ceil((g.left + g.width + dx + GAP) / cw))]
    const [y0, y1] = [Math.max(0, Math.floor((g.top + dy) / rh)), Math.min(ROWS, Math.ceil((g.top + g.height + dy + GAP) / rh))]
    if (axis.includes('e') && x1 > item.x + item.w) ahead.w = x1 - item.x
    if (axis.includes('w') && x0 < item.x) [ahead.x, ahead.w] = [x0, item.x + item.w - x0]
    if (axis.includes('s') && y1 > item.y + item.h) ahead.h = y1 - item.y
    if (axis.includes('n') && y0 < item.y) [ahead.y, ahead.h] = [y0, item.y + item.h - y0]
    const grows = ahead.w !== item.w || ahead.h !== item.h
    const room = reach((grows ? place(a.base, ahead, false) : null) ?? next, item.i)
    // 이웃은 반 칸을 넘어야 비킨다(react-grid-layout 의 칸 수) — 그 전에는 지금 그려진 이웃 변까지만. 틈의 절반에서 고무줄을 시작해 이웃 변에 닿으면 멈춘다
    const now = reach(next, item.i)
    // 닿은 끝 너머로는 고무줄처럼 조금만(틈의 절반까지)
    const rubber = (over: number) => Math.min(GAP / 2, over / 4)
    const upTo = (want: number, edge: number) => (want <= edge ? want : edge + rubber(want - edge))
    const downTo = (want: number, edge: number) => (want >= edge ? want : edge - rubber(edge - want))
    let [l, t, r, b] = [g.left, g.top, g.left + g.width, g.top + g.height]
    // 손잡이 쪽 — n · e · s · w 와 모서리(axis)
    if (axis.includes('e')) r = Math.max(l + span(min.w, colW), upTo(r + dx, Math.min(room.x1 * cw - GAP, now.x1 * cw - GAP / 2)))
    if (axis.includes('w')) l = Math.min(r - span(min.w, colW), downTo(l + dx, Math.max(room.x0 * cw, now.x0 * cw - GAP / 2)))
    if (axis.includes('s')) b = Math.max(t + span(min.h, rowH), upTo(b + dy, Math.min(room.y1 * rh - GAP, now.y1 * rh - GAP / 2)))
    if (axis.includes('n')) t = Math.min(b - span(min.h, rowH), downTo(t + dy, Math.max(room.y0 * rh, now.y0 * rh - GAP / 2)))
    const style = { transform: `translate(${l}px, ${t}px)`, width: `${r - l}px`, height: `${b - t}px` }
    // react-grid-layout 이 이 뒤에 다시 그리면(칸 수가 바뀔 때) 손이 바란 크기로 덮으므로 그린 뒤에 한 번 더 — 그새 놓았으면 그만
    const apply = () => active.current === a && Object.assign(el.style, style)
    apply()
    requestAnimationFrame(apply)
  }
  // eslint-disable-next-line max-params -- react-grid-layout 이 정한 콜백 모양(layout, oldItem, newItem, placeholder, e, node)
  const onResizeStop = (l: Layout, _o: unknown, item: { i: string } | null, _p: unknown, _e: Event, node: HTMLElement | null) => {
    active.current = null
    setLive(null)
    drawGuides([])
    if (!item || !layout.commitPage(clean(l), item.i)) { rebuild(page); return; }
    settle(node?.closest('.react-grid-item'), l, item.i)
  }
  // 갤러리에서 끌어 온 위젯 — 놓은 자리에(덮인 위젯은 비킨다), 놓을 수 없으면 첫 빈칸 · 새 페이지로
  const onDrop = (l: Layout, item: { x: number; y: number; w: number; h: number } | undefined) => {
    const type = galleryDrag.type
    if (!item || !type) return
    const next = place(clean(l), { i: type, x: item.x, y: item.y, w: item.w, h: item.h })
    if (!(next && layout.commitPage(next, type))) layout.add(type)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, type: string, next?: string) => {
    if (e.target !== e.currentTarget) return
    const view = e.currentTarget.closest('.widget-view')
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    const jump = { PageUp: -1, PageDown: 1 }[e.key]
    if (d) {
      e.preventDefault()
      const items = layout.items
      // 크기를 키우면 이웃이 줄어들 수 있다 — 이웃의 최소 크기를 붙여 넘긴다
      const sized = items.map((c) => ({ ...c, ...minProps(layout.minCells(c.i)) }))
      const moved = e.shiftKey ? grow(sized, type, d[0], d[1], layout.minCells(type)) : nudge(items, type, d[0], d[1])
      if (moved) layout.commitPage(moved, type)
      focus(view, type)
    } else if (jump) {
      e.preventDefault()
      if (page + jump >= 0) layout.toPage(type, page + jump)
      focus(view, type)
    } else if (GALLERY && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault()
      layout.remove(type)
      focus(view, next)
    }
  }

  /** 넓은 화면의 한 페이지 — 칸 판 */
  const board = (items: Page, p: number) => {
    const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x)
    const label = pageCount > 1 ? f(t.widgets.page, { page: p + 1, total: pageCount }) : editing ? t.widgets.editHint : undefined
    if (!near.pages.includes(p)) return <div key={p} className="widget-page invisible" />
    const minOf = (i: string) => layout.minCells(i)
    return (
      <div
        key={p}
        role="list"
        aria-label={label}
        // 넓은 화면에서 다른 페이지는 초점 · 화면낭독에서 뺀다. 숨기는 것은 페이지가 미끄러져 나간 뒤 — 들어오는 쪽은 바로 보인다
        className={`widget-page relative ${p !== page ? 'invisible transition-[visibility]' : ''}`}
        style={p !== page ? { transitionDelay: `${SLIDE}ms` } : undefined}
      >
      <GridLayout
        key={revs[p] ?? 0}
        className="widget-board"
        style={{ height: span(ROWS, rowH) }}
        autoSize={false}
        width={width}
        layout={items.map((c) => ({ ...c, ...minProps(minOf(c.i)) }))}
        gridConfig={{ cols: COLS, rowHeight: rowH, margin: MARGIN, containerPadding: PADDING, maxRows: ROWS }}
        dragConfig={{ enabled: editing, cancel: 'button, .no-drag' }}
        resizeConfig={{ enabled: editing, handles: HANDLES }}
        dropConfig={{
          enabled: GALLERY && editing && p === page,
          defaultItem: { w: 8, h: 4 },
          onDragOver: () => (galleryDrag.type ? layout.startCells(galleryDrag.type) : false),
        }}
        droppingItem={{ i: DROP, x: 0, y: 0, w: 8, h: 4 }}
        compactor={compactor}
        onDragStart={start(true)}
        onDrag={onDrag}
        onDragStop={onDragStop}
        onResizeStart={start(false)}
        onResize={onResize}
        onResizeStop={onResizeStop}
        onDrop={onDrop}
      >
        {order.map((c, i) => {
          const at = live?.i === c.i ? { ...c, w: live.w, h: live.h } : c
          return renderWidget(at, i, order, { width: span(at.w, colW), onKeyDown: editing ? (e) => onKeyDown(e, c.i, order[i + 1]?.i ?? order[i - 1]?.i) : undefined })
        })}
      </GridLayout>
      {/* 기준선 — 칸 한 개 + 틈(px)을 변수로 주고 선마다 칸 좌표(--at · --from · --to)를 붙인다 */}
      {p === page && (
        <div ref={guideRef} aria-hidden="true" className="widget-guides" style={{ '--cw': `${colW + GAP}px`, '--rh': `${rowH + GAP}px` } as CSSProperties} />
      )}
      </div>
    )
  }

  return <>{Array.from({ length: pageCount }, (_, p) => board(pages[p] ?? [], p))}</>
}

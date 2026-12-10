// 좁은 화면 위젯 배치 — 4칸 격자에 한 줄로 쌓는 순서와 위젯별 크기. 넓은 화면 칸 배치(widgetLayout.ts)와 따로 저장한다.
// React 없이 값만 다룬다(node --test 가 직접 읽는다 — 상대 경로 + 확장자).

import type { StackSize } from '../../../shared/widget/index.ts'
import { reading, type Item, type Page } from './widgetLayout.ts'

/**
 * 좁은 화면에서 한 줄로 쌓는 순서 — 따로 저장한 순서(order)대로, 거기 없는 위젯은 뒤에 페이지 · 읽는 순서대로.
 * 좁은 화면에서 순서를 바꿔도 넓은 화면의 칸 배치는 그대로다
 */
export function stack(pages: Page[], order: string[]): Item[] {
  const at = (i: string) => (order.includes(i) ? order.indexOf(i) : order.length)
  return pages.flatMap((p) => [...p].sort(reading)).sort((a, b) => at(a.i) - at(b.i))
}

/**
 * 좁은 화면 크기 — 갤럭시 홈 화면처럼 4칸 격자의 칸 수로 정한다(칸은 정사각, styles/widgets/stack.css 의 .stack-wrap).
 * 작게 2×2 · 넓게 4×2 · 보통 4×3 · 크게 4×4(처음 넷은 저장 이름이 글자 하나), 그리고 1×1 · 1×2 · 4×1 · 3×2 · 2×3.
 * 위젯마다 그릴 수 있는 것(registry 의 stack) 사이에서만 고른다
 */
export const STACK_SIZES: StackSize[] = ['1x1', '1x2', '4x1', 's', '3x2', 'w', '2x3', 'm', 'l']
/** 크기별 [가로, 세로] 칸 수 */
export const STACK_CELLS: Record<StackSize, [number, number]> = {
  '1x1': [1, 1],
  '1x2': [1, 2],
  '4x1': [4, 1],
  s: [2, 2],
  '3x2': [3, 2],
  w: [4, 2],
  '2x3': [2, 3],
  m: [4, 3],
  l: [4, 4],
}
/** 위젯이 그릴 모양 — 3×2 는 넓게(4×2), 2×3 은 작게(2×2) 모양을 칸에 맞춰 늘려 쓴다. 나머지는 그 크기 그대로 */
export const lookOf = (s: StackSize | undefined) => (s === '3x2' ? 'w' : s === '2x3' ? 's' : s)

/** 좁은 화면 배치 — 쌓는 순서와 위젯별 크기. 넓은 화면 칸 배치와 따로 저장한다 */
export interface Stack {
  order: string[]
  sizes: Record<string, StackSize>
}

/** 저장해 둔 좁은 화면 배치. 틀린 것은 버린다 — 순서가 틀리면 빈 순서(넓은 화면의 읽는 순서), 크기가 틀리면 그 위젯만 기본 크기 */
export function parseStack(saved: unknown): Stack {
  const v = saved as Partial<Stack> | null
  const order = Array.isArray(v?.order) && v.order.every((i) => typeof i === 'string') ? v.order : []
  const sizes = v?.sizes && typeof v.sizes === 'object' ? Object.fromEntries(Object.entries(v.sizes).filter(([, s]) => STACK_SIZES.includes(s))) : {}
  return { order, sizes }
}

/** 고른 크기를 그 위젯이 그릴 수 있으면 그대로, 아니면 보통(없으면 그릴 수 있는 첫 크기) */
export const stackSizeOf = (supported: StackSize[], saved: StackSize | undefined): StackSize =>
  saved && supported.includes(saved) ? saved : supported.includes('m') ? 'm' : supported[0]

/**
 * 가로 w · 세로 h 칸에 가장 가까운, 그릴 수 있는 크기 — 끄는 쪽(across 면 가로) 칸 수를 먼저 맞추고, 같으면 다른 쪽이 가까운 것.
 * 없는 조합(3×4 등)은 그 쪽 칸 수가 가까운 것으로
 */
const nearest = (supported: StackSize[], w: number, h: number, across: boolean) => {
  const gap = (s: StackSize) => {
    const [dw, dh] = [Math.abs(STACK_CELLS[s][0] - w), Math.abs(STACK_CELLS[s][1] - h)]
    return across ? dw * 10 + dh : dh * 10 + dw
  }
  return supported.reduce((a, b) => (gap(b) < gap(a) ? b : a))
}

/**
 * 크기 손잡이로 고른 크기 — from 에서 끈 변(l · r 은 가로, t · b 는 세로) 쪽 칸 수를 n 만큼 늘리거나(음수면 줄여) 1~4 칸 안에서 그릴 수 있는 가장 가까운 것.
 * 끄는 동안에도 위젯은 이 크기의 칸 크기로만 그린다 — 칸 사이 크기로 그리면 칸 수에 맞춘 내용(업무시스템 카드 열 장 등)이 눌려 겹친다
 */
export function stepSize(supported: StackSize[], from: StackSize, side: 'l' | 'r' | 't' | 'b', n: number): StackSize {
  const [w, h] = STACK_CELLS[from]
  const across = side === 'l' || side === 'r'
  const clamp = (v: number) => Math.min(4, Math.max(1, v))
  return nearest(supported, across ? clamp(w + n) : w, across ? h : clamp(h + n), across)
}

/** 화면에서의 위 · 아래 끝(px) — DOMRect 를 그대로 넘겨도 된다 */
export interface Edges {
  top: number
  bottom: number
}

/**
 * 크기를 바꾼 위젯을 따라 화면을 얼마나 스크롤할지(px, 양수면 아래로) — was 는 바꾸기 직전, now 는 바꾼 뒤 위젯의 화면 자리, view 는 테두리 · 손잡이가 머물 곳(상단 바 아래 ~ 화면 아래 끝).
 * 위 손잡이(fromTop)면 아래 끝이 제자리에 있게 한다 — 위젯은 위에서부터 쌓여 늘면 아래로 자라 손과 반대로 움직였다.
 * 다른 손잡이는 위 끝을 제자리에 — 폭 · 높이가 바뀌어 위젯이 앞 줄로 올라가거나 다음 줄로 넘어가면(1×2 → 4×4 등) 위 끝이 두 줄씩 튀었다.
 * 다만 테두리 · 손잡이는 view 안에 붙든다(One UI 처럼 판 안에서만) — 위 끝이 view 에 닿으면 그 뒤로는 아래로 자라고, 아래 끝이 넘치면 화면이 따라 올라간다.
 * 이미 view 밖에 있던 가장자리는 더 밀지만 않고 당겨 오지는 않는다(끄는 중 위젯이 튀지 않게)
 */
export function keepInView(was: Edges, now: Edges, view: Edges, fromTop: boolean): number {
  const top = Math.min(view.top, was.top)
  const bottom = Math.max(view.bottom, was.bottom)
  const keep = fromTop ? now.bottom - was.bottom : now.top - was.top
  return Math.min(Math.max(keep, now.bottom - bottom), now.top - top)
}

/** 크기를 바꾸는 동안 판 위 · 아래에 더한 빈 자리(px) */
export interface Pad {
  top: number
  bottom: number
}

/**
 * keepInView 의 스크롤(by)을 화면이 다 받지 못할 때 — 화면 맨 위(scrollY 0)라 더 못 올리거나 맨 아래(max)라 더 못 내리면 모자란 만큼 판 위 · 아래에 빈 자리를 둔다.
 * 맨 위에서 위 손잡이로 줄이면 스크롤을 못 올려 아래 끝이 손 쪽으로 따라 올라왔다(손은 내리는데 위젯은 아래에서 줄어 거꾸로 보였다).
 * 위 빈 자리를 걷는 것은 아래로 스크롤하는 것과 같아 그것부터 걷는다. 돌려주는 by 는 빈 자리를 바꾼 뒤 실제로 스크롤할 만큼
 */
export function makeRoom(by: number, scrollY: number, maxScroll: number, pad: Pad): Pad & { by: number } {
  let { top, bottom } = pad
  const take = by > 0 ? Math.min(top, by) : 0
  top -= take
  by -= take
  const short = Math.min(0, by + scrollY)
  top -= short
  by -= short
  if (by > maxScroll - scrollY) bottom += by - (maxScroll - scrollY)
  return { top, bottom, by }
}

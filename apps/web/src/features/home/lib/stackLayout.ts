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
 * 크기 손잡이로 고른 크기 — from 에서 끈 변(r 은 가로, t · b 는 세로) 쪽 칸 수를 n 만큼 늘리거나(음수면 줄여) 1~4 칸 안에서 그릴 수 있는 가장 가까운 것.
 * 끄는 동안에도 위젯은 이 크기의 칸 크기로만 그린다 — 칸 사이 크기로 그리면 칸 수에 맞춘 내용(업무시스템 카드 열 장 등)이 눌려 겹친다
 */
export function stepSize(supported: StackSize[], from: StackSize, side: 'r' | 't' | 'b', n: number): StackSize {
  const [w, h] = STACK_CELLS[from]
  const across = side === 'r'
  const clamp = (v: number) => Math.min(4, Math.max(1, v))
  return nearest(supported, across ? clamp(w + n) : w, across ? h : clamp(h + n), across)
}

/** 화면에서의 위 · 아래 끝(px) — DOMRect 를 그대로 넘겨도 된다 */
export interface Edges {
  top: number
  bottom: number
}

/**
 * 크기를 바꾼 위젯의 반대쪽 끝을 제자리에 두려면 화면을 얼마나 스크롤할지(px, 양수면 아래로) — was 는 바꾸기 직전, now 는 바꾼 뒤 위젯의 화면 자리.
 * 손잡이는 늘 자기 쪽 끝만 움직인다(사용자 결정, 2026-12-10): 위 손잡이(fromTop)면 아래 끝을, 다른 손잡이는 위 끝을 붙든다.
 * 위젯은 위에서부터 쌓여 그냥 두면 늘 아래로 자랐고, 폭이 바뀌어 다음 줄로 넘어가면(1×2 → 4×4 등) 위 끝이 두 줄씩 튀었다
 */
export const keepEdge = (was: Edges, now: Edges, fromTop: boolean) => (fromTop ? now.bottom - was.bottom : now.top - was.top)

/**
 * 크기를 바꿔 손잡이가 붙들 끝이 움직였는지 — 움직였으면 그 크기로 가지 않는다(손잡이 쪽에서 고무줄 저항).
 * 오른쪽 손잡이는 왼쪽 끝과 줄을, 위 · 아래 손잡이는 좌우 끝을 붙든다(위아래 끝은 keepEdge 가 스크롤로 붙든다).
 * 판은 순서대로 흘려 놓아(grid auto-flow) 폭이 바뀐 위젯은 앞 위젯 뒤 첫 빈칸으로 간다 — 오른쪽 열 위젯을 넓히면 다음 줄 왼쪽으로 뛰었다
 */
export function shifted(was: Edges & { left: number; right: number }, now: Edges & { left: number; right: number }, side: 'r' | 't' | 'b'): boolean {
  const moved = (k: 'left' | 'right' | 'top') => Math.abs(now[k] - was[k]) > 0.5
  return side === 'r' ? moved('left') || moved('top') : moved('left') || moved('right')
}

/** 막힌 손잡이를 더 끈 거리 d(px)만큼 테두리가 따라오는 거리 — 처음엔 반쯤 따라오다 max 에 다가가며 멈춘다(고무줄) */
export const stretch = (d: number, max = 32) => (d <= 0 ? 0 : (max * d) / (d + max))

/** 크기를 바꿔도 되는지 잴 때 넘기는 값 — 위젯 자리는 문서 자리(px), 화면 안 view 는 화면 자리 */
export interface Change {
  /** 바꾸기 직전 · 바꾼 뒤 위젯의 문서 자리 */
  was: Edges
  now: Edges
  side: 'r' | 't' | 'b'
  /** 바꾸기 직전 · 바꾼 뒤 끝까지 스크롤한 값(문서 높이 − 화면 높이, 0 아래는 0) */
  max: number
  maxAfter: number
  /** 손잡이가 손에 닿는 화면 안(lib/reach.ts 의 reach) */
  view: Edges
  /** 끄는 중이면 지금 스크롤 — 그 자리에서만 본다. 없으면 어느 스크롤에서든(손잡이를 둘지 · 키보드) */
  at?: number
  /** 손잡이를 둘지 · 키보드: 지금 스크롤 — 여기서 붙들 끝을 스크롤로 받을 수 없는 방향은 바꾸지 않는다. 같은 자리에서 터치는 고무줄인데 키보드만 다른 끝을 움직이지 않게 */
  hold?: number
}

/**
 * 크기를 바꿔도 되는 바꾸기 직전 스크롤의 범위 [lo, hi] — 없으면 null(그 크기로 가지 않고 고무줄 저항, 손잡이는 숨김).
 * - 붙들 끝(keepEdge)을 스크롤만으로 제자리에 둔다: 바꾼 뒤 스크롤이 0 ~ 끝 안이다. 빈 자리 · 문서 높이를 붙들지 않아 놓은 뒤에도 그대로다.
 *   전에는 붙들어 두었다가 놓는 순간 걷어, 짧은 홈 · 화면 맨 위 · 문서 끝에서 잡지 않은 끝이 한 칸 미끄러졌다(위를 당겼는데 아래가 변했다)
 * - 키우면 끄는 끝이 손 닿는 화면 안에 남는다(전에는 상단 바 밑으로 들어가 손잡이 · 빼기 버튼을 못 눌렀다).
 * - 어느 스크롤에서든 볼 때는 손잡이가 바꾸기 전에도 손 닿는 화면 안이고, 바꾼 뒤 끄는 끝이 어느 쪽으로도 화면 밖으로 나가지 않는다 — 누를 수 없는 자리에서만 되는 손잡이는 숨는다
 */
export function scrollRange({ was, now, side, max, maxAfter, view, at, hold }: Change): [number, number] | null {
  const by = keepEdge(was, now, side === 't')
  const height = now.bottom - now.top
  const grow = height > was.bottom - was.top
  // 끄는 끝(오른쪽 손잡이는 변 가운데)의 문서 자리 — 바꾸기 전 · 바꾼 뒤. 화면 자리 = 문서 자리 − 스크롤(붙들 끝을 스크롤로 받아 바꾼 뒤도 같은 식)
  const [before, after] = side === 't' ? [was.top, was.bottom - height] : side === 'b' ? [was.bottom, was.top + height] : [(was.top + was.bottom) / 2, was.top + height / 2]
  let lo = Math.max(0, -by)
  let hi = Math.min(max, maxAfter - by)
  if (hold !== undefined && (hold < lo - 0.5 || hold > hi + 0.5)) return null
  if (at === undefined) [lo, hi] = [Math.max(lo, before - view.bottom), Math.min(hi, before - view.top)]
  else [lo, hi] = [Math.max(lo, at), Math.min(hi, at)]
  if (at === undefined || (grow && side === 't')) hi = Math.min(hi, after - view.top)
  if (at === undefined || (grow && side !== 't')) lo = Math.max(lo, after - view.bottom)
  return lo <= hi + 0.5 ? [lo, Math.max(lo, hi)] : null
}

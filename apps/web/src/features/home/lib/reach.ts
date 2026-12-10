// 크기 손잡이를 끄는 끝이 머물 화면 안 — DOM(안전 영역 CSS 값)을 재서 StackBoard 가 쓴다. 들어가는 크기(fit)도 여기서 잰다
import type { StackSize } from '../../../shared/widget/index.ts'
import { STACK_CELLS, scrollRange, shifted, type Edges } from './stackLayout.ts'

/** 크기를 바꾸는 위젯 가장자리와 화면 위 · 아래 끝(상태 표시줄 · 내비 바 안쪽) 사이에 남길 거리(px) — 테두리(6) + 변 밖으로 나온 손잡이 누르는 칸(22) */
const HANDLE_ROOM = 28
/**
 * 손잡이가 손에 닿는 화면 안(px) — 끄는 끝은 이 밖으로 가지 않는다. 위는 상단 바(늘 떠 있는 header) 아래부터:
 * 끄는 동안은 위젯이 상단 바 위로 올라오지만 놓으면 그 밑으로 들어가(stack.css 의 data-resizing) 위 손잡이 · 빼기 버튼을 누를 수 없었다
 */
export const reach = () => {
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.cssText = 'position:fixed;visibility:hidden;top:var(--safe-top);bottom:var(--safe-bottom)'
  const r = probe.getBoundingClientRect()
  probe.remove()
  const bar = [...document.querySelectorAll('header')].find((h) => ['sticky', 'fixed'].includes(getComputedStyle(h).position))
  return { top: Math.max(r.top, bar?.getBoundingClientRect().bottom ?? 0) + HANDLE_ROOM, bottom: r.bottom - HANDLE_ROOM }
}

/**
 * 손잡이 side 로 바꿀 크기 후보(sizes) 가운데 처음으로 들어가는 것과 그 크기로 바꿔도 되는 바꾸기 직전 스크롤 범위 — 없으면 undefined.
 * 끄기(at: 지금 스크롤) · 키보드 · 손잡이를 둘지(at 없음: 어느 스크롤에서든)가 함께 쓴다.
 * 들어간다 = 붙들 끝이 그대로이고(shifted), 그 끝을 스크롤만으로 제자리에 둘 수 있고, 끄는 끝이 손 닿는 화면 안이다(stackLayout.ts 의 scrollRange). 지금 크기는 늘 들어간다.
 * 칸 수를 잠깐 바꿔 재고 그리기 전에 되돌린다 — 판은 순서대로 흘려 놓아(grid auto-flow) 이웃도 그 크기일 때 자리로 간다.
 * 칸 자리는 offset 으로 잰다 — 놓은 뒤 미끄러지는 중(translate)이어도 칸 자리는 그대로다
 */
export function fit(node: HTMLElement, side: 'r' | 't' | 'b', sizes: StackSize[], { at, hold, view = reach() }: { at?: number; hold?: number; view?: Edges } = {}) {
  const doc = document.documentElement
  const end = () => Math.max(0, doc.scrollHeight - doc.clientHeight)
  // 문서 자리 = 판 안 자리 + 판의 문서 자리
  const base = (node.offsetParent?.getBoundingClientRect().top ?? 0) + scrollY
  const box = () => ({ left: node.offsetLeft, right: node.offsetLeft + node.offsetWidth, top: base + node.offsetTop, bottom: base + node.offsetTop + node.offsetHeight })
  const { gridColumn, gridRow } = node.style
  const [was, max] = [box(), end()]
  let found: { size: StackSize; range: [number, number] } | undefined
  for (const size of sizes) {
    Object.assign(node.style, { gridColumn: `span ${STACK_CELLS[size][0]}`, gridRow: `span ${STACK_CELLS[size][1]}` })
    const now = box()
    const range = shifted(was, now, side) ? null : scrollRange({ was, now, side, max, maxAfter: end(), view, at, hold })
    if (range) {
      found = { size, range }
      break
    }
  }
  Object.assign(node.style, { gridColumn, gridRow })
  return found
}

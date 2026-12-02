// 편집 중 위젯 변의 기준선(guides) — 이웃과 나란한 변. 배치 규칙은 widgetLayout.ts
// React 없이 값만 다룬다(Node 테스트가 읽어 상대 경로 · 확장자까지 적는다)

import { COLS, ROWS } from './constants.ts'
import type { Item, Page } from './widgetLayout.ts'

/** 기준선 — vertical 이면 세로선(x = at), 아니면 가로선(y = at). end 는 위젯의 끝 변(오른쪽 · 아래)인지. from ~ to 는 선이 걸치는 칸 */
export interface Guide {
  vertical: boolean
  at: number
  end: boolean
  from: number
  to: number
}

/** 위젯의 변 — 왼쪽 · 오른쪽 · 위 · 아래 */
export type Side = 'l' | 'r' | 't' | 'b'

/**
 * 위젯 i 의 sides 변 중 다른 위젯의 같은 쪽 변과 나란한 것마다 기준선(피그마처럼) — 왼쪽끼리 · 오른쪽끼리 · 위끼리 · 아래끼리.
 * sides 는 사람이 지금 맞추는 변만(크기 조절이면 잡은 변, 끌기면 움직인 쪽) — 네 변을 다 그으면 선이 너무 많다.
 * 판 끝에 붙은 변은 늘 나란하니 뺀다. 높이가 같은 이웃에 아래 변을 맞추면 아래 한 줄이 그어진다
 */
export function guides(page: Page, i: string, sides: Side[]): Guide[] {
  const c = page.find((x) => x.i === i)
  if (!c) return []
  const out: Guide[] = []
  for (const vertical of [true, false]) {
    const max = vertical ? COLS : ROWS
    const edges = (o: Item): [number, boolean][] => (vertical ? [[o.x, false], [o.x + o.w, true]] : [[o.y, false], [o.y + o.h, true]])
    for (const [at, end] of edges(c)) {
      if (at === 0 || at === max || !sides.includes(vertical ? (end ? 'r' : 'l') : end ? 'b' : 't')) continue
      const same = page.filter((o) => o !== c && edges(o).some(([a, e]) => a === at && e === end))
      if (!same.length) continue
      const across = [c, ...same].map((o) => (vertical ? [o.y, o.y + o.h] : [o.x, o.x + o.w]))
      out.push({ vertical, at, end, from: Math.min(...across.map((r) => r[0])), to: Math.max(...across.map((r) => r[1])) })
    }
  }
  return out
}

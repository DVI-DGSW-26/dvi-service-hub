// 저장해 둔 홈 배치 읽기 — 지금 형식(parsePages)과 예전 두 형식(fromHalf · fromRows). 배치 규칙은 widgetLayout.ts
// React 없이 값만 다룬다(Node 테스트가 읽어 상대 경로 · 확장자까지 적는다)

import { COLS, ROWS } from './constants.ts'
import { placeOn, tidy, valid, type Item, type Page } from './widgetLayout.ts'

const isItem = (c: unknown): c is Item => {
  const v = c as Item | null | undefined
  return typeof v?.i === 'string' && [v.x, v.y, v.w, v.h].every((n) => Number.isInteger(n) && n >= 0) && v.w >= 1 && v.h >= 1 && v.x + v.w <= COLS && v.y + v.h <= ROWS
}

/** 저장해 둔 배치(페이지마다 위젯 자리). 모양이 하나라도 틀리거나 겹치면 null — 반쯤 살린 배치는 홈을 깨뜨린다 */
export function parsePages(saved: unknown): Page[] | null {
  return Array.isArray(saved) && saved.every((p) => Array.isArray(p) && p.every(isItem) && valid(p)) ? (saved as Page[]) : null
}

/** 12 × 6 칸으로 저장하던 배치를 지금 칸(24 × 12)으로 — 칸이 반으로 잘게 나뉘어 모두 두 배. 모양이 틀리면 null */
export function fromHalf(saved: unknown): Page[] | null {
  const pages = parsePages(saved)
  return pages?.map((p) => p.map((c) => ({ i: c.i, x: c.x * 2, y: c.y * 2, w: c.w * 2, h: c.h * 2 }))) ?? null
}

/** 예전 형식(페이지마다 줄 목록 — 줄 높이 h · 위젯 폭 w 가 3 × 3 칸 비율)을 칸 자리로. 모양이 틀리면 null */
export function fromRows(saved: unknown): Page[] | null {
  interface Row { h: number; items: { type: string; w: number }[] }
  const ok = (n: unknown): n is number => typeof n === 'number' && n > 0 && Number.isFinite(n)
  const isRow = (r: Row | null) => ok(r?.h) && Array.isArray(r.items) && r.items.length > 0 && r.items.every((c: Row['items'][number] | null) => typeof c?.type === 'string' && ok(c.w))
  if (!Array.isArray(saved) || !saved.length) return null
  const pages = (saved.every((p) => !Array.isArray(p)) ? [saved] : saved) as Row[][]
  if (!pages.every((p) => Array.isArray(p) && p.every(isRow))) return null
  const out = pages.map((rows) => {
    const page: Page = []
    let y = 0
    for (const r of rows) {
      const h = Math.max(1, Math.round((r.h * ROWS) / 3))
      if (y + h > ROWS) break
      let x = 0
      for (const c of r.items) {
        const w = Math.min(COLS - x, Math.max(1, Math.round((c.w * COLS) / 3)))
        if (w < 1) break
        page.push({ i: c.type, x, y, w, h })
        x += w
      }
      y += h
    }
    return tidy(page)
  })
  // 판에 안 들어가 잘린 위젯은 새 페이지로
  const lost = pages.flat().flatMap((r) => r.items).filter((c) => !out.flat().some((p) => p.i === c.type))
  return lost.reduce<Page[]>((all, c) => placeOn(all, c.type, Math.max(0, all.length - 1), { w: COLS / 3, h: ROWS / 3 }) ?? placeOn(all, c.type, all.length, { w: COLS / 3, h: ROWS / 3 }) ?? all, out)
}

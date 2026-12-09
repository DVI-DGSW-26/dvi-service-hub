import { useState } from 'react'
import { COLS, ROWS } from '../lib/constants'
import type { WidgetDef } from '../lib/widgetDef'
import { KEYS, readPrefJson as read, writePref } from '@/shared/lib'
import { cellsFor, minOfLooks, minSize, placeAt, placeOn, strip, tidy, valid, without, type MinCells, type Page } from '../lib/widgetLayout'
import { fromHalf, fromRows, parsePages } from '../lib/savedLayout'

/** 처음 배치 — 위젯 이전의 고정 홈과 같은 한 화면(24 × 12 칸) */
export const DEFAULT_WIDGETS: Page[] = [
  [
    { i: 'hero', x: 0, y: 0, w: 16, h: 4 },
    { i: 'quick-links', x: 16, y: 0, w: 8, h: 4 },
    { i: 'systems', x: 0, y: 4, w: 16, h: 4 },
    { i: 'today', x: 16, y: 4, w: 8, h: 4 },
    { i: 'maintenance', x: 0, y: 8, w: 8, h: 4 },
    { i: 'news', x: 8, y: 8, w: 8, h: 4 },
    { i: 'calendar', x: 16, y: 8, w: 8, h: 4 },
  ],
]

/** 저장된 배치. 예전 키의 12 × 6 칸 · 줄 비율 형식은 지금 칸으로 옮긴다(고치면 새 키에 저장된다). 모양이 틀리면 처음 배치로 */
function load(): Page[] {
  const old = read(KEYS.widgetsOld)
  return parsePages(read(KEYS.widgets)) ?? fromHalf(old) ?? fromRows(old) ?? DEFAULT_WIDGETS
}

/** 되돌리기로 기억하는 배치 수 */
const HISTORY = 50

/** 판을 아직 못 쟀을 때의 칸 크기(px) — 화면에 맞춘 기준 화면(1880 × 900)쯤 */
const NOMINAL = { w: 46, h: 52 }

/**
 * 넓은 화면(PC) 위젯 배치 — 페이지마다 칸 정수 자리에 놓인 그대로(lib/widgetLayout.ts). 끌기 · 크기 조절 손놀림은 위젯 판의 react-grid-layout 이 한다.
 * 이 사람에게 안 보이는 위젯(권한 · 운영에 없는 목업)은 배치에서 빼고 그리되 저장은 남긴다 — 고칠 때 마지막 페이지 빈칸으로 옮겨 둔다.
 * shortcut: 이 브라우저에만 저장한다. 다른 기기에서도 같은 홈을 보려면 허브 서버에 사람별로 저장하는 API 가 필요하다.
 */
export function useWideLayout(defs: WidgetDef[]) {
  const [raw, setRaw] = useState(load)
  // 되돌리기 · 다시 하기 — 바꾸기 전 배치를 쌓는다(이 탭에서만, 최근 HISTORY 번)
  const [undos, setUndos] = useState<Page[][]>([])
  const [redos, setRedos] = useState<Page[][]>([])
  const [page, setPage] = useState(0)
  // 위젯 판이 그린 뒤 알려 주는 칸 한 개 크기(px) — 최소 크기를 칸 수로 바꿀 때
  const [cell, setCell] = useState(NOMINAL)
  const byType = new Map(defs.map((d) => [d.type, d]))
  const pages = raw.map((p) => p.filter((c) => byType.has(c.i))).filter((p) => p.length)
  const cur = Math.max(0, Math.min(page, pages.length - 1))
  const items = pages[cur] ?? []

  const cells = (px: { w: number; h: number }) => ({ w: cellsFor(px.w, cell.w, COLS), h: cellsFor(px.h, cell.h, ROWS) })
  /** 새로 넣을 때 크기(칸) — 넓은 크기로 그리는 가장 작은 칸 */
  const startCells = (type: string) => {
    const d = byType.get(type)
    return cells(d?.min ?? minSize(d?.sizes ?? ['s']))
  }
  /** 위젯의 최소 크기(칸) — 빌려 그리는 좁은 화면 모양(compact)이 있으면 그 가장 작은 것까지 */
  const minCells = (type: string): MinCells => {
    const looks = byType.get(type)?.compact
    return looks?.length ? minOfLooks(looks, cells) : startCells(type)
  }

  /** 배치를 바꾸고 저장한다 — 바꾸기 전 배치는 되돌리기에 쌓는다 */
  const save = (all: Page[]) => {
    setUndos((u) => [...u.slice(1 - HISTORY), raw])
    setRedos([])
    setRaw(all)
    writePref(KEYS.widgets, JSON.stringify(all))
  }
  /** 되돌리기 · 다시 하기 — from 의 마지막 배치로, 지금 배치는 to 에 쌓는다 */
  const step = (from: Page[][], setFrom: typeof setUndos, setTo: typeof setUndos) => {
    const prev = from.at(-1)
    if (!prev) return
    setFrom(from.slice(0, -1))
    setTo((t) => [...t, raw])
    setRaw(prev)
    writePref(KEYS.widgets, JSON.stringify(prev))
  }

  /** 빈 페이지는 지우고 저장한다. type 을 주면 그 위젯이 있는 페이지를 보여준다 */
  const commit = (next: Page[], type?: string) => {
    let all = next.filter((p) => p.length)
    // 안 보이는 위젯은 마지막 페이지(자리가 없으면 새 페이지)로 돌려 둔다
    for (const c of raw.flat().filter((c) => !byType.has(c.i))) all = placeOn(all, c.i, Math.max(0, all.length - 1), c) ?? placeOn(all, c.i, all.length, c) ?? all
    save(all)
    const at = next.findIndex((p) => p.some((c) => c.i === type))
    setPage(Math.max(0, at >= 0 ? at : Math.min(cur, next.length - 1)))
  }
  /** 보고 있는 페이지만 바꾼다 — 기준(겹침 · 판 밖 · 위젯 수)에 안 맞으면 받지 않고 false */
  const commitPage = (p: Page, type?: string) => {
    if (!valid(p)) return false
    // 위젯이 하나도 없으면 pages 가 비어 있다 — 그래도 보고 있는 페이지(0)에 넣는다
    const next = [...pages]
    next[cur] = strip(p)
    commit(next, type)
    return true
  }

  return {
    pages,
    page: cur,
    setPage,
    /** 보고 있는 페이지의 위젯 자리 */
    items,
    setCell,
    minCells,
    startCells,
    commit,
    commitPage,
    has: (type: string) => pages.some((p) => p.some((c) => c.i === type)),
    /** 보고 있는 페이지의 첫 빈칸에, 자리가 없으면 새 페이지에 넣는다 */
    add: (type: string) => {
      const next = placeOn(pages, type, cur, startCells(type)) ?? placeOn(pages, type, pages.length, startCells(type))
      if (next) commit(next, type)
    },
    /** 다른 페이지로 — at 을 주면 그 칸에(덮인 위젯은 비킨다), 안 되거나 없으면 첫 빈칸에. 자리가 없으면 false(없는 페이지면 새로 만들어) */
    toPage: (type: string, p: number, at?: { x: number; y: number }) => {
      const next = (at && placeAt(pages, type, p, at.x, at.y)) ?? placeOn(pages, type, p, startCells(type))
      return !!next && (commit(next, type), true)
    },
    remove: (type: string) => commit(without(pages, type)),
    /** 보고 있는 페이지의 빈칸 정리 — 위 · 왼쪽으로 당겨 붙인다(크기 그대로) */
    tidy: () => commitPage(tidy(items)),
    /** 기본 배치로 — 되돌리기로 돌아올 수 있다 */
    reset: () => {
      save(DEFAULT_WIDGETS)
      setPage(0)
      writePref(KEYS.widgetsOld, null)
    },
    canUndo: undos.length > 0,
    undo: () => step(undos, setUndos, setRedos),
    redo: () => step(redos, setRedos, setUndos),
  }
}

export type WideLayout = ReturnType<typeof useWideLayout>

// lib/widgetLayout.ts 의 배치 규칙 — pnpm test (node --test, 의존성 없이 Node 가 .ts 를 바로 돌린다)
// 판은 24 × 12 칸. 끌기 손놀림은 react-grid-layout 이 하므로 여기서는 우리 규칙(최소 이동 · 바꾸기 · 빈칸 정리 · 상한 · 저장 형식)만 본다

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellsFor, fits, fitsMin, grow, lookFor, minOfLooks, minProps, nudge, place, placeAt, placeOn, reach, sizeFor, span, tidy, valid, without, type CompactLook, type Page } from './widgetLayout.ts'
import { fromHalf, fromRows, parsePages } from './savedLayout.ts'
import type { WidgetSize } from '../../../shared/widget/index.ts'
import { guides } from './guides.ts'
import { STACK_SIZES, keepEdge, scrollRange, shifted, stretch, parseStack, stack, stackSizeOf, stepSize } from './stackLayout.ts'

const it = (i: string, x: number, y: number, w: number, h: number) => ({ i, x, y, w, h })
const at = (page: Page, i: string) => page.find((c) => c.i === i)
const sizes = (page: Page) => Object.fromEntries(page.map((c) => [c.i, `${c.w}x${c.h}`]))
/** 위젯별 자리 — 배열 순서와 상관없이 견준다 */
const byId = (page: Page) => Object.fromEntries(page.map((c) => [c.i, `${c.x},${c.y} ${c.w}x${c.h}`]))

// 처음 배치와 같은 꽉 찬 판
const HOME = [it('hero', 0, 0, 16, 4), it('links', 16, 0, 8, 4), it('news', 0, 4, 16, 4), it('today', 16, 4, 8, 4), it('sys', 0, 8, 24, 4)]

test('place — 빈칸으로 옮기면 그 위젯만 움직이고 떠난 자리는 빈칸으로 남는다', () => {
  const page = [it('a', 0, 0, 8, 4), it('b', 8, 0, 8, 4), it('c', 0, 4, 8, 4)]
  const next = place(page, it('a', 16, 0, 8, 4))!
  assert.deepEqual(byId(next), byId([it('a', 16, 0, 8, 4), it('b', 8, 0, 8, 4), it('c', 0, 4, 8, 4)]))
})

test('place — 덮은 위젯과 자리를 바꾸고, 다른 위젯은 그대로(전사 공지 ↔ 업무시스템)', () => {
  const home = [it('hero', 0, 0, 16, 4), it('links', 16, 0, 8, 4), it('sys', 0, 4, 16, 4), it('today', 16, 4, 8, 4), it('cal', 0, 8, 24, 4)]
  const next = place(home, it('hero', 0, 4, 16, 4))!
  assert.deepEqual(byId(next), byId([it('hero', 0, 4, 16, 4), it('links', 16, 0, 8, 4), it('sys', 0, 0, 16, 4), it('today', 16, 4, 8, 4), it('cal', 0, 8, 24, 4)]))
  // 다 덮지 않아도 절반 넘게 덮으면 덮인 위젯 자리에 맞춰 바꾼다(절반만 내려도)
  assert.deepEqual(byId(place(home, it('hero', 0, 2, 16, 4))!), byId(next))
  // 8칸 둘을 16칸 하나와 — 놓인 모양 그대로 떠난 자리로
  const two = place([it('big', 0, 0, 16, 4), it('p', 0, 4, 8, 4), it('q', 8, 4, 8, 4)], it('big', 0, 4, 16, 4))!
  assert.deepEqual(byId(two), byId([it('big', 0, 4, 16, 4), it('p', 0, 0, 8, 4), it('q', 8, 0, 8, 4)]))
})

test('place — 떠난 자리에 안 들어가면 덮인 위젯만 가장 가까운 빈칸으로, 크기는 그대로', () => {
  // 8칸 today 를 16칸 sys 자리로 — sys 는 today 가 떠난 8칸에 못 들어가 바로 옆 빈칸(8,4)으로
  const page = [it('sys', 0, 4, 16, 4), it('today', 16, 4, 8, 4), it('top', 0, 0, 24, 4)]
  const next = place(page, it('today', 0, 4, 8, 4))!
  assert.deepEqual(byId(next), byId([it('sys', 8, 4, 16, 4), it('today', 0, 4, 8, 4), it('top', 0, 0, 24, 4)]))
  assert.deepEqual(sizes(next), sizes(page))
})

test('place — 끝만 걸치거나 비킬 곳이 없으면 null(놓을 수 없는 자리)', () => {
  const page = [it('a', 0, 0, 8, 4), it('b', 8, 0, 8, 4)]
  // 8칸 b 를 2칸만 덮음
  assert.equal(place(page, it('a', 2, 0, 8, 4)), null)
  // 꽉 찬 판에서 큰 위젯을 작은 위젯 자리로 — 큰 위젯이 갈 데가 없다
  const full = [it('s', 0, 0, 8, 4), it('t', 8, 0, 16, 4), it('u', 0, 4, 24, 8)]
  assert.equal(place(full, it('s', 8, 0, 8, 4)), null)
  // 판 밖
  assert.equal(place(page, it('a', 20, 0, 8, 4)), null)
})

test('place — 크기 조절은 빈칸으로 자유롭게, 이웃은 밀고 → 줄이고(최소까지) → 안 되면 null', () => {
  const page = [it('a', 0, 0, 8, 4), it('b', 8, 0, 8, 4)]
  assert.deepEqual(byId(place(page, it('a', 0, 0, 8, 8), false)!), byId([it('a', 0, 0, 8, 8), it('b', 8, 0, 8, 4)]))
  // 오른쪽에 빈칸이 있으면 b 를 그만큼 민다(크기 그대로)
  assert.deepEqual(byId(place(page, it('a', 0, 0, 10, 4), false)!), byId([it('a', 0, 0, 10, 4), it('b', 10, 0, 8, 4)]))
  // 꽉 찬 줄이면 b 가 그쪽에서 줄어든다(분할 창처럼) — 최소 크기까지만
  const full = [it('a', 0, 0, 12, 12), { ...it('b', 12, 0, 12, 12), minW: 10 }]
  assert.deepEqual(byId(place(full, it('a', 0, 0, 14, 12), false)!), byId([it('a', 0, 0, 14, 12), it('b', 14, 0, 10, 12)]))
  assert.equal(place(full, it('a', 0, 0, 15, 12), false), null)
  // 왼쪽 변으로 키워도 — 왼쪽 이웃이 왼쪽에서 줄어든다
  const left = [{ ...it('p', 0, 0, 12, 12), minW: 4 }, it('q', 12, 0, 12, 12)]
  assert.deepEqual(byId(place(left, it('q', 9, 0, 15, 12), false)!), byId([it('p', 0, 0, 9, 12), it('q', 9, 0, 15, 12)]))
})

test('place — 크기가 달라 그대로 못 바꾸면 덮인 위젯은 떠난 자리 쪽으로, 거기 걸린 위젯만 빈칸으로', () => {
  // 처음 배치에서 아래 줄 8칸(maint)을 가운데 줄 16칸(sys) 자리로 — sys 는 아래 줄로, 거기 있던 news 는 sys 가 비운 곳으로
  const home = [it('hero', 0, 0, 16, 4), it('links', 16, 0, 8, 4), it('sys', 0, 4, 16, 4), it('today', 16, 4, 8, 4), it('maint', 0, 8, 8, 4), it('news', 8, 8, 8, 4), it('cal', 16, 8, 8, 4)]
  const next = place(home, it('maint', 0, 4, 8, 4))!
  assert.ok(valid(next))
  assert.deepEqual(byId(next), byId([it('hero', 0, 0, 16, 4), it('links', 16, 0, 8, 4), it('maint', 0, 4, 8, 4), it('news', 8, 4, 8, 4), it('today', 16, 4, 8, 4), it('sys', 0, 8, 16, 4), it('cal', 16, 8, 8, 4)]))
})

test('place — 손이 다른 위젯 위면 조금만 걸쳐도 그 위젯과 바꾸고, 손이 빈칸이면 손 아래 칸을 품는 가장 가까운 빈자리로', () => {
  // 오늘 일정을 바로가기 쪽으로 — 바로가기 · 인사 카드에 조금씩만 걸쳐 절반 기준으로는 놓을 수 없지만 손은 바로가기 위
  const to = it('today', 14, 1, 8, 4)
  assert.equal(place(HOME, to), null)
  const swapped = place(HOME, to, true, { x: 19, y: 2 })
  assert.ok(swapped)
  assert.deepEqual(byId(swapped), { ...byId(HOME), today: '16,0 8x4', links: '16,4 8x4' })
  // 인사 카드에 끝만 걸쳤는데 손은 그 아래 빈칸 — 손 아래 칸을 품는 가장 가까운 자리로
  const two = [it('hero', 0, 0, 16, 4), it('links', 16, 0, 8, 4)]
  const gap = place(two, it('links', 10, 3, 8, 4), true, { x: 14, y: 5 })
  assert.deepEqual(gap && at(gap, 'links'), it('links', 10, 4, 8, 4))
})

test('tidy — 빈칸 정리는 읽는 순서대로 위 · 왼쪽으로 당겨 붙이고, 남은 가로 빈칸은 넓혀 채운다', () => {
  assert.deepEqual(tidy([it('b', 12, 0, 12, 4), it('c', 0, 8, 12, 4)]), [it('b', 0, 0, 12, 4), it('c', 12, 0, 12, 4)])
  // 16칸 옆 8칸 빈칸에 뒤의 8칸 위젯이 올라오고(16칸 위젯은 다음 행), 홀로 남은 16칸 위젯은 줄 끝까지 넓어진다
  assert.deepEqual(tidy([it('a', 0, 0, 16, 4), it('b', 0, 4, 16, 4), it('c', 0, 8, 8, 4)]), [it('a', 0, 0, 16, 4), it('b', 0, 4, 24, 4), it('c', 16, 0, 8, 4)])
  // 높이가 다르면 겹치지 않는 만큼만 — 키 큰 a 옆의 b · c 가 넓어지고 a 는 그대로
  assert.deepEqual(tidy([it('a', 0, 0, 8, 8), it('b', 8, 0, 8, 4), it('c', 8, 4, 12, 4)]), [it('a', 0, 0, 8, 8), it('b', 8, 0, 16, 4), it('c', 8, 4, 16, 4)])
  assert.deepEqual(tidy(HOME), HOME)
})

test('fits — 아래로 12행 · 위젯 12개까지', () => {
  assert.ok(fits([it('a', 0, 0, 24, 12)]))
  assert.ok(!fits([it('a', 0, 1, 24, 12)]))
  assert.ok(!fits(Array.from({ length: 13 }, (_, n) => it(`w${n}`, n % 12, Math.floor(n / 12), 1, 1))))
})

test('valid — 겹치거나 판 밖이면 아니다', () => {
  assert.ok(valid(HOME))
  assert.ok(!valid([it('a', 0, 0, 8, 4), it('b', 6, 0, 8, 4)]))
  assert.ok(!valid([it('a', 20, 0, 8, 4)]))
})

test('placeOn — 다른 페이지의 첫 빈칸으로 옮기고, 원래 페이지는 빈칸 그대로, 빈 페이지는 지운다', () => {
  const pages = [[it('a', 0, 0, 24, 4), it('b', 0, 4, 8, 4)], [it('c', 0, 0, 8, 4)]]
  const next = placeOn(pages, 'a', 1, { w: 8, h: 4 })!
  assert.deepEqual(next[0], [it('b', 0, 4, 8, 4)])
  assert.deepEqual(at(next[1], 'a'), it('a', 0, 4, 24, 4))
  // 혼자 있던 페이지에서 빠지면 그 페이지는 없어진다
  assert.equal(placeOn(pages, 'c', 0, { w: 8, h: 4 })!.length, 1)
  // 페이지 수와 같은 번호면 새 페이지
  assert.equal(placeOn(pages, 'new', 2, { w: 8, h: 4 })!.length, 3)
  // 자리가 없으면 null(위젯 수 상한도)
  assert.equal(placeOn([[it('a', 0, 0, 24, 12)]], 'b', 0, { w: 1, h: 1 }), null)
  assert.equal(placeOn([Array.from({ length: 12 }, (_, n) => it(`w${n}`, n, 0, 1, 1))], 'x', 0, { w: 1, h: 1 }), null)
})

test('without — 빼면 빈자리는 그대로', () => {
  assert.deepEqual(without([HOME], 'hero')[0], HOME.slice(1))
  assert.deepEqual(without([[it('a', 0, 0, 24, 4)]], 'a'), [])
})

test('nudge — 한 칸씩 더 가 보며 처음 놓을 수 있는 자리로(이웃과 바꾸기), 끝이면 null', () => {
  const two = [it('a', 0, 0, 12, 4), it('b', 12, 0, 12, 4)]
  assert.deepEqual(byId(nudge(two, 'a', 1, 0)!), byId([it('a', 12, 0, 12, 4), it('b', 0, 0, 12, 4)]))
  assert.equal(nudge(two, 'a', -1, 0), null)
  // 빈칸이면 한 칸만
  assert.deepEqual(at(nudge(two, 'a', 0, 1)!, 'a'), it('a', 0, 1, 12, 4))
})

test('grow — 이웃이 비키며 한 칸, 최소 아래로는 안 준다', () => {
  const page = [it('a', 0, 0, 12, 4), it('b', 12, 0, 12, 4)]
  const next = grow(page, 'a', 1, 0, { w: 1, h: 1 })!
  assert.equal(at(next, 'a')!.w, 13)
  assert.ok(valid(next))
  assert.equal(at(grow(page, 'a', -1, 0, { w: 12, h: 1 })!, 'a')!.w, 12)
})

test('cellsFor · span — 최소 px 를 담는 칸 수', () => {
  // 칸 100px · 틈 20px: 3칸 = 340px
  assert.equal(span(3, 100), 340)
  assert.equal(cellsFor(340, 100, 12), 3)
  assert.equal(cellsFor(341, 100, 12), 4)
  assert.equal(cellsFor(5000, 100, 12), 12)
})

test('lookFor — 넓은 크기가 안 들어가는 칸은 넓게 · 작게 · 띠를 빌려, 두 디자인이 같은 칸 수에서 같은 모양', () => {
  const ALL: CompactLook[] = ['w', 's', '4x1']
  // 1920 × 1080 칸(편집 전 · 편집 중 행 높이) — 디비전 47.4 × 58.9 · 50.9, 클래식 48.7 × 62.3 · 54
  const grids = [[47.4, 58.9], [47.4, 50.9], [48.7, 62.3], [48.7, 54]]
  const look = (sizes: WidgetSize[], compact: CompactLook[], w: number, h: number) =>
    new Set(grids.map(([cw, rh]) => lookFor({ sizes, compact }, span(w, cw), span(h, rh)) ?? 'wide'))
  // 작게 3×3 · 4×4, 띠 5×2. 5×3 · 처음 배치(8×4)는 넓은 크기(S)
  assert.deepEqual(look(['s', 'm', 'l'], ALL, 3, 3), new Set(['s']))
  assert.deepEqual(look(['s', 'm', 'l'], ALL, 4, 4), new Set(['s']))
  assert.deepEqual(look(['s', 'm', 'l'], ALL, 5, 2), new Set(['4x1']))
  assert.deepEqual(look(['s', 'm', 'l'], ALL, 5, 3), new Set(['wide']))
  assert.deepEqual(look(['s', 'm', 'l'], ALL, 8, 4), new Set(['wide']))
  // 인사 카드 · 업무시스템(M 부터) — 8칸 이상은 넓은 크기, 7칸 이하는 넓게 · 띠
  assert.deepEqual(look(['m', 'l'], ['w', '4x1'], 16, 4), new Set(['wide']))
  assert.deepEqual(look(['m', 'l'], ['w', '4x1'], 8, 4), new Set(['wide']))
  assert.deepEqual(look(['m', 'l'], ['w', '4x1'], 7, 4), new Set(['w']))
  assert.deepEqual(look(['m', 'l'], ['w', '4x1'], 5, 3), new Set(['w']))
  assert.deepEqual(look(['m', 'l'], ['w', '4x1'], 5, 2), new Set(['4x1']))
  // 2560 × 1440(디비전 74 × 89 · 클래식 75 × 92px) — 4×2 는 둘 다 넓은 크기, 3×3 은 둘 다 작게
  for (const [w, h, want] of [[4, 2, 'wide'], [3, 3, 's']] as const)
    assert.deepEqual(new Set([[74, 88.9], [75.3, 92.3]].map(([cw, rh]) => lookFor({ sizes: ['s', 'm', 'l'], compact: ALL }, span(w, cw), span(h, rh)) ?? 'wide')), new Set([want]))
  // 1280 · 1366 폭의 처음 배치 8칸(디비전 300 · 329px)은 넓은 크기 그대로
  assert.equal(lookFor({ sizes: ['s', 'm', 'l'], compact: ALL }, 300, 340), undefined)
  // 빌린 모양이 없는 위젯은 늘 넓은 크기, 하나도 안 들어가는 칸은 좁은 화면의 작게(인사 카드처럼 compact 에 없어도)
  assert.equal(lookFor({ sizes: ['s'] }, 100, 100), undefined)
  assert.equal(lookFor({ sizes: ['s'], compact: ALL, stack: ['s'] }, 100, 100), 's')
  assert.equal(lookFor({ sizes: ['m', 'l'], compact: ['w', '4x1'], stack: ['4x1', 's', 'w'] }, 198, 160), 's')
})

test('minOfLooks · fitsMin — 작게 3×3, 띠를 그리면 5칸 이상일 때 2행까지', () => {
  const cells = (px: { w: number; h: number }) => ({ w: cellsFor(px.w, 47.4, 24), h: cellsFor(px.h, 58.9, 12) })
  const all = minOfLooks(['w', 's', '4x1'], cells)
  assert.deepEqual(all, { w: 3, h: 3, band: { w: 5, h: 2 } })
  assert.deepEqual(minOfLooks(['w', '4x1'], cells), { w: 5, h: 2 })
  assert.deepEqual(minOfLooks(['w', 's'], cells), { w: 3, h: 3 })
  assert.ok(fitsMin(all, 3, 3) && fitsMin(all, 5, 2))
  assert.ok(!fitsMin(all, 4, 2) && !fitsMin(all, 2, 5))
  // react-grid-layout 의 크기 제약 — 옆 손잡이는 띠 폭에서, 위 · 아래 손잡이는 작게 높이에서 멈춘다
  const { minW, minH, constraints } = minProps(all) as ReturnType<typeof minProps> & { constraints: { constrainSize: (i: unknown, w: number, h: number, handle: string) => object }[] }
  assert.deepEqual([minW, minH], [3, 2])
  assert.deepEqual(constraints[0].constrainSize(null, 4, 2, 'e'), { w: 5, h: 2 })
  assert.deepEqual(constraints[0].constrainSize(null, 4, 2, 's'), { w: 4, h: 3 })
  assert.deepEqual(constraints[0].constrainSize(null, 6, 2, 's'), { w: 6, h: 2 })
})

test('grow · place — 띠 기준을 지킨다: 좁은 위젯은 낮아지지 않고, 밀려 줄어드는 이웃도 기준 아래로는 안 준다', () => {
  const min = { w: 3, h: 3, band: { w: 5, h: 2 } }
  const page = [it('a', 0, 0, 4, 3), it('b', 6, 0, 6, 3)]
  assert.equal(grow(page, 'a', 0, -1, min), null)
  assert.equal(at(grow(page, 'b', 0, -1, min)!, 'b')!.h, 2)
  // a(오른쪽 a, 4칸)를 왼쪽으로 키워 b 를 줄인다 — b 는 3×3 까지, 띠가 아니면 그보다 좁게는 안 된다
  const row = [it('b', 0, 0, 6, 2), it('a', 6, 0, 18, 2)].map((c) => ({ ...c, ...minProps(min) }))
  const next = place(row, { ...row[1], x: 4, w: 20 }, false)
  assert.ok(!next || fitsMin(min, at(next, 'b')!.w, at(next, 'b')!.h))
})

test('sizeFor — 들어가는 것 중 가장 큰 크기', () => {
  assert.equal(sizeFor(['s', 'm', 'l'], 600, 300), 'm')
  assert.equal(sizeFor(['s', 'm', 'l'], 600, 500), 'l')
  assert.equal(sizeFor(['m', 'xl'], 100, 100), 'm')
})

test('parsePages — 판 밖으로 나가거나 모양이 틀리면 통째로 버린다', () => {
  assert.deepEqual(parsePages([[it('a', 0, 0, 24, 12)]]), [[it('a', 0, 0, 24, 12)]])
  assert.equal(parsePages([[it('a', 1, 0, 24, 1)]]), null)
  assert.equal(parsePages([[{ i: 'a', x: 0, y: 0, w: 1.5, h: 1 }]]), null)
  assert.equal(parsePages('x'), null)
  // 겹친 배치도
  assert.equal(parsePages([[it('a', 0, 0, 8, 4), it('b', 4, 0, 8, 4)]]), null)
})

test('fromHalf — 12 × 6 칸 배치를 24 × 12 칸으로(모두 두 배)', () => {
  assert.deepEqual(fromHalf([[it('a', 0, 0, 8, 2), it('b', 8, 0, 4, 2)], [it('c', 2, 4, 10, 2)]]), [
    [it('a', 0, 0, 16, 4), it('b', 16, 0, 8, 4)],
    [it('c', 4, 8, 20, 4)],
  ])
  // 줄 비율 형식 · 틀린 모양은 null(줄 비율은 fromRows 가 맡는다)
  assert.equal(fromHalf([[{ h: 1, items: [{ type: 'a', w: 1 }] }]]), null)
})

test('fromRows — 예전 줄 비율 배치를 칸으로 옮긴다', () => {
  const old = [
    [
      { h: 1, items: [{ type: 'hero', w: 2 }, { type: 'links', w: 1 }] },
      { h: 1, items: [{ type: 'sys', w: 1.3333 }, { type: 'today', w: 0.6667 }, { type: 'cal', w: 1 }] },
    ],
  ]
  const [page] = fromRows(old)!
  assert.deepEqual(at(page, 'hero'), it('hero', 0, 0, 16, 4))
  assert.deepEqual(at(page, 'links'), it('links', 16, 0, 8, 4))
  assert.deepEqual(at(page, 'sys'), it('sys', 0, 4, 11, 4))
  assert.deepEqual(at(page, 'today'), it('today', 11, 4, 5, 4))
  assert.deepEqual(at(page, 'cal'), it('cal', 16, 4, 8, 4))
  // 페이지 없이 줄 목록만 있던 형식도
  assert.equal(fromRows(old[0])!.length, 1)
  assert.equal(fromRows([[it('a', 0, 0, 1, 1)]]), null)
})

test('reach — 이웃 · 판 끝에 닿기 전까지 넓힐 수 있는 칸 경계', () => {
  const page = [it('a', 0, 0, 8, 4), it('b', 12, 0, 8, 4), it('c', 0, 8, 8, 4), it('d', 16, 6, 8, 2)]
  // 오른쪽은 b 까지, 아래는 c 까지 — 비스듬히 떨어진 d 는 상관없다
  assert.deepEqual(reach(page, 'c'), { x0: 0, x1: 24, y0: 4, y1: 12 })
  assert.deepEqual(reach(page, 'a'), { x0: 0, x1: 12, y0: 0, y1: 8 })
  // b 는 왼쪽이 a 끝(8), 오른쪽이 판 끝, 아래는 d(16~24 열, 6행)까지
  assert.deepEqual(reach(page, 'b'), { x0: 8, x1: 24, y0: 0, y1: 6 })
})

test('guides — 맞추는 변이 같은 쪽 변과 나란하면 기준선, 판 끝은 뺀다', () => {
  // a · b 는 나란히 높이가 같다(위는 판 끝이라 빼고 아래 한 줄), c 는 a 와 왼쪽 · 오른쪽 변이 같다
  const page = [it('a', 2, 0, 8, 4), it('b', 12, 0, 8, 4), it('c', 2, 6, 8, 4)]
  assert.deepEqual(guides(page, 'a', ['l', 'r', 't', 'b']), [
    { vertical: true, at: 2, end: false, from: 0, to: 10 },
    { vertical: true, at: 10, end: true, from: 0, to: 10 },
    { vertical: false, at: 4, end: true, from: 2, to: 20 },
  ])
  // 아래 변만 맞추는 중이면(아래 손잡이) 세로선은 없다
  assert.deepEqual(guides(page, 'a', ['b']), [{ vertical: false, at: 4, end: true, from: 2, to: 20 }])
  // 나란한 변이 없으면 없다
  assert.deepEqual(guides([it('a', 1, 1, 4, 4), it('b', 8, 6, 4, 4)], 'a', ['l', 'r', 't', 'b']), [])
})

test('placeAt — 옆 페이지의 손 아래 칸으로, 판 밖이면 당기고, 덮인 위젯은 비킨다', () => {
  const pages = [[it('a', 0, 0, 8, 4), it('b', 8, 0, 8, 4)], [it('c', 0, 0, 8, 4)]]
  // 빈칸이면 그 자리에
  assert.deepEqual(at(placeAt(pages, 'a', 1, 10, 6)![1], 'a'), it('a', 10, 6, 8, 4))
  // 판 밖으로 나가면 안으로 당긴다
  assert.deepEqual(at(placeAt(pages, 'a', 1, 30, 20)![1], 'a'), it('a', 16, 8, 8, 4))
  // 덮으면 덮인 위젯이 비킨다
  const over = placeAt(pages, 'a', 1, 0, 0)![1]
  assert.ok(valid(over))
  assert.deepEqual(at(over, 'a'), it('a', 0, 0, 8, 4))
  // 혼자 있던 페이지에서 나가 새 페이지로 — 페이지 번호가 하나 당겨진다
  assert.equal(placeAt([[it('a', 0, 0, 8, 4)], [it('c', 0, 0, 8, 4)]], 'a', 2, 0, 0)!.length, 2)
})

test('stack — 좁은 화면은 저장한 순서대로, 거기 없는 위젯은 뒤에 페이지 · 읽는 순서대로', () => {
  const pages = [[it('b', 8, 0, 8, 4), it('a', 0, 0, 8, 4), it('c', 0, 4, 8, 4)], [it('d', 0, 0, 8, 4)]]
  const ids = (order: string[]) => stack(pages, order).map((c) => c.i).join()
  assert.equal(ids([]), 'a,b,c,d')
  assert.equal(ids(['d', 'b']), 'd,b,a,c')
  // 지금 안 보이는(배치에 없는) 위젯 이름은 건너뛴다
  assert.equal(ids(['gone', 'c']), 'c,a,b,d')
})

test('parseStack · stackSizeOf — 틀린 순서 · 크기는 버리고, 그릴 수 없는 크기는 보통으로', () => {
  assert.deepEqual(parseStack({ order: ['a', 1], sizes: { a: 's', b: 'xl', c: 'l', d: 'w', e: '1x2' } }), { order: [], sizes: { a: 's', c: 'l', d: 'w', e: '1x2' } })
  assert.deepEqual(parseStack(null), { order: [], sizes: {} })
  assert.equal(stackSizeOf(['s', 'm', 'l'], 's'), 's')
  assert.equal(stackSizeOf(['m', 'l'], 's'), 'm')
  assert.equal(stackSizeOf(['s', 'm'], undefined), 'm')
  assert.equal(stackSizeOf(['l'], undefined), 'l')
})

test('stepSize — 손잡이는 칸 단위 크기로만: 끈 쪽 칸 수를 먼저 맞추고, 없는 조합은 가까운 크기, 1~4 칸 밖은 끝에서 멈춘다', () => {
  assert.equal(stepSize(STACK_SIZES, 'l', 'b', -1), 'm')
  assert.equal(stepSize(STACK_SIZES, 'l', 't', -2), 'w')
  assert.equal(stepSize(STACK_SIZES, 'l', 'b', -3), '4x1')
  assert.equal(stepSize(STACK_SIZES, 'l', 'b', 2), 'l')
  assert.equal(stepSize(STACK_SIZES, 'm', 'b', 1), 'l')
  // 3×4 는 없다 — 가로 3 칸을 지키고 세로가 가까운 3×2
  assert.equal(stepSize(STACK_SIZES, 'l', 'r', -1), '3x2')
  assert.equal(stepSize(STACK_SIZES, 's', 'r', -1), '1x2')
  // 그릴 수 없는 크기로는 가지 않는다(인사 카드는 1×1 · 1×2 가 없다)
  assert.equal(stepSize(['4x1', 's', '3x2', 'w', '2x3', 'm', 'l'], 's', 'r', -1), 's')
  assert.equal(stepSize(['m', 'l'], 'l', 'b', -2), 'm')
})

test('keepEdge — 손잡이는 자기 쪽 끝만: 위 손잡이면 아래 끝을, 다른 손잡이는 위 끝을 붙드는 스크롤', () => {
  const e = (top: number, bottom: number) => ({ top, bottom })
  // 가운데 위젯을 위 손잡이로 한 칸 키우면 아래 끝(600)이 제자리에 있게 그만큼 내린다 · 줄이면 올린다
  assert.equal(keepEdge(e(300, 600), e(300, 700), true), 100)
  assert.equal(keepEdge(e(300, 700), e(300, 600), true), -100)
  // 상단 바 근처여도 아래 끝을 붙든다(09245c5 에서는 위 끝을 상단 바 밑에 붙들어 아래로 자랐다)
  assert.equal(keepEdge(e(100, 400), e(100, 500), true), 100)
  // 아래 손잡이는 위 끝 — 화면 아래에서 키워도 화면이 따라 올라가지 않는다
  assert.equal(keepEdge(e(500, 800), e(500, 900), false), 0)
  // 1×2 를 아래 손잡이로 4×4 까지 키우면 다음 줄로 넘어가 위 끝이 두 줄(198) 튀었다 — 그만큼 내린다
  assert.equal(keepEdge(e(369, 650), e(567, 964), false), 198)
})

test('stretch — 막힌 손잡이를 더 끌면 처음엔 따라오다 max 에 다가가며 멈춘다', () => {
  assert.equal(stretch(0), 0)
  assert.equal(stretch(-10), 0)
  assert.equal(stretch(32), 16)
  assert.ok(stretch(1000) < 32 && stretch(1000) > 30)
  assert.ok(stretch(10) < stretch(20))
})

test('scrollRange — 붙들 끝을 스크롤만으로 받고 끄는 끝이 손 닿는 화면 안일 때만, 그 스크롤 범위', () => {
  const view = { top: 92, bottom: 887 }
  const e = (top: number, bottom: number) => ({ top, bottom })
  // 짧은 홈(끝 0): 마지막 위젯(387~674)을 위 손잡이로 키우면 101 을 내려야 하는데 문서가 화면보다 짧아 못 내린다 — 놓는 순간 아래 끝이 내려가던 것
  assert.equal(scrollRange({ was: e(387, 674), now: e(387, 775), side: 't', max: 0, maxAfter: 0, view, at: 0 }), null)
  // 긴 홈 맨 아래(1370): 문서도 그만큼 길어져 된다
  assert.deepEqual(scrollRange({ was: e(1902, 2189), now: e(1902, 2290), side: 't', max: 1370, maxAfter: 1471, view, at: 1370 }), [1370, 1370])
  // 화면 맨 위에서 위 손잡이로 줄이면 101 을 올려야 하는데 0 이다
  assert.equal(scrollRange({ was: e(387, 674), now: e(387, 573), side: 't', max: 1370, maxAfter: 1269, view, at: 0 }), null)
  // 문서 끝에서 아래 손잡이로 줄이면 문서가 짧아져 1370 은 끝 밖이다 — 위 끝이 내려오던 것
  assert.equal(scrollRange({ was: e(1902, 2189), now: e(1902, 2088), side: 'b', max: 1370, maxAfter: 1269, view, at: 1370 }), null)
  // 맨 위 인사 카드(84~371)를 위로 키우면 위 끝이 상단 바 밑 — 막는다. 위에 자리가 있으면 간다
  assert.equal(scrollRange({ was: e(84, 371), now: e(84, 472), side: 't', max: 1370, maxAfter: 1471, view, at: 0 }), null)
  assert.deepEqual(scrollRange({ was: e(387, 674), now: e(387, 775), side: 't', max: 1370, maxAfter: 1471, view, at: 0 }), [0, 0])
  // 어느 스크롤에서든: 마지막 위젯 아래 손잡이 줄이기는 손잡이가 화면 안인 스크롤에서는 늘 문서 끝에 걸린다 — 숨긴다
  assert.equal(scrollRange({ was: e(1902, 2189), now: e(1902, 2088), side: 'b', max: 1370, maxAfter: 1269, view }), null)
  // 화면 위 150 의 바로가기를 위 손잡이로 키우기는 좀 더 위로 스크롤해야 된다 — 가장 가까운 스크롤(키보드)
  const r = scrollRange({ was: e(387, 674), now: e(387, 775), side: 't', max: 1370, maxAfter: 1471, view })
  assert.ok(r && r[1] < 237 && r[1] >= 0)
  // 지금 스크롤(hold)에서 붙들 끝을 받을 수 없는 방향은 어느 스크롤에서든 되어도 막는다 — 맨 위에서 위 손잡이 줄이기는 키보드도 터치처럼 바꾸지 않는다
  const shrink = { was: e(387, 674), now: e(387, 573), side: 't' as const, max: 1370, maxAfter: 1269, view }
  assert.equal(scrollRange({ ...shrink, hold: 0 }), null)
  assert.ok(scrollRange({ ...shrink, hold: 237 }))
})

test('shifted — 손잡이가 붙들 끝이 움직이는 크기면 막는다(오른쪽 손잡이는 왼쪽 끝과 줄, 위아래 손잡이는 좌우 끝)', () => {
  const b = (left: number, right: number, top = 100, bottom = 280) => ({ left, right, top, bottom })
  // 왼쪽 열 작게(12~198)를 오른쪽 손잡이로 넓히면 왼쪽 끝이 그대로라 간다
  assert.equal(shifted(b(12, 198), b(12, 299), 'r'), false)
  // 오른쪽 열 작게(214~400)를 오른쪽 손잡이로 키우면 다음 줄 왼쪽으로 뛴다 — 막는다
  assert.equal(shifted(b(214, 400), b(12, 299, 298, 478), 'r'), true)
  // 위아래 손잡이는 위아래 끝(스크롤로 붙든다)이 아니라 좌우 끝을 본다
  assert.equal(shifted(b(12, 198), b(12, 198, 0, 380), 't'), false)
  assert.equal(shifted(b(214, 400), b(12, 198, 298, 478), 'b'), true)
  // 반올림 차이(0.5 이하)는 움직이지 않은 것으로
  assert.equal(shifted(b(12, 198.2), b(12.3, 198), 'b'), false)
})

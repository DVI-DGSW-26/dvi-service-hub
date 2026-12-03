// 화면 디자인 — 클래식(지금 허브) · 디비전(docs/DVISION_DESIGN_MASTER_PROMPT.pdf 공통 디자인).
// <html data-design> 로 정한다. 색 · 모양은 CSS(styles/dvision.css 의 토큰과 dv: 변형)가 바꾸고,
// 구조가 다른 곳(셸 등)만 useDesign() 으로 다른 컴포넌트를 그린다. 첫 렌더 값은 index.html 인라인 스크립트가 정한다.

import { useSyncExternalStore } from 'react'
import { KEYS, readPref, writePref } from './prefs'

export type Design = 'classic' | 'dvision'
export const DESIGNS: Design[] = ['classic', 'dvision']

const listeners = new Set<() => void>()

/** 지금 화면에 입혀진 디자인 */
export const currentDesign = (): Design => (document.documentElement.dataset.design === 'classic' ? 'classic' : 'dvision')

/** 저장된 디자인 — 고른 적 없으면 디비전(2026-12-03 부터 기본) */
export const savedDesign = (): Design => (readPref(KEYS.design) === 'classic' ? 'classic' : 'dvision')

/** 화면에 입힌다(저장은 하지 않는다) */
export function applyDesign(d: Design) {
  document.documentElement.dataset.design = d
  listeners.forEach((l) => l())
}

/** 입히고 이 브라우저에 저장한다. 디비전은 기본값이라 지운다 */
export function setDesign(d: Design) {
  applyDesign(d)
  writePref(KEYS.design, d === 'dvision' ? null : d)
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => void listeners.delete(onChange)
}

/** 디자인이 바뀌면 다시 그린다 — 구조가 다른 컴포넌트를 고를 때만 쓴다. 색 · 모양 차이는 dv: 클래스로 */
export function useDesign(): Design {
  return useSyncExternalStore(subscribe, currentDesign, () => 'dvision' as const)
}

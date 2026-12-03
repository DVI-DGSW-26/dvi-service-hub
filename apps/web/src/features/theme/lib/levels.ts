/**
 * 상세 설정 슬라이더 값(0~100) — 저장값 읽기와 CSS 변수로 바꾸기. 화면 쪽은 theme.ts 가 쓴다.
 * 끝값의 글자 대비 계산은 styles/home.css 의 '비침 슬라이더' 주석에 있다
 */

/** 저장값을 0~100 정수로. 없거나 못 읽으면 기본값, 예전 세 단계 값(legacy)은 그 자리로 옮긴다 */
export function parseLevel(raw: string | null, def: number, legacy: Record<string, number> = {}): number {
  if (raw === null) return def
  const n = legacy[raw] ?? (raw.trim() === '' ? NaN : Number(raw))
  return Number.isFinite(n) ? Math.round(Math.min(100, Math.max(0, n))) : def
}

/** 유리 비침 — 예전 '비치게 · 또렷하게'는 양 끝으로 */
export const GLASS_LEGACY: Record<string, number> = { clear: 100, solid: 0 }

/** 기본(50)에서 얼마나 옮겼는지 -1(가장 또렷하게) ~ 1(가장 비치게) */
export const glassSee = (level: number) => (level - 50) / 50

/**
 * 홈 배경을 덮는 바탕색 겹의 진하기(0~1). 기본(50)은 지금 모습 0.55, 0 쪽은 0.85(흐리게), 100 쪽은 0.35(선명하게).
 * 선명한 쪽 끝은 카드가 대비를 지키려고 불투명해지는 만큼만 연다(home.css)
 */
export function wallVeil(level: number) {
  const t = glassSee(level)
  return Math.round((t < 0 ? 0.55 - t * 0.3 : 0.55 - t * 0.2) * 1000) / 1000
}

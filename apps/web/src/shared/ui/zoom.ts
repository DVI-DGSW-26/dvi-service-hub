// 그림 크게 보기(ImageViewer.tsx)의 확대 · 이동 계산. DOM 없이 돌아 pnpm test 로 본다

interface Size {
  w: number
  h: number
}

/** 그림을 칸 가운데에서 x · y(px) 옮기고 s 배 키운 상태 — transform: translate(x, y) scale(s), 기준점은 그림 가운데 */
export interface View {
  s: number
  x: number
  y: number
}

export const FIT: View = { s: 1, x: 0, y: 0 }
export const MAX_SCALE = 4

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** 칸 가운데 기준 (px, py) 점을 제자리에 둔 채 s 배로 — 손가락 · 마우스 아래의 자리가 따라 커진다 */
export function zoomAt(v: View, s: number, px: number, py: number): View {
  const k = clamp(s, 1, MAX_SCALE) / v.s
  return { s: v.s * k, x: px - (px - v.x) * k, y: py - (py - v.y) * k }
}

/** 키운 그림이 칸 안쪽으로 빈 곳을 남기지 않게 — 칸보다 작은 쪽은 가운데에 둔다. img 는 키우기 전 크기 */
export function clampView(v: View, img: Size, box: Size): View {
  const lim = (i: number, b: number) => Math.max(0, (i * v.s - b) / 2)
  return { s: v.s, x: clamp(v.x, -lim(img.w, box.w), lim(img.w, box.w)), y: clamp(v.y, -lim(img.h, box.h), lim(img.h, box.h)) }
}

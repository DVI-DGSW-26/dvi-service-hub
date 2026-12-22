// 리퀴드 글래스의 굴절 계산 — 둥근 유리판을 지난 빛이 얼마나 안쪽 화면을 끌어오는지. DOM 없이 돌아 pnpm test 로 본다.
// 상단 바 · 메뉴(pageLens.ts, 변위 맵)와 카드 · 사이드바(wallLens.ts, 셰이더)가 같은 값을 쓴다(docs/adr/0010-liquid-glass.md)

/** 굴절률 — 유리 */
export const IOR = 1.5
/** 유리판 밑면까지의 두께(휘는 폭의 배수) — 클수록 가장자리에서 더 안쪽 화면을 끌어온다 */
export const BASE = 1.3
/** 맨 끝은 기울기가 끝없이 커져 이웃 픽셀이 따로 논다 — 조금 들어온 자리부터 잰다 */
export const START = 0.92

/** 휘는 가장자리의 폭(px) */
export const bezelOf = (w: number, h: number) => Math.min(28, Math.min(w, h) * 0.35)

/** 가장자리에서 t(0 끝 ~ 1 평평한 곳)만큼 들어온 자리의 빛이 안쪽으로 옮겨 가는 거리(휘는 폭의 배수) — 볼록한 단면에 스넬의 법칙 */
export function bend(t: number) {
  if (t >= 1) return 0
  const u = (1 - Math.max(t, 0)) * START
  const height = (1 - u ** 4) ** 0.25
  const angle = Math.atan(u ** 3 / height ** 3)
  return Math.tan(angle - Math.asin(Math.sin(angle) / IOR)) * (height + BASE)
}

/** 가장 크게 휘는 거리(휘는 폭의 배수) — 맵의 0~255 를 이 값에 맞춘다 */
export const MAX_BEND = Math.max(...Array.from({ length: 101 }, (_, i) => bend(i / 100)))

/** 변위 맵 픽셀(RGBA) — R · G 는 가로 · 세로로 어디서 가져올지(128 이 제자리) */
export function lensMap(w: number, h: number, radius: number) {
  const px = new Uint8ClampedArray(w * h * 4)
  const bezel = bezelOf(w, h)
  // 모서리가 휘는 폭보다 뾰족하면 대각선에서 방향이 뚝 꺾인다 — 그만큼 둥글게 본다
  const r = Math.min(Math.max(radius, bezel), w / 2, h / 2)
  // 모서리 사이의 줄은 모두 같다 — 한 줄만 재고 베낀다(메뉴 하나에 18만 픽셀을 재면 여는 순간 화면이 걸렸다)
  const same = Math.ceil(r)
  for (let y = 0, i = 0; y < h; y++) {
    if (y > same && y < h - same) {
      px.copyWithin(i, i - w * 4, i)
      i += w * 4
      continue
    }
    for (let x = 0; x < w; x++, i += 4) {
      const cx = x + 0.5 - w / 2
      const cy = y + 0.5 - h / 2
      const qx = Math.abs(cx) - (w / 2 - r)
      const qy = Math.abs(cy) - (h / 2 - r)
      const corner = qx > 0 && qy > 0
      const len = corner ? Math.hypot(qx, qy) : Math.max(qx, qy)
      const d = (bend(Math.max(0, r - len) / bezel) / MAX_BEND) * 127
      px[i] = 128 - Math.sign(cx) * (corner ? qx / len : qx >= qy ? 1 : 0) * d
      px[i + 1] = 128 - Math.sign(cy) * (corner ? qy / len : qx >= qy ? 0 : 1) * d
      px[i + 2] = 128
      px[i + 3] = 255
    }
  }
  return px
}

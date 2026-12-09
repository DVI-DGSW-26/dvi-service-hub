/** 끄는 손의 지난 자리 — 시각(t, 이벤트 timeStamp) · 위치(p, px). 한 번 끄는 동안만 쌓는다 */
export type Trail = { t: number; p: number }[]

/**
 * 놓는 순간(t)의 빠르기(px/ms) — 그 전 windowMs 안의 움직임으로 잰다. 그 안에 움직임이 없으면(멈췄다 놓으면) 0.
 * 마지막 한 번의 움직임으로 재면 터치가 자주 오는 휴대폰(S26 앱)에서 손을 떼며 느려진 몇 px 만 잡혀 던져도 안 넘어갔다
 */
export function releaseSpeed(trail: Trail, t: number, windowMs: number) {
  const w = trail.filter((s) => t - s.t <= windowMs)
  return w.length < 2 ? 0 : (w[w.length - 1].p - w[0].p) / Math.max(1, w[w.length - 1].t - w[0].t)
}

/**
 * 손을 뗀 뒤 남은 거리(dist, px)를 놓을 때의 빠르기(v, px/ms, 가는 쪽이 +)에서 이어 가는 길이(ms) · 이징.
 * 첫 기울기가 손 빠르기와 같은 cubic-bezier 라 놓는 순간 속도가 끊기지 않는다 — 정해진 곡선은 손보다 몇 배 빠르게 튀어 나가 멈췄다 가는 듯 보였다.
 * 길이는 고르게 느려지며 멈추는 시간(2 · dist / v)을 min ~ max 안에서. 손이 멈췄거나 반대로 가면 0 에서 천천히 출발한다
 */
export function glide(dist: number, v: number, min: number, max: number) {
  const d = Math.max(1, Math.abs(dist))
  const speed = Math.max(0, v)
  const duration = Math.round(Math.min(max, Math.max(min, speed ? (2 * d) / speed : max)))
  const slope = (speed * duration) / d
  // 기울기가 3 을 넘으면 첫 조절점을 앞으로 당긴다 — y 가 1 을 넘으면 목표를 지나쳤다 돌아온다
  const x1 = Math.min(1 / 3, 1 / Math.max(slope, 1e-6))
  return { duration, easing: `cubic-bezier(${+x1.toFixed(4)}, ${+(x1 * slope).toFixed(4)}, 0.6667, 1)` }
}

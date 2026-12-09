/** 누른 뒤 이만큼(px) 움직여야 끌기로 본다 — 그 전은 누르기 */
export const DRAG_START = 6
/** 이 빠르기(px/ms = 400px/s)를 넘게 던지면 덜 끌어도 넘긴다 — 탭 넘기기(useSwipeTabs) · 시스템 페이지 넘기기(useSwipePages) */
export const FLING_SPEED = 0.4
/** 놓는 순간의 속도는 이 시간(ms) 안의 움직임으로만 잰다 */
export const VELOCITY_WINDOW = 100
/** 손을 뗀 뒤 남은 거리를 손 빠르기를 이어받아 가는 길이(ms)의 범위(shared/lib 의 glide) — 짧은 거리를 빨리 던져도 min 보다 짧지 않게, 손이 멈췄다 놓아도 max 보다 길지 않게 */
export const GLIDE = { min: 160, max: 280 }

import { SHEET_IN } from './motion'

/** 누른 뒤 이만큼(px) 움직여야 끌기로 본다 — 그 전은 누르기 */
export const DRAG_START = 6
/** 이 빠르기(px/ms = 400px/s)를 넘게 던지면 덜 끌어도 넘긴다 — 탭 넘기기(useSwipeTabs) · 시스템 페이지 넘기기(useSwipePages) */
export const FLING_SPEED = 0.4
/** 놓는 순간의 속도는 이 시간(ms) 안의 움직임으로만 잰다 */
export const VELOCITY_WINDOW = 100
/**
 * 손을 뗀 뒤 남은 거리를 손 빠르기를 이어받아 가는 길이(ms)의 범위(shared/lib 의 glide) — 짧은 거리를 빨리 던져도 min 보다 짧지 않게, 손이 멈췄다 놓아도 max 보다 길지 않게.
 * 넘김은 첫 속도가 손과 같은 곡선(glide)을 쓰고 시간 범위만 움직임 기준(motion.ts 의 SHEET_IN)에 맞춘다. SHEET_IN 은 손을 떼지 않는 움직임(시트 · 탭 바)의 기준이고, 그 곡선(EASE)으로 넘김을 이어 가면 중간에 가속해 손의 1.8 ~ 4 배까지 빨라진다
 */
export const GLIDE = { min: 120, max: SHEET_IN.ms }

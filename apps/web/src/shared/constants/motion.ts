/** 앱의 기본 움직임 곡선(빠르게 나가 부드럽게 멈춘다) — JS 애니메이션용. styles/*.css · Sidebar 의 Tailwind 클래스에도 같은 값이 적혀 있다 */
export const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

/**
 * 아래에서 올라오고 아래로 내려가는 움직임의 기준 — 휴대폰 바텀시트를 열고 닫을 때의 시간 · 곡선이다.
 * 올라오기(나타나기 · 끌다 놓아 제자리로 돌아오기)는 SHEET_IN, 내려가기(사라지기)는 SHEET_OUT.
 * CSS 는 styles/theme.css 의 --sheet-in · --sheet-out(같은 값)을 쓴다 — 시트(overlay.css) · 탭 바(layout.css)
 */
export const SHEET_IN = { ms: 380, ease: EASE }
export const SHEET_OUT = { ms: 170, ease: 'cubic-bezier(0.4, 0, 1, 1)' }

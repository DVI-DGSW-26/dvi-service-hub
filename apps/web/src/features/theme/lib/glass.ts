/**
 * 유리 효과 켬 · 끔을 <html data-glass> 에 적는다. 바꾸는 순간에는 data-glass-switch 를 두 프레임 동안 달아 휴대폰 상단 바의 바탕 전환을 건너뛴다(styles/layout.css).
 * 흐림(backdrop-filter)은 바로 꺼지는데 바탕색은 0.2초에 걸쳐 반투명(0.7)에서 불투명으로 바뀌어, 그동안 뒤 카드 글자가 또렷이 비쳐
 * 카드가 상단 바 위에 그려진 것처럼 보였다(스위치를 연달아 누르면 계속). 스크롤에 따른 바탕 전환(맨 위 투명 ↔ 유리)은 그대로다
 */
export function setGlassAttr(root: { dataset: Record<string, string | undefined> }, on: boolean, raf: (cb: () => void) => unknown) {
  root.dataset.glassSwitch = ''
  root.dataset.glass = on ? 'on' : 'off'
  // 바뀐 스타일이 한 번 계산된 뒤(다음 프레임) 걷는다 — 바로 걷으면 같은 계산에서 전환이 다시 걸린다
  raf(() => raf(() => delete root.dataset.glassSwitch))
}

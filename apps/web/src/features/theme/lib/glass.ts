/**
 * 유리 효과 켬 · 끔을 <html data-glass> 에 적는다. 바뀐 값의 스타일 계산 동안만 data-glass-switch 를 달아 휴대폰 상단 바의 바탕 전환(0.2초 반투명)을 건너뛴다(styles/layout.css).
 * 크기를 재서(getBoundingClientRect) 그 자리에서 계산시키고 바로 걷는다 — 프레임을 기다리지 않아 연달아 바꿔도 앞 호출의 걷기가 다음 바꿈을 덮지 않는다
 */
export function setGlassAttr(root: { dataset: Record<string, string | undefined>; getBoundingClientRect: () => unknown }, on: boolean) {
  root.dataset.glassSwitch = ''
  root.dataset.glass = on ? 'on' : 'off'
  root.getBoundingClientRect()
  delete root.dataset.glassSwitch
}

// 크기 손잡이를 끄는 끝이 머물 화면 안 — DOM(안전 영역 CSS 값)을 재서 StackBoard 가 쓴다

/** 크기를 바꾸는 위젯 가장자리와 화면 위 · 아래 끝(상태 표시줄 · 내비 바 안쪽) 사이에 남길 거리(px) — 테두리(6) + 변 밖으로 나온 손잡이 누르는 칸(22) */
const HANDLE_ROOM = 28
/**
 * 손잡이가 손에 닿는 화면 안(px) — 끄는 끝은 이 밖으로 가지 않는다. 위는 상단 바(늘 떠 있는 header) 아래부터:
 * 끄는 동안은 위젯이 상단 바 위로 올라오지만 놓으면 그 밑으로 들어가(stack.css 의 data-resizing) 위 손잡이 · 빼기 버튼을 누를 수 없었다
 */
export const reach = () => {
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.cssText = 'position:fixed;visibility:hidden;top:var(--safe-top);bottom:var(--safe-bottom)'
  const r = probe.getBoundingClientRect()
  probe.remove()
  const bar = [...document.querySelectorAll('header')].find((h) => ['sticky', 'fixed'].includes(getComputedStyle(h).position))
  return { top: Math.max(r.top, bar?.getBoundingClientRect().bottom ?? 0) + HANDLE_ROOM, bottom: r.bottom - HANDLE_ROOM }
}

import { useState } from 'react'

/**
 * 모달은 처음 열 때 붙이고, 닫는 애니메이션을 위해 그 뒤로는 붙여 둔다.
 * 열 때마다 key 를 바꿔 새로 그린다 — 적다 만 폼 · 지난번 달이 남지 않게(열 때 초기화하는 effect 대신).
 * load(lazyPreload 의 preload)를 주면 코드를 받은 뒤에 연다 — 받는 중에 그리면 Suspense 가 멈췄다가 300ms 뒤에야 보여서
 * 첫 열기가 0.6초 걸렸다. 받은 뒤에는 lazyPreload 가 멈추지 않고 바로 그린다. 받기에 실패해도 열어 lazy 의 오류 처리로 넘긴다
 */
export function useLazyModal(load?: () => Promise<unknown>) {
  const [state, setState] = useState({ open: false, key: 0 })
  const open = () => setState((s) => ({ open: true, key: s.key + 1 }))
  return {
    open: state.open,
    mounted: state.key > 0,
    key: state.key,
    show: () => (load ? void load().then(open, open) : open()),
    close: () => setState((s) => ({ ...s, open: false })),
  }
}

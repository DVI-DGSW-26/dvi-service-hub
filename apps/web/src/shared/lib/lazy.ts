import { lazy, type ComponentType } from 'react'

/**
 * lazy 에 미리 받기(preload)를 붙인다. 받아 둔 뒤 처음 그릴 때는 기다리지 않고 바로 그린다 —
 * React lazy 는 받아 둔 모듈이어도 처음에는 한 번 멈추고(Suspense), 멈췄던 것을 다시 보이기까지 300ms 를 둔다(첫 열기가 늦던 까닭)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- React lazy 와 같은 제약
export function lazyPreload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  let loaded: { default: T } | undefined
  const preload = () => load().then((m) => (loaded = m))
  const Lazy = lazy(() => {
    const m = loaded
    // 받아 둔 것은 then 을 바로 부르는 thenable 로 — lazy 가 그 자리에서 끝난 것을 보고 멈추지 않는다
    return m ? ({ then: (ok: (v: { default: T }) => void) => ok(m) } as unknown as Promise<{ default: T }>) : preload()
  })
  return Object.assign(Lazy, { preload })
}

/** 첫 화면을 다 그리고 한가할 때 fn — requestIdleCallback 이 없으면(Safari) 2초 뒤 */
export function whenIdle(fn: () => void) {
  if ('requestIdleCallback' in window) requestIdleCallback(fn)
  else setTimeout(fn, 2000)
}

/**
 * 화면 문구(text)가 쓰는 Pretendard 조각(unicode-range)을 load 뒤 한가할 때 미리 받는다 — 처음 보는 글자가 그려질 때에야 받으면
 * 처음 여는 시트가 대체 글꼴로 그려졌다가 줄 높이가 바뀌어 올라오는 도중 줄었다. 글꼴 stylesheet 가 load 전에 붙으니 load 뒤에 부른다
 */
export function preloadFonts(text: string) {
  if (!('fonts' in document)) return
  const chars = [...new Set(text)].join('')
  const run = () => void document.fonts.load(`1em ${getComputedStyle(document.body).fontFamily}`, chars).catch(() => undefined)
  const idle = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 1000))
  if (document.readyState === 'complete') idle()
  else addEventListener('load', idle, { once: true })
}

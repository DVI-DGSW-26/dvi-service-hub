import { startTransition, useEffect, useLayoutEffect, useState } from 'react'
import { PAGES, homeUrl, hrefOf, parse, type Route } from './route'

export { hrefOf } from './route'
export type { Page, Route } from './route'

/** 주소창만 고친다 — 화면은 이미 홈이고, 기록(뒤로 가기)의 그 자리를 바꿔 쓰니 한 칸이 더 생기지 않는다 */
function tidyHome() {
  const url = homeUrl(location)
  if (url) history.replaceState(history.state, '', url)
}

/**
 * 홈에서 홈 링크('#/')를 또 누르면 주소가 '/' → '/#/' 로 바뀌어 기록이 한 칸 쌓이고(tidyHome 이 '/' 로 고쳐 써도 칸은 남는다),
 * 누를 때마다 같은 홈이 뒤로 가기에 쌓였다. 이동은 막고, 전처럼 맨 위로만 올린다. 새 탭으로 열기(Ctrl · Shift 등)는 그대로 둔다
 */
function stayHome(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target instanceof Element ? e.target.closest('a') : null
  if (a?.getAttribute('href') !== hrefOf('home') || parse(location.hash).page !== 'home') return
  e.preventDefault()
  scrollTo({ top: 0, behavior: 'instant' })
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))

  useEffect(() => {
    tidyHome() // 즐겨찾기 · 받은 링크가 '/#/' 인 경우
    const onChange = () => {
      const next = parse(location.hash)
      tidyHome()
      // 새 화면 코드를 받는 동안 빈칸 대신 지금 화면을 둔다 — 받아 두었으면(App 의 미리 받기) 바로 넘어간다
      startTransition(() => setRoute((r) => ({ ...next, dir: PAGES.indexOf(next.page) - PAGES.indexOf(r.page) })))
    }
    addEventListener('hashchange', onChange)
    addEventListener('click', stayHome)
    return () => {
      removeEventListener('hashchange', onChange)
      removeEventListener('click', stayHome)
    }
  }, [])

  // 화면을 옮기면 늘 맨 위부터 — 탭마다 보던 자리를 기억하면 밀어 넘길 때 옆 화면(맨 위)과 달라 화면이 한 번 더 바뀌었다.
  // 처음 열 때(dir 없음)는 브라우저에 맡긴다
  useLayoutEffect(() => {
    if (route.dir !== undefined) scrollTo({ top: 0, behavior: 'instant' })
  }, [route])

  return route
}

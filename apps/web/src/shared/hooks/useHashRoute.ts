import { startTransition, useEffect, useLayoutEffect, useState } from 'react'
import { PAGES, homeUrl, parse, type Route } from './route'

export { hrefOf } from './route'
export type { Page, Route } from './route'

/** 주소창만 고친다 — 화면은 이미 홈이고, 기록(뒤로 가기)의 그 자리를 바꿔 쓰니 한 칸이 더 생기지 않는다 */
function tidyHome() {
  const url = homeUrl(location)
  if (url) history.replaceState(history.state, '', url)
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
    return () => removeEventListener('hashchange', onChange)
  }, [])

  // 화면을 옮기면 늘 맨 위부터 — 탭마다 보던 자리를 기억하면 밀어 넘길 때 옆 화면(맨 위)과 달라 화면이 한 번 더 바뀌었다.
  // 처음 열 때(dir 없음)는 브라우저에 맡긴다
  useLayoutEffect(() => {
    if (route.dir !== undefined) scrollTo({ top: 0, behavior: 'instant' })
  }, [route])

  return route
}

// 해시 주소 읽기 · 쓰기 — 화면(DOM) 없이 도는 부분만 모아 테스트한다 (route.test.ts)

export type Page = 'home' | 'systems' | 'info' | 'account'

export interface Route {
  page: Page
  /** #/info/rules 의 rules 처럼 두 번째 조각 */
  param?: string
  /** 화면을 옮긴 방향 — 탭 순서로 뒤(+) · 앞(-). 처음 열 때는 없다(들어오는 움직임 없이 바로) */
  dir?: number
}

export const PAGES: Page[] = ['home', 'systems', 'info', 'account']

/**
 * 해시 주소(#/systems)로 화면을 고른다. 서버는 해시를 보지 않으므로
 * 미들웨어 · Vercel 설정을 건드리지 않고 새로고침 · 뒤로 가기가 그대로 된다.
 */
export function parse(hash: string): Route {
  const [first, second] = hash.replace(/^#\/?/, '').split('/')
  const page = PAGES.find((p) => p === first) ?? 'home'
  return { page, param: second || undefined }
}

/**
 * 홈의 주소는 '/' 하나다. '#/' · '#' · '#/home' 으로 와도 같은 홈이지만 주소창에는 다르게 남아
 * 사람마다 쓰는 주소가 달라 보였다. 홈인데 # 이 붙어 있으면 떼어 낸 주소를, 아니면 null 을 준다.
 */
export function homeUrl(loc: { href: string; pathname: string; search: string; hash: string }): string | null {
  if (parse(loc.hash).page !== 'home' || !loc.href.includes('#')) return null
  return loc.pathname + loc.search
}

export function hrefOf(page: Page, param?: string) {
  return page === 'home' ? '#/' : `#/${page}${param ? `/${param}` : ''}`
}

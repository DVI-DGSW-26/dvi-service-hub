import { pageLens, pageLensOk } from './pageLens'
import { wallLenses } from './wallLens'

/** 뒤에 배경 그림만 있는 유리 — 홈의 위젯 카드 · 사이드바 */
const WALL = '.widget-board .glass, aside[data-liquid-root]'
/** 뒤로 화면이 지나가는 유리 — 상단 바 · 탭 바 · 펼침 메뉴 */
const PAGE = '.app-bar, .tab-bar, .popover-panel, .hero-glass'

/** 유리 면을 찾아 렌즈를 입힌다. 유리 끄기 · 디비전이면 모두 걷는다 */
export function startLens() {
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return
  const root = document.documentElement
  const page = new Map<HTMLElement, () => void>()
  const wall = new Set<HTMLElement>()
  const pageOk = pageLensOk()
  let walls: ReturnType<typeof wallLenses> | undefined

  /** 더는 렌즈를 쓰지 않는 면(사라짐 · 유리 끄기 · 클래스 바뀜)을 걷는다 */
  const prune = (els: Iterable<HTMLElement>, on: boolean, selector: string, off: (el: HTMLElement) => void) => {
    for (const el of els) if (!on || !el.isConnected || !el.matches(selector)) off(el)
  }
  const scan = () => {
    const on = root.dataset.glass === 'on' && root.dataset.design !== 'dvision'
    const pageOn = on && pageOk
    if (!on || !document.querySelector('.wallpaper')) delete root.dataset.wallLens
    const wallOn = on && !!document.querySelector('.wallpaper:not([data-muted])')
    prune(page.keys(), pageOn, PAGE, (el) => {
      page.get(el)?.()
      page.delete(el)
    })
    prune(wall, wallOn, WALL, (el) => {
      walls?.remove(el)
      wall.delete(el)
    })
    if (pageOn) for (const el of document.querySelectorAll<HTMLElement>(PAGE)) if (!page.has(el)) page.set(el, pageLens(el))
    if (wallOn) scanWall()
  }
  const scanWall = () => {
    // WebGL 은 배경 그림을 처음 쓸 때 만든다
    walls ??= wallLenses()
    for (const el of document.querySelectorAll<HTMLElement>(WALL)) {
      if (wall.has(el)) continue
      wall.add(el)
      walls?.add(el)
    }
    walls?.now()
  }

  // 화면이 바뀌는 프레임에 한 번만 훑는다
  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      scan()
    })
  }
  new MutationObserver(queue).observe(document.body, { subtree: true, childList: true, attributeFilter: ['class', 'data-muted'] })
  new MutationObserver(queue).observe(root, { attributeFilter: ['data-glass', 'data-design', 'data-theme', 'style'] })
  scan()
}

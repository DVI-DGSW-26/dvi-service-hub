import { MAX_BEND, bezelOf, lensMap } from './lens'

/*
 * 뒤로 실제 화면이 지나가는 유리(상단 바 · 탭 바 · 메뉴 · 시트) — 크기에 맞춘 변위 맵을 SVG 필터로 만들어 backdrop-filter 로 건다(styles/glass.css).
 * 맵 그림(feImage)은 뒤가 바뀔 때마다 다시 올라가 넓은 면이 여럿이면 느리다(카드 13장에 한 프레임 50ms) — 카드 · 사이드바는 wallLens.ts 가 맡는다
 */

/** backdrop-filter 의 url() 은 크로미움(크롬 · 엣지 · 안드로이드 앱)만 그린다. 나머지는 흐린 유리 그대로 */
export const pageLensOk = () => /Chrome\/\d/.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a)')

let host: SVGSVGElement | undefined
let seq = 0

function defs() {
  if (host) return host
  host = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  host.setAttribute('aria-hidden', 'true')
  // display: none 이면 필터가 꺼진다
  host.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none'
  document.body.append(host)
  return host
}

/** el 에 렌즈를 입힌다. 돌려주는 함수가 걷는다 */
export function pageLens(el: HTMLElement) {
  const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter')
  filter.id = `lens-${++seq}`
  for (const [k, v] of [['filterUnits', 'userSpaceOnUse'], ['x', '0'], ['y', '0'], ['color-interpolation-filters', 'sRGB']]) filter.setAttribute(k, v)
  defs().append(filter)
  let key = ''
  let map = ''
  let timer = 0

  const resize = () => {
    for (const n of [filter, filter.firstElementChild]) {
      n?.setAttribute('width', String(el.offsetWidth))
      n?.setAttribute('height', String(el.offsetHeight))
    }
  }
  const build = async () => {
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
    const next = `${w} ${h} ${radius}`
    if (!w || !h || next === key) return
    key = next
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    canvas.getContext('2d')?.putImageData(new ImageData(lensMap(w, h, radius), w, h), 0, 0)
    // 맵이 풀린 뒤에 갈아 끼운다 — 먼저 끼우면 한두 프레임 화면이 통째로 밀려 보인다
    // PNG 로 묶는 일은 toBlob 이 화면을 막지 않는 틈에 한다
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
    if (!blob) return
    const img = Object.assign(new Image(), { src: URL.createObjectURL(blob) })
    await img.decode().catch(() => undefined)
    if (key !== next || !filter.isConnected) {
      URL.revokeObjectURL(img.src)
      return
    }
    URL.revokeObjectURL(map)
    map = img.src
    filter.innerHTML = `<feImage href="${img.src}" x="0" y="0" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${2 * MAX_BEND * bezelOf(w, h)}" xChannelSelector="R" yChannelSelector="G"/>`
    resize()
    el.style.setProperty('--lens', `url(#${filter.id})`)
    el.dataset.lens = 'page'
  }
  // 크기가 움직이는 동안은 있던 맵을 늘려 쓰고, 멈추면 다시 그린다
  const ro = new ResizeObserver(() => {
    if (!key) return void build()
    resize()
    clearTimeout(timer)
    timer = window.setTimeout(() => void build(), 120)
  })
  ro.observe(el)
  return () => {
    ro.disconnect()
    clearTimeout(timer)
    filter.remove()
    URL.revokeObjectURL(map)
    el.style.removeProperty('--lens')
    delete el.dataset.lens
  }
}

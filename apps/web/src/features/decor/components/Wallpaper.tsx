import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Decor, DecorPos } from '../hooks/useDecor'
import { panBy, placeStyle } from '../lib/wallpaper'
import { veilFloor } from '../lib/veil'

/** 그림(32×32 로 줄여) 또는 CSS 색(1 칸)을 sRGB 칸들로 — 다른 곳 그림이라 읽지 못하면 null */
function pixels(src: HTMLImageElement | string) {
  const n = typeof src === 'string' ? 1 : 32
  const ctx = Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  if (typeof src === 'string') {
    ctx.fillStyle = src
    ctx.fillRect(0, 0, 1, 1)
  } else ctx.drawImage(src, 0, 0, n, n)
  try {
    return ctx.getImageData(0, 0, n, n).data
  } catch {
    return null
  }
}

/**
 * 홈 배경 그림(위젯 편집의 꾸미기) — 화면에 고정해 깔고 바탕색을 반쯤 덮어 옅게. muted 면(홈 밖) 흐리고 더 덮어 글자를 방해하지 않게(styles/home.css 의 .wallpaper).
 * 흐린 모습은 미리 흐려 둔 겹(.wallpaper-muted)의 투명도로 바꾼다 — 탭을 옆으로 미는 동안 손을 따라 조금씩 바뀌게(useSwipeTabs 가 --wall-muted · --wall-shown 을 쓴다).
 * pagesOff(설정 › 상세에서 다른 화면 배경 끄기)면 홈 밖에서는 투명하게 숨긴다(data-off) — 없애지 않아야 밀면서 서서히 사라진다
 */
export function Wallpaper({ src, pos, muted = false, pagesOff = false }: { src: string; pos: DecorPos; muted?: boolean; pagesOff?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  // 화면이 바뀌면 밀던 동안 적어 둔 값을 걷는다 — 그 값이 새 화면의 값과 같아 걷어도 움직이지 않는다
  useEffect(() => {
    const el = ref.current
    el?.style.removeProperty('--wall-muted')
    el?.style.removeProperty('--wall-shown')
    if (el) delete el.dataset.swiping
  }, [muted, pagesOff])
  // 홈 밖 덮개의 하한(--wall-floor, styles/home.css 의 .wallpaper-muted::after) — 본문이 읽게 뿌리에 적는다. 그림 · 라이트 · 다크 · 디자인 · 강조색이 바뀌면 다시 잰다
  const px = useRef<Uint8ClampedArray | null>(null)
  const floor = () => {
    const root = document.documentElement
    const [bg, text] = ['--color-bg', '--color-muted-wall'].map((v) => pixels(getComputedStyle(root).getPropertyValue(v)))
    root.style.setProperty('--wall-floor', px.current && bg && text ? String(veilFloor(px.current, bg, text)) : '')
  }
  useEffect(() => {
    const watch = new MutationObserver(floor)
    watch.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-design', 'data-accent'] })
    return () => watch.disconnect()
  })
  useEffect(() => () => void document.documentElement.style.removeProperty('--wall-floor'), [])
  // 못 불러온 그림(오프라인 · 지운 주소 등)은 깨진 그림 대신 기본 바탕으로 — 저장해 둔 선택은 그대로 두어 다음에 다시 불러 본다
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) return null
  return (
    <div ref={ref} aria-hidden="true" data-muted={muted || undefined} data-pages-off={pagesOff || undefined} data-off={(muted && pagesOff) || undefined} className="wallpaper">
      <img data-decor="wallpaper" src={src} alt="" style={placeStyle(pos)} onError={() => setFailed(src)} />
      <div className="wallpaper-muted">
        <img
          src={src}
          alt=""
          style={placeStyle(pos)}
          onLoad={(e) => {
            px.current = pixels(e.currentTarget)
            floor()
          }}
        />
      </div>
    </div>
  )
}

/**
 * 꾸미기 그림 위치 조정의 끄는 판 — 화면 어디든 끌면 조정 중인 그림(배경 · 인사 카드, data-decor)이 손을 따라온다. 확대 · 취소 · 완료는 편집 독(EditDock).
 * 그동안 배경이면 위젯을 숨기고, 인사 카드면 다른 위젯을 흐린다(App · styles/home.css 의 [data-adjust])
 */
export function DecorAdjust({ decor }: { decor: Decor }) {
  const drag = useRef<{ id: number; x: number; y: number; from: DecorPos } | null>(null)
  const kind = decor.adjusting
  const pos = kind && decor.pos[kind]

  // Esc 는 취소 — 위젯 편집은 그대로(App 이 위치 조정 중에는 Esc 로 편집을 끝내지 않는다)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && decor.endAdjust(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  if (!kind || !pos) return null

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    const el = document.querySelector<HTMLImageElement>(`[data-decor="${kind}"]`)
    if (d?.id !== e.pointerId || !el?.naturalWidth) return
    // 칸 크기 — scale 은 transform 이라 clientWidth 에 들지 않는다
    const view = { w: el.clientWidth, h: el.clientHeight }
    decor.movePos(panBy(d.from, e.clientX - d.x, e.clientY - d.y, view, { w: el.naturalWidth, h: el.naturalHeight }))
  }
  const onUp = () => void (drag.current = null)

  // 상단 바 · 사이드바 아래, 본문 위
  return <div className="fixed inset-0 z-10 cursor-grab touch-none active:cursor-grabbing" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
}

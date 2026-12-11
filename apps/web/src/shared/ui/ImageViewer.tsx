import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EASE } from '@/shared/constants'
import { useI18n } from '@/shared/i18n'
import { motionOff } from '@/shared/lib'
import { useBackToClose } from './modalBehavior'
import { FIT, clampView, zoomAt, type View } from './zoom'

/** 두 번 눌러 키울 때의 배율 */
const TAP_SCALE = 2.5

/**
 * 그림 크게 보기 — 화면 가득 검은 바탕에 그림 전체를 띄운다. 그림 밖 빈 곳을 누르면 닫힌다. 두 손가락으로 벌리거나 두 번 누르면(마우스는 휠 · 더블클릭) 키우고, 키운 뒤 끌어서 옮긴다.
 * 앱(WebView)은 페이지 확대가 꺼져 있어 직접 받는다. 모달 시트 안에서 열어도 body 에 띄운다 — DOM 으로 시트 안에 있으면 시트의 끌어 내리기 · 스크롤 막기가 손가락을 가져간다
 */
export function ImageViewer({ src, onClose }: { src: string; onClose: () => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  useBackToClose(true, onClose)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const d = ref.current
    const box = boxRef.current
    const img = imgRef.current
    if (!d || !box || !img) return
    d.showModal()

    let v = FIT
    const set = (next: View, animate = false) => {
      v = clampView(next, { w: img.offsetWidth, h: img.offsetHeight }, { w: box.clientWidth, h: box.clientHeight })
      img.style.transition = animate && !motionOff() ? `transform 280ms ${EASE}` : 'none'
      img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`
    }
    // 칸 가운데 기준 좌표
    const at = (e: { clientX: number; clientY: number }) => {
      const r = box.getBoundingClientRect()
      return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
    }

    const pts = new Map<number, { x: number; y: number }>()
    // 누른 자리 — 10px 넘게 움직였으면 누르기가 아니다
    let down = { x: 0, y: 0 }
    let moved = false
    // 이미지 밖 빈 곳을 눌렀다 — 떼면 닫는다. 떼는 이벤트는 setPointerCapture 로 늘 칸(box)에 오니 누를 때 본다
    let onBlank = false
    let lastTap = { t: 0, x: 0, y: 0 }
    const pinch = () => {
      const [a, b] = [...pts.values()]
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
    }

    const onDown = (e: PointerEvent) => {
      box.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, at(e))
      if (pts.size === 1) {
        down = at(e)
        moved = false
        onBlank = e.target !== img
      }
    }
    const onMove = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId)
      if (!prev) return
      const p = at(e)
      if (pts.size === 2) {
        const a = pinch()
        pts.set(e.pointerId, p)
        const b = pinch()
        const z = zoomAt(v, a.d ? (v.s * b.d) / a.d : v.s, a.x, a.y)
        set({ ...z, x: z.x + b.x - a.x, y: z.y + b.y - a.y })
        moved = true
        return
      }
      pts.set(e.pointerId, p)
      moved ||= Math.hypot(p.x - down.x, p.y - down.y) > 10
      if (v.s > 1) set({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y })
    }
    const onUp = (e: PointerEvent) => {
      const p = pts.get(e.pointerId)
      const single = pts.size === 1
      pts.delete(e.pointerId)
      if (!p || !single || moved) return
      if (onBlank) {
        close.current()
        return
      }
      // 두 번 누르기 — 키웠으면 맞춤으로, 아니면 누른 자리를 키운다
      if (e.timeStamp - lastTap.t < 300 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        set(v.s > 1 ? FIT : zoomAt(v, TAP_SCALE, p.x, p.y), true)
        lastTap = { t: 0, x: 0, y: 0 }
      } else lastTap = { t: e.timeStamp, ...p }
    }
    const onCancel = (e: PointerEvent) => void pts.delete(e.pointerId)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = at(e)
      set(zoomAt(v, v.s * Math.exp(-e.deltaY * 0.002), p.x, p.y))
    }
    // 화면을 돌리거나 창 크기가 바뀌면 맞춤으로
    const onResize = () => set(FIT)

    box.addEventListener('pointerdown', onDown)
    box.addEventListener('pointermove', onMove)
    box.addEventListener('pointerup', onUp)
    box.addEventListener('pointercancel', onCancel)
    box.addEventListener('wheel', onWheel, { passive: false })
    addEventListener('resize', onResize)
    return () => {
      box.removeEventListener('pointerdown', onDown)
      box.removeEventListener('pointermove', onMove)
      box.removeEventListener('pointerup', onUp)
      box.removeEventListener('pointercancel', onCancel)
      box.removeEventListener('wheel', onWheel)
      removeEventListener('resize', onResize)
      d.close()
    }
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      aria-label={t.common.viewImage}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-black/90 p-0 backdrop:bg-transparent"
      // Esc: 뒤로 가기 기록까지 정리하며 닫는다. React 이벤트는 포털을 지나 뒤 모달의 onCancel 까지 올라가 같이 닫으니 멈춘다
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }}
    >
      <div ref={boxRef} className="grid size-full touch-none place-items-center overflow-hidden select-none">
        <img ref={imgRef} src={src} alt="" draggable={false} className="max-h-full max-w-full object-contain" />
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.common.close}
        className="absolute top-[max(0.75rem,var(--safe-top))] right-[calc(0.75rem+var(--safe-right))] grid size-11 cursor-pointer place-items-center rounded-full bg-white/15 text-white transition-[background-color,scale] duration-150 hover:bg-white/25 active:scale-90"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </dialog>,
    document.body,
  )
}

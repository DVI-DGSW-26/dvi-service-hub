import { useRef } from 'react'
import { useI18n } from '@/shared/i18n'
import type { StackSize } from '@/shared/widget'
import { STACK_CELLS, nearest } from '../lib/stackLayout'

/** 테두리 손잡이 자리 — 변 한가운데, 테두리 선 위에(누르는 칸 44px) */
const HANDLE = {
  l: 'top-1/2 -left-[22px] -translate-y-1/2 cursor-ew-resize',
  r: 'top-1/2 -right-[22px] -translate-y-1/2 cursor-ew-resize',
  t: 'left-1/2 -top-[22px] -translate-x-1/2 cursor-ns-resize',
  b: 'left-1/2 -bottom-[22px] -translate-x-1/2 cursor-ns-resize',
}
type Side = keyof typeof HANDLE

interface StackFrameProps {
  /** 위젯 이름 — 손잡이의 읽는 이름 */
  name: string
  /** 이 위젯이 그릴 수 있는 크기 */
  sizes: StackSize[]
  current: StackSize
  /** 한 칸(+ 간격) 폭(px) */
  cell: () => number
  /** top 은 위 손잡이로 바꿨는지 — 위젯은 위에서부터 쌓여 늘면 아래로 자라므로, 판이 아래 가장자리를 제자리에 둔다 */
  onResize: (size: StackSize, top: boolean) => void
}

/** 고른 위젯 위 — 테두리 · 그릴 수 있는 크기 쪽 변 손잡이. 테두리는 위젯에 붙어 있어 크기와 함께 바뀐다(styles/widgets/stack.css 의 stack-frame) */
export function StackFrame({ name, sizes, current, cell, onResize }: StackFrameProps) {
  const { t, f } = useI18n()
  const resizing = useRef<{ x: number; y: number; from: StackSize; to: StackSize } | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  /** 끄는 변의 테두리를 손 위치까지 당긴다(px, 바깥이 +) — 크기는 반 칸마다 바뀌지만 테두리는 손을 놓치지 않는다. 끝 크기 너머로는 고무줄처럼 조금만 */
  const pull = (side: Side, px: number | null) => {
    const el = frame.current
    if (!el) return
    if (px === null) {
      delete el.dataset.pulling
      el.style.removeProperty(`--pull-${side}`)
      return
    }
    const half = cell() / 2
    const over = Math.max(0, Math.abs(px) - half)
    el.dataset.pulling = ''
    el.style.setProperty(`--pull-${side}`, `${Math.sign(px) * (Math.min(Math.abs(px), half) + over / 4)}px`)
  }
  const widths = new Set(sizes.map((s) => STACK_CELLS[s][0]))
  const heights = new Set(sizes.map((s) => STACK_CELLS[s][1]))
  const sides = [...(heights.size > 1 ? (['t', 'b'] as const) : []), ...(widths.size > 1 ? (['l', 'r'] as const) : [])]
  /** from 에서 그 쪽 칸 수를 n 만큼 늘린(줄인) 크기 */
  const by = (side: Side, n: number, from: StackSize) => {
    const [w, h] = STACK_CELLS[from]
    const across = side === 'l' || side === 'r'
    const clamp = (v: number) => Math.min(4, Math.max(1, v))
    return nearest(sizes, across ? clamp(w + n) : w, across ? h : clamp(h + n), across)
  }
  return (
    <div ref={frame} className="stack-frame @container absolute z-10 animate-materialize rounded-[30px] border-2 border-accent dv:rounded-[1.125rem] dv:border-brand">
      {sides.map((side) => (
        <button
          key={side}
          type="button"
          aria-label={f(t.widgets.resizeStack, { name, size: t.widgets.stackSize[current] })}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            resizing.current = { x: e.clientX, y: e.clientY, from: current, to: current }
          }}
          onPointerMove={(e) => {
            const r = resizing.current
            if (!r) return
            // 바깥으로 끈 거리 — 반 칸을 넘으면 다음 칸
            const o = { l: r.x - e.clientX, r: e.clientX - r.x, t: r.y - e.clientY, b: e.clientY - r.y }[side]
            const next = by(side, Math.round(o / cell()), r.from)
            if (next !== r.to) {
              r.to = next
              onResize(next, side === 't')
            }
            const k = side === 'l' || side === 'r' ? 0 : 1
            pull(side, o - (STACK_CELLS[r.to][k] - STACK_CELLS[r.from][k]) * cell())
          }}
          onPointerUp={() => {
            resizing.current = null
            pull(side, null)
          }}
          onPointerCancel={() => {
            resizing.current = null
            pull(side, null)
          }}
          // 키보드(Enter · Space)로 누르면 한 단계 — 오른쪽 · 아래는 늘리고 왼쪽 · 위는 줄인다. 손으로 누르기만 한 것(detail > 0)은 끄기의 일부라 그냥 둔다
          onClick={(e) => e.detail === 0 && onResize(by(side, side === 'r' || side === 'b' ? 1 : -1, current), side === 't')}
          className={`absolute grid size-11 touch-none place-items-center ${HANDLE[side]}`}
        >
          <span className="size-3.5 rounded-full border-2 border-accent bg-bg shadow-[0_1px_4px_oklch(0_0_0/0.3)]" />
        </button>
      ))}
      {/* 지금 크기 — 칸 수로. 끄는 동안 칸을 넘을 때마다 바뀐다. 위젯 제목을 가리지 않게 테두리 아래 손잡이 밖에,
          한 칸 폭(1×1 · 1×2)이면 이름 없이 칸 수만 — 이름까지 넣으면 위젯보다 넓다 */}
      <span className="pointer-events-none absolute top-[calc(100%+1.75rem)] left-1/2 -translate-x-1/2 rounded-full bg-accent-fill px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white tabular-nums shadow-[0_2px_6px_oklch(0_0_0/0.2)]">
        <span className="@max-[7rem]:hidden">{t.widgets.stackSize[current]}</span>
        <span className="hidden @max-[7rem]:inline">{STACK_CELLS[current].join('×')}</span>
      </span>
    </div>
  )
}

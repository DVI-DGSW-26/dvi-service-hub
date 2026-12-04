import { useRef, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import type { StackSize } from '@/shared/widget'
import { STACK_CELLS, nearest } from '../lib/stackLayout'

/**
 * 테두리 손잡이 자리 — 변 한가운데(누르는 칸 44px). 위 · 아래는 테두리 선 위에, 좌우는 선 안쪽에:
 * 넓은 위젯의 좌우 선은 화면 끝 10px 안이라 안드로이드 제스처 탐색의 '뒤로' 쓸기(끝에서 30dp 남짓)가 손을 가져가 끌 수 없었다 — 가운데를 끝에서 40px 쯤에
 */
const HANDLE = {
  l: 'top-1/2 left-2 -translate-y-1/2 cursor-ew-resize',
  r: 'top-1/2 right-2 -translate-y-1/2 cursor-ew-resize',
  t: 'left-1/2 -top-[22px] -translate-x-1/2 cursor-ns-resize',
  b: 'left-1/2 -bottom-[22px] -translate-x-1/2 cursor-ns-resize',
}
export type Side = keyof typeof HANDLE
/** 칸 사이 간격(px) — styles/widgets/stack.css 의 판 gap */
const GAP = 16

interface StackFrameProps {
  /** 위젯 이름 — 손잡이의 읽는 이름 */
  name: string
  /** 이 위젯이 그릴 수 있는 크기 */
  sizes: StackSize[]
  current: StackSize
  /** 한 칸(+ 간격) 폭(px) */
  cell: () => number
  /** 끄는 동안 놓으면 될 크기가 바뀌었다 — 판이 위젯을 그 크기 모양으로 그린다(칸 수는 놓을 때만) */
  onPreview: (size: StackSize) => void
  /** 놓았다(키보드면 한 단계) — 칸 수로 정한 크기와 끈 변. 판이 그 크기로 칸을 다시 놓고 끈 모양에서 이어 내려앉힌다 */
  onResize: (size: StackSize, side: Side) => void
}

/**
 * 고른 위젯 위 — 테두리 · 그릴 수 있는 크기 쪽 변 손잡이. 테두리는 위젯 본체 안에 있어 본체와 한 몸으로 움직인다.
 * 끄는 동안은 본체(칸)가 손을 따라 늘고 준다 — 칸 수는 놓을 때만 정하고, 그동안 이웃은 그대로다. 크기 표시와 위젯 모양은 반 칸마다 놓으면 될 크기로 바뀐다
 */
export function StackFrame({ name, sizes, current, cell, onPreview, onResize }: StackFrameProps) {
  const { t, f } = useI18n()
  const resizing = useRef<{ x: number; y: number; w: number; h: number; to: StackSize; node: HTMLElement } | null>(null)
  // 끄는 동안 손 위치로 정해질 크기 — 놓기 전까지는 표시만
  const [preview, setPreview] = useState<StackSize | null>(null)
  const shown = preview ?? current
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
  const end = (side: Side, to: StackSize) => {
    delete resizing.current?.node.dataset.resizing
    resizing.current = null
    setPreview(null)
    onResize(to, side)
  }
  return (
    <div className="stack-frame @container absolute -inset-1.5 z-10 animate-materialize rounded-[30px] border-2 border-accent dv:rounded-[1.125rem] dv:border-brand">
      {sides.map((side) => (
        <button
          key={side}
          type="button"
          aria-label={f(t.widgets.resizeStack, { name, size: t.widgets.stackSize[current] })}
          onPointerDown={(e) => {
            const node = e.currentTarget.closest<HTMLElement>('[data-type]')
            if (!node) return
            e.currentTarget.setPointerCapture(e.pointerId)
            // 내려앉는 중이면 끝 모양으로 — 그 자리에서 다시 잡는다
            for (const a of node.getAnimations()) a.finish()
            resizing.current = { x: e.clientX, y: e.clientY, w: node.offsetWidth, h: node.offsetHeight, to: current, node }
            // 끄는 동안은 상단바보다도 위로(styles/widgets/stack.css)
            node.dataset.resizing = ''
            // 칸에서 떼어 지금 크기 그대로 — 끄는 쪽만 손을 따라 바꾼다(칸에 늘이기를 풀면 다른 쪽은 내용 크기로 줄어든다)
            Object.assign(node.style, { alignSelf: 'start', justifySelf: 'start', width: `${node.offsetWidth}px`, height: `${node.offsetHeight}px` })
          }}
          onPointerMove={(e) => {
            const r = resizing.current
            if (!r) return
            const across = side === 'l' || side === 'r'
            const k = across ? 0 : 1
            const c = cell()
            // 바깥으로 끈 거리 — 칸 수는 반 칸을 넘을 때마다(표시 · 진동), 본체는 손 그대로
            const o = { l: r.x - e.clientX, r: e.clientX - r.x, t: r.y - e.clientY, b: e.clientY - r.y }[side]
            const next = by(side, Math.round(o / c), current)
            if (next !== r.to) {
              r.to = next
              setPreview(next)
              onPreview(next)
              if ('vibrate' in navigator) navigator.vibrate(8)
            }
            // 그릴 수 있는 가장 작은 · 큰 칸 너머로는 고무줄처럼 1/4 만
            const cells = sizes.map((s) => STACK_CELLS[s][k])
            const [lo, hi] = [Math.min(...cells) * c - GAP, Math.max(...cells) * c - GAP]
            const start = across ? r.w : r.h
            const want = start + o
            const len = want < lo ? lo - (lo - want) / 4 : want > hi ? hi + (want - hi) / 4 : want
            const { style } = r.node
            style.setProperty(across ? 'width' : 'height', `${len}px`)
            // 위 · 왼쪽 변은 반대쪽 변을 제자리에 두고 그쪽으로 자란다
            if (side === 't') style.translate = `0 ${start - len}px`
            if (side === 'l') style.translate = `${start - len}px 0`
          }}
          onPointerUp={() => resizing.current && end(side, resizing.current.to)}
          // 시스템이 손을 가져가면(스크롤 등) 처음 크기로 내려앉는다
          onPointerCancel={() => resizing.current && end(side, current)}
          onLostPointerCapture={() => resizing.current && end(side, resizing.current.to)}
          // 키보드(Enter · Space)로 누르면 한 단계 — 오른쪽 · 아래는 늘리고 왼쪽 · 위는 줄인다. 손으로 누르기만 한 것(detail > 0)은 끄기의 일부라 그냥 둔다
          onClick={(e) => e.detail === 0 && onResize(by(side, side === 'r' || side === 'b' ? 1 : -1, current), side)}
          className={`absolute grid size-11 touch-none place-items-center ${HANDLE[side]}`}
        >
          <span className="size-3.5 rounded-full border-2 border-accent bg-bg shadow-[0_1px_4px_oklch(0_0_0/0.3)]" />
        </button>
      ))}
      {/* 크기 — 칸 수로. 끄는 동안 반 칸을 넘을 때마다 놓으면 될 크기로 바뀐다. 위젯 안 가운데 조금 아래에 — 테두리 밖에 두면 아래 위젯의 제목을 덮었고,
          가운데 높이의 좌우 손잡이 점과도 겹치지 않게 한 줄 내린다. 한 칸 폭(1×1 · 1×2)이면 이름 없이 칸 수만 — 이름까지 넣으면 위젯보다 넓다 */}
      <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-3 rounded-full bg-accent-fill px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white tabular-nums shadow-[0_2px_6px_oklch(0_0_0/0.2)]">
        <span className="@max-[7rem]:hidden">{t.widgets.stackSize[shown]}</span>
        <span className="hidden @max-[7rem]:inline">{STACK_CELLS[shown].join('×')}</span>
      </span>
    </div>
  )
}

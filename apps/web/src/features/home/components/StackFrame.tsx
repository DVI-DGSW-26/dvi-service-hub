import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useI18n } from '@/shared/i18n'
import type { StackSize } from '@/shared/widget'
import { STACK_CELLS, stepSize } from '../lib/stackLayout'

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
  /** 한 칸(+ 간격)의 [폭, 높이](px) — 넓은 화면(태블릿 · 휴대폰 가로)은 칸 높이가 폭보다 낮다(styles/widgets/stack.css) */
  cell: () => [number, number]
  /** 끄는 동안 놓으면 될 크기가 바뀌었다 — 판이 위젯을 그 크기 모양으로 그린다(칸 수는 놓을 때만) */
  onPreview: (size: StackSize) => void
  /** 놓았다(키보드면 한 단계) — 칸 수로 정한 크기와 끈 변. 판이 그 크기로 칸을 다시 놓는다 */
  onResize: (size: StackSize, side: Side) => void
}

/**
 * 고른 위젯 위 — 테두리 · 그릴 수 있는 크기 쪽 변 손잡이. 테두리는 위젯 본체 안에 있어 본체와 한 몸으로 움직인다.
 * 끄는 동안은 본체가 반 칸을 넘을 때마다 놓으면 될 크기의 칸 크기로 바로 바뀐다(위젯 모양 · 크기 표시도 함께) — 칸 사이 크기로는 그리지 않는다.
 * 칸 자리는 놓을 때만 정하고, 그동안 이웃은 그대로다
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
            const [cw, ch] = cell()
            const c = side === 'l' || side === 'r' ? cw : ch
            // 바깥으로 끈 거리 — 반 칸을 넘을 때마다 다음 크기로(표시 · 진동)
            const o = { l: r.x - e.clientX, r: e.clientX - r.x, t: r.y - e.clientY, b: e.clientY - r.y }[side]
            const next = stepSize(sizes, current, side, Math.round(o / c))
            if (next === r.to) return
            r.to = next
            // 모양과 칸 크기를 같은 장면에 — 한 장이라도 옛 모양이 새 칸 크기로 그려지면 내용이 눌려 겹친다
            flushSync(() => {
              setPreview(next)
              onPreview(next)
            })
            if ('vibrate' in navigator) navigator.vibrate(8)
            // 본체는 손을 따라 늘지 않고 그 크기의 칸 크기로 바로 바뀐다(One UI · Launcher3 처럼). 가로를 끌어 세로 칸 수가 바뀌는 크기(3×2 등)면 세로도 함께
            const [w, h] = [STACK_CELLS[next][0] * cw - GAP, STACK_CELLS[next][1] * ch - GAP]
            // 위 · 왼쪽 변은 반대쪽 변을 제자리에 두고 그쪽으로 자란다
            Object.assign(r.node.style, { width: `${w}px`, height: `${h}px`, translate: `${side === 'l' ? r.w - w : 0}px ${side === 't' ? r.h - h : 0}px` })
          }}
          onPointerUp={() => resizing.current && end(side, resizing.current.to)}
          // 시스템이 손을 가져가면(스크롤 등) 처음 크기로 내려앉는다
          onPointerCancel={() => resizing.current && end(side, current)}
          onLostPointerCapture={() => resizing.current && end(side, resizing.current.to)}
          // 키보드(Enter · Space)로 누르면 한 단계 — 오른쪽 · 아래는 늘리고 왼쪽 · 위는 줄인다. 손으로 누르기만 한 것(detail > 0)은 끄기의 일부라 그냥 둔다
          onClick={(e) => e.detail === 0 && onResize(stepSize(sizes, current, side, side === 'r' || side === 'b' ? 1 : -1), side)}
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

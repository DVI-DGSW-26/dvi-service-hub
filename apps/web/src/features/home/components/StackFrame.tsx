import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useMedia } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import type { StackSize } from '@/shared/widget'
import { STACK_CELLS, stepSize, stretch } from '../lib/stackLayout'
import { SHEET_IN } from '@/shared/constants'
import { fit, reach } from '../lib/reach'
import { haptic, motionOff } from '@/shared/lib'

/**
 * 테두리 손잡이 자리 — 변 한가운데(누르는 칸 44px). 위 · 아래는 테두리 선 위에, 오른쪽은 선 안쪽에:
 * 넓은 위젯의 오른쪽 선은 화면 끝 10px 안이라 안드로이드 제스처 탐색의 '뒤로' 쓸기(끝에서 30dp 남짓)가 손을 가져가 끌 수 없었다 — 가운데를 끝에서 40px 쯤에.
 * 왼쪽 손잡이는 없다 — 판은 순서대로 흘려 놓아(grid auto-flow) 위젯의 왼쪽 끝은 앞 위젯들이 정해, 오른쪽 끝을 붙든 채 크기를 바꿀 수 있는 경우가 없었다(늘 저항만)
 */
const HANDLE = {
  r: 'top-1/2 right-2 -translate-y-1/2 cursor-ew-resize',
  t: 'left-1/2 -top-[22px] -translate-x-1/2 cursor-ns-resize',
  b: 'left-1/2 -bottom-[22px] -translate-x-1/2 cursor-ns-resize',
}
export type Side = keyof typeof HANDLE
const SIDE_PROP = { r: 'right', t: 'top', b: 'bottom' } as const
/** 손잡이의 화살표 키 — 화살표 쪽으로 그 끝을 한 단계 옮긴다(1 늘리기 · -1 줄이기). 다른 축의 화살표는 받지 않는다 */
const ARROWS: Record<Side, Partial<Record<string, 1 | -1>>> = { r: { ArrowRight: 1, ArrowLeft: -1 }, t: { ArrowUp: 1, ArrowDown: -1 }, b: { ArrowDown: 1, ArrowUp: -1 } }
/** 손잡이마다 들어가는 쪽 — 하나도 없으면 숨긴다 */
interface Ways {
  grow: boolean
  shrink: boolean
}
const usable = (w: Ways | undefined) => w !== undefined && (w.grow || w.shrink)

interface StackFrameProps {
  /** 위젯 이름 — 손잡이의 읽는 이름 */
  name: string
  /** 이 위젯이 그릴 수 있는 크기 */
  sizes: StackSize[]
  /** 지금 크기 — 끄는 동안은 판이 미리 놓은 크기(StackBoard 의 look)라 크기 표시 · 읽는 이름도 그것을 따른다 */
  current: StackSize
  /** 한 칸(+ 간격)의 [폭, 높이](px) — 넓은 화면(태블릿 · 휴대폰 가로)은 칸 높이가 폭보다 낮다(styles/widgets/stack.css) */
  cell: () => [number, number]
  /** 끄는 동안 놓으면 될 크기가 바뀌었다(들어가는 크기만, lib/reach.ts 의 fit) — 판이 위젯을 그 크기의 칸으로 다시 놓고 이웃을 비킨다(저장은 놓을 때만) */
  onPreview: (size: StackSize, side: Side) => void
  /** 놓았다(키보드면 한 단계) — 칸 수로 정한 크기와 끈 변. 판이 그 크기로 칸을 다시 놓는다 */
  onResize: (size: StackSize, side: Side) => void
  /** 판 배치(위젯 순서 · 저장한 크기) — 바뀌면 손잡이를 다시 잰다 */
  arrangement: string
}

/**
 * 고른 위젯 위 — 테두리 · 그릴 수 있는 크기 쪽 변 손잡이. 테두리는 위젯 본체 안에 있어 본체와 한 몸으로 움직인다.
 * 끄는 동안은 반 칸을 넘을 때마다 판이 위젯을 그 크기의 칸으로 다시 놓는다(onPreview) — 칸 사이 크기로는 그리지 않고,
 * 이웃도 그때 같이 밀려 내려가거나 올라와 빈칸을 채운다(One UI · iOS 홈 화면처럼). 저장은 놓을 때만
 */
export function StackFrame({ name, sizes, current, cell, onPreview, onResize, arrangement }: StackFrameProps) {
  const { t, f } = useI18n()
  // from 은 끄기 시작할 때의 크기 — 칸 수는 늘 여기서 센다(current 는 끄는 동안 바뀐다). k 는 마지막으로 고른 칸 수, view 는 끄기 시작에 잰 손 닿는 화면 안
  const resizing = useRef<{ x: number; y: number; from: StackSize; to: StackSize; k: number; node: HTMLElement; view: ReturnType<typeof reach> } | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const back = useRef<Animation | null>(null)
  /**
   * 막힌 손잡이(1~4 칸 끝 · 화면 끝 · 들어갈 자리 없음)를 더 끌면 테두리의 그 변만 고무줄처럼 조금 따라오다 멈춘다 — 크기는 그대로, 반대쪽은 움직이지 않는다.
   * px 는 바깥쪽이 양수. 끄는 동안은 손을 바로 따르고, 놓으면(release) 시트와 같은 시간 · 곡선으로 제자리에 돌아간다 — 돌아가는 중에 다시 끌면 멈추고 손을 따른다
   */
  const band = (side: Side, px: number, release = false) => {
    const node = frame.current
    if (!node) return
    const style = node.style
    back.current?.cancel()
    const [prop, from] = [SIDE_PROP[side], style[SIDE_PROP[side]]]
    style[prop] = px ? `calc(-0.375rem - ${px}px)` : ''
    if (release && from && !motionOff()) back.current = node.animate([{ [prop]: from }, { [prop]: 'calc(-0.375rem - 0px)' }], { duration: SHEET_IN.ms, easing: SHEET_IN.ease })
  }
  const widths = new Set(sizes.map((s) => STACK_CELLS[s][0]))
  const heights = new Set(sizes.map((s) => STACK_CELLS[s][1]))
  const all: Side[] = [...(heights.size > 1 ? (['t', 'b'] as const) : []), ...(widths.size > 1 ? (['r'] as const) : [])]
  // 지금 크기 · 자리에서 어느 쪽으로도 바꿀 수 없는 손잡이는 숨긴다 — 누를 수 있는데 늘 저항만 보이면 '왜 안 되지?'다.
  // 쪽마다 들어가는지는 어느 스크롤에서든 본다(lib/reach.ts 의 fit) — 화살표 · Enter 도 같이 고르고, 읽는 이름도 이것으로 쓸 수 있는 키를 알린다
  const [ways, setWays] = useState<Partial<Record<Side, Ways>>>(() => Object.fromEntries(all.map((side) => [side, { grow: true, shrink: true }])))
  const sides = all.filter((side) => usable(ways[side]))
  /** 손잡이 side 로 d 쪽(1 늘리기 · -1 줄이기) 어느 스크롤에서든 들어가는 다음 크기와 그 스크롤 범위 — 없으면 undefined */
  const step = (node: HTMLElement, side: Side, d: 1 | -1) =>
    fit(node, side, [d, 2 * d, 3 * d].map((n) => stepSize(sizes, current, side, n)).filter((s) => s !== current))
  const handles = useRef<Partial<Record<Side, HTMLButtonElement | null>>>({})
  // 초점이 있던 손잡이가 숨는지 — 숨으면 그린 뒤 초점을 옮긴다
  const lost = useRef(false)
  const measure = () => {
    const node = frame.current?.closest<HTMLElement>('[data-type]')
    if (!node || resizing.current) return
    const next: Partial<Record<Side, Ways>> = Object.fromEntries(all.map((side) => [side, { grow: !!step(node, side, 1), shrink: !!step(node, side, -1) }]))
    lost.current = sides.some((side) => handles.current[side] === document.activeElement && !usable(next[side]))
    setWays(next)
  }
  // 초점이 사라지지 않게 — 남은 첫 손잡이(위 · 아래가 오른쪽보다 앞이라 같은 축이 먼저), 없으면 위젯(편집 중 초점을 받는 칸)으로
  useLayoutEffect(() => {
    if (!lost.current) return
    lost.current = false
    ;(handles.current[sides[0]] ?? frame.current?.closest<HTMLElement>('[data-type]'))?.focus()
  })
  // 고를 때, 그리고 판 배치가 바뀌면(크기를 바꿈 · 위젯이 들고 남 · 화면을 돌림) 다시 잰다. 끄는 동안은 재지 않는다(잡은 손잡이가 사라지지 않게).
  // 판이 다 놓인 뒤에 잰다 — 이 렌더는 판이 크기를 바꾸는 중(StackBoard 의 reflow)이라 붙든 빈 자리 · 문서 높이가 남아 있다. 이 일이 끝나면 그리기 전에 잰다
  const portrait = useMedia('(orientation: portrait)')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- measure 는 그 렌더의 크기로 잰다
  useLayoutEffect(() => queueMicrotask(() => flushSync(measure)), [arrangement, portrait])
  const end = (side: Side, to: StackSize) => {
    band(side, 0, true)
    delete resizing.current?.node.dataset.resizing
    resizing.current = null
    onResize(to, side)
  }
  /**
   * 키보드 — ds 쪽을 차례로 보고 처음 들어가는 크기로 한 단계. 없으면 그대로.
   * 그 크기가 되는 가장 가까운 스크롤로 먼저 간다 — 지금 스크롤에서 되면 바로 바꾼다. 안 되면(위로 키우면 위 끝이 상단 바 밑, 맨 위에서 위 손잡이로 줄이기 등)
   * 손이 없으니 화면 전체를 그 스크롤로 옮기고, 다 옮긴 뒤(scrollend) 바꾼다 — 한 틀에 같이 하면 옮긴 것이 보이지 않아 잡지 않은 끝이 움직여 보였다.
   * 바꾸는 동안 붙들 끝은 옮긴 화면에서 그대로, 손잡이 · 빼기 버튼(끄는 끝)은 손 닿는 화면 안에 남는다. 옮기는 동안 누른 키는 버린다
   */
  const moving = useRef(false)
  const press = (button: HTMLElement, side: Side, ds: (1 | -1)[]) => {
    const node = button.closest<HTMLElement>('[data-type]')
    const next = node && !moving.current ? ds.map((d) => step(node, side, d)).find(Boolean) : undefined
    if (!next) return
    const top = Math.min(Math.max(scrollY, next.range[0]), next.range[1])
    if (Math.abs(top - scrollY) < 1) {
      onResize(next.size, side)
      return
    }
    moving.current = true
    let timer = 0
    const done = () => {
      clearTimeout(timer)
      removeEventListener('scroll', quiet)
      removeEventListener('scrollend', done)
      moving.current = false
      // 옮기는 동안 고르기가 풀렸으면(Esc · 편집 끝) 바꾸지 않는다
      if (frame.current) onResize(next.size, side)
    }
    // scrollend 를 보내지 않는 브라우저(옛 Safari 등)는 스크롤이 150ms 멈추면 다 옮긴 것으로 본다 — 없으면 moving 이 남아 키가 듣지 않았다
    const quiet = () => {
      clearTimeout(timer)
      timer = window.setTimeout(done, 150)
    }
    addEventListener('scroll', quiet)
    addEventListener('scrollend', done)
    quiet()
    scrollTo({ top, behavior: motionOff() ? 'instant' : 'smooth' })
  }
  return (
    // 테두리 층은 누름을 받지 않는다(손잡이만) — 위젯을 덮어 그 위젯의 빼기 버튼이 눌리지 않았다. 위젯 안을 누르면 판이 받는다(고르기 끄기 · 길게 눌러 옮기기)
    <div ref={frame} className="stack-frame @container pointer-events-none absolute -inset-1.5 z-10 animate-materialize rounded-[30px] border-2 border-accent dv:rounded-[1.125rem] dv:border-brand">
      {sides.map((side) => (
        <button
          key={side}
          ref={(el) => {
            handles.current[side] = el
          }}
          type="button"
          aria-label={[f(t.widgets.resizeStack, { name, size: t.widgets.stackSize[current] }), ways[side]?.grow && t.widgets.resizeKeys[side].grow, ways[side]?.shrink && t.widgets.resizeKeys[side].shrink, t.widgets.resizeEnter]
            .filter(Boolean)
            .join(' ')}
          onPointerDown={(e) => {
            const node = e.currentTarget.closest<HTMLElement>('[data-type]')
            // 둘째 손가락은 끄기를 새로 시작하지 않는다(StackBoard 의 outside 와 같다)
            if (!node || !e.isPrimary) return
            e.currentTarget.setPointerCapture(e.pointerId)
            // 내려앉는 중이면 끝 모양으로 — 그 자리에서 다시 잡는다
            for (const a of node.getAnimations()) a.finish()
            resizing.current = { x: e.clientX, y: e.clientY, from: current, to: current, k: 0, node, view: reach() }
            // 끄는 동안은 상단바보다도 위로(styles/widgets/stack.css)
            node.dataset.resizing = ''
          }}
          onPointerMove={(e) => {
            const r = resizing.current
            if (!r || !e.isPrimary) return
            const axis = side === 'r' ? 0 : 1
            const c = cell()[axis]
            // 바깥으로 끈 거리 — 반 칸을 넘을 때마다 다음 크기로(표시 · 진동)
            const o = { r: e.clientX - r.x, t: r.y - e.clientY, b: e.clientY - r.y }[side]
            // 판은 손을 따라 늘이지 않고 그 크기의 칸으로 바로 다시 놓는다 — 크기 표시도 그 렌더에서 같이 바뀐다(current).
            // 빠르게 쓸어 몇 단계를 건너뛰었는데 그 크기가 막히면 처음 크기 쪽으로 한 단계씩 돌아오며 들어가는 크기를 고른다(lib/reach.ts 의 fit)
            // 칸 수(k)가 그대로면 고를 것도 그대로다 — 막힌 동안 움직일 때마다 판을 다시 재지 않는다
            const k = Math.round(o / c)
            if (k !== r.k) {
              r.k = k
              const want = Array.from({ length: Math.abs(k) }, (_, j) => stepSize(sizes, r.from, side, k - j * Math.sign(k)))
              const next = want[0] === r.to ? r.to : (fit(r.node, side, want, { at: scrollY, view: r.view })?.size ?? r.from)
              if (next !== r.to) {
                onPreview(next, side)
                r.to = next
                haptic(8)
              }
            }
            // 크기가 손을 따라오지 못한 만큼(반 칸 넘게) — 그 변만 고무줄로
            const left = o - (STACK_CELLS[r.to][axis] - STACK_CELLS[r.from][axis]) * c
            band(side, Math.sign(left) * stretch(Math.abs(left) - c / 2))
          }}
          onPointerUp={(e) => e.isPrimary && resizing.current && end(side, resizing.current.to)}
          // 시스템이 손을 가져가면(스크롤 등) 처음 크기로 내려앉는다
          onPointerCancel={(e) => e.isPrimary && resizing.current && end(side, resizing.current.from)}
          onLostPointerCapture={() => resizing.current && end(side, resizing.current.to)}
          // 화살표는 그 쪽으로 그 끝을 한 단계 옮긴다(오른쪽 손잡이: → 넓히기 · ← 좁히기, 위 손잡이: ↑ 늘리기 · ↓ 줄이기, 아래 손잡이: ↓ 늘리기 · ↑ 줄이기)
          onKeyDown={(e) => {
            const d = ARROWS[side][e.key]
            if (!d) return
            e.preventDefault()
            press(e.currentTarget, side, [d])
          }}
          // Enter · Space 는 늘릴 수 있으면 늘리고 안 되면 줄인다 — 누를 수 있는 손잡이가 늘 무엇이든 한다. 손으로 누르기만 한 것(detail > 0)은 끄기의 일부라 그냥 둔다
          onClick={(e) => {
            if (!e.detail) press(e.currentTarget, side, [1, -1])
          }}
          className={`pointer-events-auto absolute grid size-11 touch-none place-items-center ${HANDLE[side]}`}
        >
          <span className="size-3.5 rounded-full border-2 border-accent bg-bg shadow-[0_1px_4px_oklch(0_0_0/0.3)]" />
        </button>
      ))}
      {/* 크기 — 칸 수로. 끄는 동안 반 칸을 넘을 때마다 놓으면 될 크기로 바뀐다. 위젯 안 가운데 조금 아래에 — 테두리 밖에 두면 아래 위젯의 제목을 덮었고,
          가운데 높이의 오른쪽 손잡이 점과도 겹치지 않게 한 줄 내린다. 한 칸 폭(1×1 · 1×2)이면 이름 없이 칸 수만 — 이름까지 넣으면 위젯보다 넓다 */}
      {/* 바뀐 크기를 화면 낭독기가 읽게(role=status) — 초점이 있는 손잡이의 이름이 바뀌는 것만으로는 읽지 않는 낭독기가 많다. 한 칸 폭이라 칸 수만 보여도 읽는 것은 이름까지 */}
      <span role="status" className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-3 rounded-full bg-accent-fill px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white tabular-nums shadow-[0_2px_6px_oklch(0_0_0/0.2)]">
        <span className="@max-[7rem]:sr-only">{t.widgets.stackSize[current]}</span>
        <span aria-hidden className="hidden @max-[7rem]:inline">
          {STACK_CELLS[current].join('×')}
        </span>
      </span>
    </div>
  )
}

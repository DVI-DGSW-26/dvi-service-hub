import { useId, type ReactNode } from 'react'

interface SliderProps {
  label: string
  hint: string
  /** 0~100 */
  value: number
  onChange: (v: number) => void
  defaultValue: number
  /** 화면 낭독기가 읽을 값(예: '45%') */
  valueText: string
  /** 양 끝 이름 — 어느 쪽으로 끌면 무엇이 되는지 */
  ends: string[]
  resetLabel: string
  /** 쓸 수 없을 때 — 막대를 끄고 이유(와 갈 길)를 대신 보여 준다 */
  off?: ReactNode
}

/**
 * 끄는 동안 결과가 보이게 — 막대를 품은 면(시트 · 메뉴 · 카드)을 막대만 남기고 거의 투명하게 하고, 시트 뒤 덮개도 걷는다(styles/glass.css 의 [data-peek]).
 * 휴대폰 제어 센터의 밝기 막대처럼 손을 떼면 돌아온다. 키보드로 조절할 때는 하지 않는다(누름으로만 시작)
 */
function peek(input: HTMLInputElement) {
  const scope = input.closest<HTMLElement>('dialog, .popover-panel, .glass')
  const keep = input.closest<HTMLElement>('[data-slider-track]')
  if (!scope || !keep) return
  const root = document.documentElement
  // 같은 면에 남은 표시는 지운다 — 앞 막대를 놓고 250ms 안에 다른 막대를 잡으면 앞 막대의 표시가 남아 다음부터 막대 둘이 함께 남았다
  const clearKeep = () => scope.querySelectorAll<HTMLElement>('[data-peek-keep]').forEach((n) => delete n.dataset.peekKeep)
  clearKeep()
  keep.dataset.peekKeep = ''
  scope.dataset.peek = 'on'
  root.dataset.peek = ''
  const end = () => {
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    scope.dataset.peek = 'off'
    delete root.dataset.peek
    // 돌아오는 전환(200ms)이 끝난 뒤에 표시를 지운다 — 그새 다시 잡았으면 그대로 둔다
    window.setTimeout(() => {
      if (scope.dataset.peek !== 'off') return
      delete scope.dataset.peek
      clearKeep()
    }, 250)
  }
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
}

/**
 * 끌어서 값을 고르는 막대 — 네이티브 range 라 키보드 화살표 · Home · End 와 화면 낭독기 값 읽기가 그대로 된다.
 * 끄는 동안 onChange 가 계속 불려 바로 반영되고, 둘레가 비켜 뒤 화면이 보인다(peek). 막대는 28px(누르는 칸 44px)이고 채운 만큼이 값이다. 기본값 버튼은 이미 기본값이면 꺼진다
 */
export function Slider({ label, hint, value, onChange, defaultValue, valueText, ends, resetLabel, off }: SliderProps) {
  const id = useId()
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          disabled={!!off || value === defaultValue}
          className="-my-2.5 -mr-2 min-h-11 cursor-pointer rounded-lg px-2 text-xs font-semibold text-accent transition-colors hover:bg-subtle disabled:cursor-default disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
        >
          {resetLabel}
        </button>
      </div>
      <span id={`${id}-hint`} className="block text-xs text-muted">
        {off ?? hint}
      </span>
      {/*
        막대 — 채워진 만큼이 값이다(휴대폰 제어 센터의 밝기 막대처럼). 보이는 막대는 28px, 누르는 칸은 그 둘레까지 44px.
        실제 입력은 위에 덮은 투명한 네이티브 range 가 받는다(키보드 · 화면 낭독기 그대로). 그 손잡이를 1px 로 줄여 누른 자리가 곧 채움 끝이다
      */}
      <div data-slider-track className="group relative h-11">
        <div
          data-slider-bar
          className={`absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 overflow-hidden rounded-xl bg-subtle ring-1 ring-line ring-inset dv:rounded-lg dv:bg-surface-2 group-has-[input:focus-visible]:ring-2 group-has-[input:focus-visible]:ring-accent ${off ? 'opacity-40' : ''}`}
        >
          <div
            aria-hidden="true"
            data-slider-fill
            className="absolute inset-y-0 left-0 bg-accent-fill shadow-[inset_0_1px_0_oklch(1_0_0/0.25)] dv:bg-brand dv:shadow-none"
            style={{ width: `${value}%` }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={value}
          disabled={!!off}
          aria-describedby={`${id}-hint`}
          aria-valuetext={valueText}
          onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
          onPointerDown={(e) => peek(e.currentTarget)}
          className="absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-default [&::-moz-range-thumb]:h-11 [&::-moz-range-thumb]:w-px [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:h-11 [&::-webkit-slider-thumb]:w-px [&::-webkit-slider-thumb]:appearance-none"
        />
      </div>
      <span className={`flex justify-between text-[11px] text-muted dv:text-xs ${off ? 'opacity-60' : ''}`} aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </span>
    </div>
  )
}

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
 * 끌어서 값을 고르는 막대 — 네이티브 range 라 키보드 화살표 · Home · End 와 화면 낭독기 값 읽기가 그대로 된다.
 * 끄는 동안 onChange 가 계속 불려 바로 반영된다. 막대 칸 높이는 44px, 기본값 버튼은 이미 기본값이면 꺼진다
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
        className="block h-11 w-full cursor-pointer accent-(--color-accent-fill) disabled:cursor-default disabled:opacity-40 dv:accent-(--color-brand)"
      />
      <span className={`-mt-2 flex justify-between text-[11px] text-muted dv:text-xs ${off ? 'opacity-60' : ''}`} aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </span>
    </div>
  )
}

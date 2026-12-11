import type { ReactNode } from 'react'
import { DV_CHIP, DV_TONE } from './dv'

/** info 는 클래식에서 accent 와 같은 모양 — 디비전에서만 안내 · 진행(info) 색으로 갈린다 */
export type BadgeTone = 'accent' | 'info' | 'ok' | 'warn' | 'danger' | 'neutral'

/** 디비전은 PDF 7.9 상태 배지(-soft 바탕 · -fg 글자 · -line 테두리) */
const TONE: Record<BadgeTone, string> = {
  accent: `on-accent-soft bg-accent-soft text-accent ${DV_TONE.brand}`,
  info: `on-accent-soft bg-accent-soft text-accent ${DV_TONE.info}`,
  ok: `bg-ok-soft text-ok ${DV_TONE.success}`,
  warn: `bg-warn-soft text-warn ${DV_TONE.warn}`,
  danger: `bg-danger-soft text-danger ${DV_TONE.danger}`,
  neutral: `bg-line text-muted ${DV_TONE.neutral}`,
}

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex flex-none items-center rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap ${DV_CHIP} ${TONE[tone]}`}>
      {children}
    </span>
  )
}

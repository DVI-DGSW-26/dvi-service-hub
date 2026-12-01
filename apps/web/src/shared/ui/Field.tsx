import type { ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import { DV_CONTROL } from './dv'

/** 입력칸 · 고르기 칸 공통 모양 (SearchBox 와 같은 결). 디비전은 PDF 7.5 — 여러 줄 칸은 dv:h-auto 를 더 붙인다 */
export const controlClass =
  `w-full rounded-xl bg-subtle px-3.5 py-2.5 text-[15px] text-fg ring-1 ring-line outline-none transition-[box-shadow,background-color] duration-200 placeholder:text-muted focus:bg-raised focus:ring-2 focus:ring-accent aria-invalid:ring-2 aria-invalid:ring-danger ${DV_CONTROL}`

interface FieldProps {
  label: string
  required?: boolean
  hint?: string
  /** 잘못 적었을 때 — 안내 문구 대신 빨갛게 보여준다 */
  error?: string
  /** 묶음(고르기 단추 등)은 label 대신 div 로 — 안의 컨트롤이 스스로 이름을 가진다 */
  group?: boolean
  className?: string
  children: ReactNode
}

/** 이름 + 입력칸 + 안내. 필수 칸은 이름 옆에 * */
export function Field({ label, required = false, hint, error, group = false, className = '', children }: FieldProps) {
  const { t } = useI18n()
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className={`block ${className}`}>
      <span className="mb-1.5 flex items-center gap-1 text-sm font-semibold dv:text-xs dv:font-medium dv:text-fg-muted">
        {label}
        {required && (
          <span className="text-danger dv:text-danger-fg" title={t.compose.required}>
            *<span className="sr-only">{t.compose.required}</span>
          </span>
        )}
      </span>
      {children}
      {/* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- 빈 문자열 오류는 없는 것 */}
      {(error || hint) && <span className={`mt-1.5 block text-[13px] dv:mt-1 dv:text-xs ${error ? 'font-semibold text-danger dv:font-medium dv:text-danger-fg' : 'text-muted'}`}>{error ?? hint}</span>}
    </Tag>
  )
}

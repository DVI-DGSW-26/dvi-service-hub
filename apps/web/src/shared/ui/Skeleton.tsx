import { RotateCw } from 'lucide-react'
import { useIsFetching, useQueryClient, type Query } from '@tanstack/react-query'
import { isApiError } from '@/shared/api'
import { useClipRows } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { DV_BUTTON, DV_SIZE } from './dv'

/** 목록이 오기 전 자리를 잡아 두는 막대. 화면이 덜컹이지 않게 실제 높이와 맞춘다. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-fg/[0.07] dv:rounded-lg dv:bg-surface-3 ${className}`} aria-hidden="true" />
}

/** 글줄 안에 들어가는 자리표시 (제목 · 숫자). 문단 안에도 넣을 수 있게 span 이다. */
export function SkeletonText({ className = '' }: { className?: string }) {
  return <span className={`inline-block animate-pulse rounded-md bg-fg/[0.07] align-middle dv:bg-surface-3 ${className}`} aria-hidden="true" />
}

/**
 * 글 한 줄의 자리표시. className 에 실제 글과 같은 글자 class(크기 · 줄 높이 · 위 여백)를 주면 그 줄과 높이가 같다 —
 * 막대 높이를 따로 정하면 줄 높이와 어긋나 받은 뒤 칸이 줄거나 는다
 */
export function SkeletonLine({ className = '', width = 'w-full' }: { className?: string; width?: string }) {
  return (
    <span className={`block ${className}`} aria-hidden="true">
      <SkeletonText className={`h-[0.9em] ${width}`} />
    </span>
  )
}

/**
 * 목록 자리표시. 위젯 칸 안에서는 남는 높이만 쓰고, 다 들어가지 않는 줄은 통째로 숨긴다(실제 목록과 같다 — docs/widget-overflow.md).
 * 높이가 정해지지 않은 곳(페이지 · 창)에서는 그대로 다 보인다
 */
export function SkeletonList({ rows, className = 'h-12' }: { rows: number; className?: string }) {
  const { t } = useI18n()
  const ref = useClipRows<HTMLDivElement>(true)
  return (
    <div ref={ref} className="min-h-0 flex-1 space-y-2.5 overflow-hidden" role="status" aria-label={t.common.loading}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  )
}

/**
 * 실패한 조회 — 연결이 끊기면 위젯이 한꺼번에 실패하므로, 다시 시도는 이 위젯만이 아니라 실패한 조회를 모두 다시 부른다.
 * 값이 null 인 것도 넣는다: 로그인 정보(fetchMe)는 실패하면 오류 대신 null 을 남긴다.
 * 한쪽만 받은 것(값에 failed 가 있는 것, 회사 캘린더의 CalendarMonth)도 넣는다
 */
const failed = (q: Query) =>
  q.state.status === 'error' || q.state.data === null || (typeof q.state.data === 'object' && 'failed' in q.state.data && !!q.state.data.failed)

/** 불러오기 실패. 조회는 재직자(employee)만 되므로 403 이면 다시 시도하라고 하지 않고 이유를 알려 준다 (명세 1.2) */
export function LoadError({ error, message, className = 'justify-center py-6 text-center text-sm' }: { error?: unknown; message?: string; className?: string }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const retrying = useIsFetching({ predicate: failed }) > 0
  const forbidden = isApiError(error) && error.status === 403
  if (forbidden) return <p className={`text-muted ${className}`}>{t.common.loadForbidden}</p>
  // 문구와 버튼을 한 줄에 — 자리가 모자라면 버튼만 다음 줄로
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 text-muted ${className}`} role="status">
      <span className="min-w-0">{message ?? t.common.loadError}</span>
      <button
        type="button"
        onClick={() => void queryClient.refetchQueries({ type: 'active', predicate: failed })}
        disabled={retrying}
        className={`inline-flex h-7 flex-none cursor-pointer items-center gap-1 rounded-full bg-subtle px-2.5 text-xs font-semibold text-fg ring-1 ring-line transition-[background-color,scale] hover:bg-raised active:scale-95 disabled:cursor-default disabled:opacity-60 ${DV_SIZE.sm} ${DV_BUTTON.secondary}`}
      >
        <RotateCw className={`size-3 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
        {retrying ? t.common.retrying : t.common.retry}
      </button>
    </div>
  )
}

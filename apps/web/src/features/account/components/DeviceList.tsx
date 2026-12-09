import { useQuery } from '@tanstack/react-query'
import { Monitor, Smartphone } from 'lucide-react'
import { useI18n, type Lang } from '@/shared/i18n'
import { dateTime } from '@/shared/format'
import type { AccountSession } from '@/shared/types'
import { accountQueries } from '../api/queries'
import { Badge, LoadError, Skeleton, SkeletonLine } from '@/shared/ui'

/** 마지막 활동 시각. 서버가 비었거나 모양이 틀린 날짜를 주면 그 줄만 뺀다 — 날짜 서식은 잘못된 날짜에 던져 앱 화면 전체가 오류 화면이 된다 */
function lastSeen(s: AccountSession, lang: Lang) {
  try {
    return dateTime(s.lastDate, s.lastTime, lang)
  } catch {
    return null
  }
}

/** 넓은 PC(2xl)는 두 열, 2200px 부터 세 열 — 한 열이면 1000px 넘게 늘어 이름과 시각이 멀어진다. 여러 열에서는 줄 선이 한 칸에만 그어져 선 없이 간격으로 나눈다 */
const LIST = '-my-1 divide-y divide-line 2xl:grid 2xl:grid-cols-2 2xl:gap-x-8 2xl:gap-y-1 2xl:divide-y-0 min-[137.5rem]:grid-cols-3'

/**
 * 로그인한 기기 — 허브 서버의 GET /account/sessions. 지금 이 브라우저가 맨 위('이 기기').
 * 다른 기기 로그아웃은 서버 2차(DELETE /account/sessions/{id})가 생기면 붙인다
 */
export function DeviceList() {
  const { t, f, lang } = useI18n()
  const d = t.account.devices
  const { data, isPending, error } = useQuery(accountQueries.sessions())

  // 받은 뒤와 같은 줄(아이콘 · 이름 · 주소 · 마지막 활동) 두 개 — 지금 기기는 늘 있고 보통 하나쯤 더 있다. 상자 하나(64px)였을 때는 받은 뒤 줄보다 크게 낮았다
  if (isPending)
    return (
      <ul className={LIST} role="status" aria-label={t.common.loading}>
        {[0, 1].map((i) => (
          <li key={i} className="flex items-start gap-3 py-3" aria-hidden="true">
            <Skeleton className="size-10 flex-none dv:rounded-lg" />
            <div className="min-w-0 flex-1">
              <SkeletonLine className="text-[15px] dv:text-sm" width="w-40" />
              <SkeletonLine className="mt-0.5 text-sm" width="w-32" />
              <SkeletonLine className="mt-0.5 text-sm" width="w-48" />
            </div>
          </li>
        ))}
      </ul>
    )
  if (error) return <LoadError error={error} />
  if (data.length === 0) return <p className="py-6 text-center text-sm text-muted dv:py-10 dv:text-fg-subtle">{d.empty}</p>

  return (
    <ul className={LIST}>
      {data.map((s) => {
        const Icon = s.device === 'mobile' ? Smartphone : Monitor
        const name = [s.browser, s.os].filter(Boolean).join(' · ') || d.unknown
        const when = lastSeen(s, lang)
        return (
          <li key={s.id} className="flex items-start gap-3 py-3">
            <span className="grid size-10 flex-none place-items-center rounded-xl bg-subtle text-muted ring-1 ring-line dv:rounded-lg dv:ring-0">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold dv:text-sm">
                <span className="min-w-0 truncate">{name}</span>
                {s.current && <Badge tone="accent">{d.current}</Badge>}
              </p>
              {s.ip && (
                <p className="mt-0.5 truncate text-sm text-muted">
                  {s.ip} · {s.internal ? d.internal : d.external}
                </p>
              )}
              {when && <p className="mt-0.5 text-sm text-muted">{f(d.last, { when })}</p>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Monitor, Smartphone } from 'lucide-react'
import { useI18n, type Lang } from '@/shared/i18n'
import { dateTime } from '@/shared/format'
import type { AccountSession } from '@/shared/types'
import { accountQueries } from '../api/queries'
import { Badge, LoadError, Skeleton } from '@/shared/ui'

/** 마지막 활동 시각. 서버가 비었거나 모양이 틀린 날짜를 주면 그 줄만 뺀다 — 날짜 서식은 잘못된 날짜에 던져 앱 화면 전체가 오류 화면이 된다 */
function lastSeen(s: AccountSession, lang: Lang) {
  try {
    return dateTime(s.lastDate, s.lastTime, lang)
  } catch {
    return null
  }
}

/**
 * 로그인한 기기 — 허브 서버의 GET /account/sessions. 지금 이 브라우저가 맨 위('이 기기').
 * 다른 기기 로그아웃은 서버 2차(DELETE /account/sessions/{id})가 생기면 붙인다
 */
export function DeviceList() {
  const { t, f, lang } = useI18n()
  const d = t.account.devices
  const { data, isPending, error } = useQuery(accountQueries.sessions())

  if (isPending) return <Skeleton className="h-16 rounded-2xl dv:rounded-lg" />
  if (error) return <LoadError error={error} />
  if (data.length === 0) return <p className="py-6 text-center text-sm text-muted dv:py-10 dv:text-fg-subtle">{d.empty}</p>

  return (
    <ul className="-my-1 divide-y divide-line">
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

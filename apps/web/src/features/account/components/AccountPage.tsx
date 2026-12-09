import { ArrowUpRight, LayoutGrid, LogOut, MonitorSmartphone, Palette, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Service } from '@/features/systems'
import { SignInMethods } from './SignInMethods'
import { DeviceList } from './DeviceList'
import { ThemeSettings } from '@/features/theme'
import { OpenWithSettings } from '@/features/quick-links'
import { ServiceLogo, services as catalog } from '@/features/systems'
import { Badge, PageTitle, CountTag, PANEL_LINK, Panel, LoadError, Skeleton, SkeletonLine, SkeletonText } from '@/shared/ui'
import { hrefOf } from '@/shared/hooks'
import type { PortalTheme } from '@/features/theme'
import { ACCOUNT_URL } from '../lib/account'
import { LogoutConfirm } from './LogoutConfirm'
import { useDepartment } from '../hooks/useDepartment'
import { useI18n } from '@/shared/i18n'
import { hasNoDepartment } from '@/shared/lib'
import type { Me } from '@/shared/types'

interface AccountPageProps {
  me: Me | null
  /** 로그인 정보를 받는 중 */
  loading: boolean
  /** 권한으로 거른 서비스 */
  services: Service[]
  theme: PortalTheme
  /** 화면 설정의 '홈 배경 · 그림 바꾸기' */
  onCustomize: () => void
}

/**
 * 설정. 내 정보 · 로그인 수단 · 로그인한 기기를 보고, 바꾸는 일은 통합 로그인(Keycloak) 화면으로 보낸다
 * — 비밀번호 · OTP · 패스키는 로그인 서버만 다룰 수 있어서다. 화면 설정과 로그아웃도 여기 모았다.
 *
 * 로그인 수단의 바꾸기 · 등록 · 삭제는 통합 로그인으로 보낸다. 목록과 로그인한 기기는 허브 서버의 /account/*.
 */
export function AccountPage({ me, loading, services, theme, onCustomize }: AccountPageProps) {
  const { t, rich } = useI18n()
  const [confirm, setConfirm] = useState(false)

  return (
    <>
      <PageTitle title={t.account.title} description={t.account.description} />

      {/* 휴대폰은 한 줄로 — 두 칸을 풀어(contents) 자주 쓰는 순서로: 내 정보 · 화면 · 로그인 수단 · 내 서비스 · 기기 · 로그아웃 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px] dv:gap-4">
        <div className="min-w-0 max-lg:contents lg:space-y-5 dv:lg:space-y-4">
          <ProfileCard me={me} loading={loading} />

          <Panel
            title={t.account.signIn.title}
            icon={ShieldCheck}
            description={t.account.signIn.description}
            className="max-lg:order-2"
            toolbar={
              <a href={ACCOUNT_URL} className={PANEL_LINK}>
                {t.account.signIn.manage}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            }
          >
            <SignInMethods />
          </Panel>

          <Panel
            title={t.account.devices.title}
            icon={MonitorSmartphone}
            description={t.account.devices.hint}
            className="max-lg:order-4"
          >
            <DeviceList />
          </Panel>
        </div>

        <div className="min-w-0 max-lg:contents lg:space-y-5 dv:lg:space-y-4">
          <Panel title={t.account.display} icon={Palette} className="max-lg:order-1">
            <ThemeSettings theme={theme} onCustomize={onCustomize} />
          </Panel>
          {/* 화면 칸 바로 아래 — 휴대폰도 같은 순서(order-1, 그다음 DOM 순서) */}
          <OpenWithSettings className="max-lg:order-1" />

          <Panel
            title={t.account.services.title}
            icon={LayoutGrid}
            meta={<CountTag>{rich(t.account.services.count, { count: loading ? <SkeletonText className="h-3 w-3" /> : services.length })}</CountTag>}
            action={{ label: t.common.viewAll, href: hrefOf('systems') }}
            className="max-lg:order-3"
          >
            <p className="mb-3 text-sm text-muted">{t.account.services.hint}</p>
            {loading ? (
              // 받은 뒤와 같은 줄(작은 로고 · 이름) — 권한으로 거르기 전 전체 서비스 수만큼. 큰 상자 6개였을 때는 받은 뒤(9줄)보다 100px 남짓 낮았다
              <ul className="grid grid-cols-2 gap-2" role="status" aria-label={t.common.loading}>
                {catalog.map((s) => (
                  <li key={s.id} className="flex min-h-11 items-center gap-2.5 px-2 py-1.5 text-sm" aria-hidden="true">
                    <Skeleton className="size-7 flex-none rounded-lg" />
                    <SkeletonText className="h-[0.9em] w-16" />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="grid grid-cols-2 gap-2">
                {services.map((s) => (
                  <li key={s.id}>
                    <a
                      href={s.links[0].url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-subtle dv:rounded-lg"
                    >
                      <ServiceLogo service={s} size="sm" />
                      <span className="min-w-0 truncate">{s.name}</span>
                      <span className="sr-only"> {t.common.newTab}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <section aria-labelledby="logout-title" className="glass rounded-3xl p-5 max-lg:order-5 sm:p-6 dv:rounded-xl dv:sm:p-5">
            <h2 id="logout-title" className="text-lg font-bold tracking-[-0.015em] dv:text-base dv:font-semibold dv:tracking-normal">
              {t.account.logout.title}
            </h2>
            <p className="mt-1.5 text-sm/relaxed text-muted">{t.account.logout.body}</p>
            {/* SSO 세션까지 끊는다 — 한 번 더 묻는다 */}
            <button
              type="button"
              onClick={() => setConfirm(true)}
              aria-haspopup="dialog"
              className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-danger-soft text-[15px] font-semibold text-danger transition-[background-color,scale] duration-150 hover:bg-danger-fill hover:text-white active:scale-[0.98] dv:min-h-10 dv:gap-1.5 dv:rounded-md dv:border dv:border-danger-fill dv:bg-transparent dv:text-sm dv:hover:bg-danger-soft dv:hover:text-danger dv:active:scale-100"
            >
              <LogOut className="size-[18px]" aria-hidden="true" />
              {t.account.logout.action}
            </button>
            <LogoutConfirm open={confirm} onClose={() => setConfirm(false)} />
          </section>
        </div>
      </div>
    </>
  )
}

/** 이름 · 이메일 · 부서. 바꾸는 일은 R&D 부서 몫이라 보기만 한다 */
function ProfileCard({ me, loading }: { me: Me | null; loading: boolean }) {
  const { t, f } = useI18n()
  const dept = useDepartment()
  if (loading) {
    return (
      // 받은 뒤와 같은 틀 — 이름 · 이메일 줄은 같은 글자 class 의 SkeletonLine, 배지 두 개(좁으면 받은 뒤처럼 두 줄로 꺾인다),
      // 항목 이름과 아래 안내는 고정 문구라 그대로. 막대 높이로 그렸을 때는 휴대폰에서 받은 뒤보다 50px 남짓 낮아 아래 칸이 밀려 내려갔다
      <section className="glass rounded-3xl p-6 sm:p-8 dv:rounded-xl dv:p-5 dv:sm:p-5" role="status" aria-label={t.account.profile.loading}>
        <div className="flex items-center gap-5">
          <Skeleton className="size-20 flex-none rounded-full" />
          <div className="min-w-0 flex-1">
            <SkeletonLine className="text-[clamp(22px,2.2vw,26px)]/tight dv:text-xl" width="w-32" />
            <SkeletonLine className="mt-1 text-[15px] dv:text-sm" width="w-56 max-w-full" />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Skeleton className="h-5 w-24 rounded-md dv:h-6" />
              <Skeleton className="h-5 w-28 rounded-md dv:h-6" />
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
          {[t.account.profile.name, t.account.profile.email, t.account.profile.department].map((label) => (
            <div key={label}>
              <p className="text-sm text-muted dv:font-medium">{label}</p>
              <SkeletonLine className="mt-1 text-base" width="w-28" />
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">{t.account.profile.note}</p>
      </section>
    )
  }

  if (!me) {
    return (
      <section className="glass rounded-3xl p-6 sm:p-8 dv:rounded-xl dv:p-5 dv:sm:p-5">
        <LoadError />
      </section>
    )
  }

  const noDept = hasNoDepartment(me)
  // 부서 이름은 허브 서버가 준다. 서버가 정하지 못했으면 미지정, 못 받았으면 그렇다고만
  const department =
    dept.department ??
    (dept.loading ? <SkeletonText className="h-4 w-20" />
    : dept.failed ? <span className="font-normal text-muted">{t.common.loadError}</span>
    : t.account.profile.unassigned)
  // 이름 아래 배지 — 재직자가 아니면(employee 없음) 부서 이름이 없을 때 미지정 경고
  const badge =
    dept.department ? <Badge tone="accent">{dept.department}</Badge>
    : noDept ? <Badge tone="warn">{t.account.profile.noDepartment}</Badge>
    : dept.loading ? <Skeleton className="h-6 w-16 rounded-md" />
    : <Badge tone="accent">{t.account.profile.defaultDepartment}</Badge>

  return (
    <section aria-labelledby="profile-name" className="glass rounded-3xl p-6 sm:p-8 dv:rounded-xl dv:p-5 dv:sm:p-5">
      <div className="flex items-center gap-5">
        <span
          className="grid size-20 flex-none place-items-center rounded-full bg-accent-fill text-[32px] font-bold text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.3),0_8px_20px_-8px_oklch(0_0_0/0.35)] dv:bg-brand-soft dv:text-3xl dv:font-semibold dv:text-brand-fg dv:shadow-none"
          aria-hidden="true"
        >
          {me.name.slice(0, 1)}
        </span>
        <div className="min-w-0">
          <h2 id="profile-name" className="text-[clamp(22px,2.2vw,26px)]/tight font-bold tracking-[-0.025em] dv:text-xl dv:font-semibold dv:tracking-normal">
            {f(t.account.profile.greeting, { name: me.name })}
          </h2>
          <p className="mt-1 truncate text-[15px] text-muted dv:text-sm">{me.email}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5 [&>span]:shrink [&>span]:whitespace-normal dv:[&>span]:h-auto dv:[&>span]:min-h-6">
            {badge}
            <Badge tone="ok">{t.account.profile.signedIn}</Badge>
          </div>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
        <Field label={t.account.profile.name}>{me.name}</Field>
        <Field label={t.account.profile.email}>{me.email}</Field>
        <Field label={t.account.profile.department}>{department}</Field>
      </dl>
      <p className="mt-4 text-sm text-muted">{t.account.profile.note}</p>
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted dv:font-medium">{label}</dt>
      <dd className="mt-1 truncate text-base font-semibold">{children}</dd>
    </div>
  )
}

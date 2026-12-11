import { ArrowUpRight, LogOut, MonitorSmartphone, Palette, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { SignInMethods } from './SignInMethods'
import { DeviceList } from './DeviceList'
import { ThemeSettings } from '@/features/theme'
import { OpenWithSettings } from '@/features/quick-links'
import { Badge, PageTitle, PANEL_LINK, Panel, LoadError, Skeleton, SkeletonLine, SkeletonText } from '@/shared/ui'
import type { PortalTheme } from '@/features/theme'
import { hrefOf } from '@/shared/hooks'
import { ACCOUNT_URL } from '../lib/account'
import { LogoutConfirm } from './LogoutConfirm'
import { useDepartment } from '../hooks/useDepartment'
import { useArriveAtSection } from '../hooks/useArriveAtSection'
import { useI18n } from '@/shared/i18n'
import { hasNoDepartment } from '@/shared/lib'
import type { Me } from '@/shared/types'

/** PC 왼쪽 메뉴의 항목 — 주소의 두 번째 조각(#/account/display) */
const SECTIONS = [
  { id: 'display', icon: Palette },
  { id: 'profile', icon: UserRound },
  { id: 'sign-in', icon: ShieldCheck },
  { id: 'devices', icon: MonitorSmartphone },
] as const
type Section = (typeof SECTIONS)[number]['id']
const NAV_ITEM = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors dv:min-h-10 dv:rounded-lg dv:text-sm'
const NAV_OFF = 'text-muted hover:bg-subtle hover:text-fg dv:hover:bg-surface-2'

interface AccountPageProps {
  me: Me | null
  /** 로그인 정보를 받는 중 */
  loading: boolean
  /** PC 에서 고른 메뉴 — #/account/<이 값> */
  section?: string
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
export function AccountPage({ me, loading, section, theme, onCustomize }: AccountPageProps) {
  const { t } = useI18n()
  const [confirm, setConfirm] = useState(false)
  // 모르는 값이나 #/account 뿐이면 화면(로그아웃은 항목이 아니라 확인 창을 여는 버튼이라 #/account/logout 도 화면) — 사용자가 PC 에서 찾기 어렵다고 한 곳
  const sel = SECTIONS.find((s) => s.id === section)?.id ?? 'display'
  const label: Record<Section, string> = {
    display: t.account.display,
    profile: t.account.nav.profile,
    'sign-in': t.account.signIn.title,
    devices: t.account.devices.title,
  }
  // PC 는 고른 항목만 보인다. 휴대폰은 늘 전부(lg:hidden 은 lg 이상에서만)
  const pc = (id: Section) => (id === sel ? '' : 'lg:hidden')

  // 메뉴로 고른 뒤에만 초점을 내용 제목으로 — 주소로 들어올 때는 옮기지 않는다
  const contentRef = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    const box = contentRef.current
    const h = [...(box?.querySelectorAll('h2') ?? [])].find((el) => el.offsetParent)
    if (h) h.tabIndex = -1
    ;(h ?? box)?.focus({ preventScroll: true })
  }, [sel])
  // 휴대폰: 하위 주소로 들어오면 그 칸 제목을 상단 바 아래로(display · 프로필 맨 위 칸 처리는 hook 안)
  useArriveAtSection(contentRef, sel === 'display', () =>
    sel === 'profile' ? contentRef.current?.firstElementChild : [...(contentRef.current?.querySelectorAll('h2') ?? [])].find((h) => h.textContent === label[sel])?.closest('section'),
  )
  // 메뉴 사이 이동은 기록을 쌓지 않는다 — 뒤로 가기는 설정을 나간다. 새 탭 열기(Ctrl · Shift 등)는 링크 그대로
  const choose = (e: MouseEvent, id: Section) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (id === sel) return
    moved.current = true
    history.replaceState(history.state, '', hrefOf('account', id))
    dispatchEvent(new HashChangeEvent('hashchange'))
  }

  return (
    <>
      <PageTitle title={t.account.title} description={t.account.description} />

      {/* PC 는 설정 앱처럼 왼쪽 메뉴 + 고른 항목. 메뉴 · 내용 폭은 화면 폭 단계(lg · xl · 2xl · 2200px)마다 커지고, 넓으면 화면 설정 칸 안이 두 열(ThemeSettings)이 된다. 휴대폰은 메뉴 없이 한 줄로, 자주 쓰는 순서(order): 내 정보 · 화면 · 로그인 수단 · 기기 · 로그아웃 */}
      <div className="lg:grid lg:grid-cols-[200px_minmax(0,760px)] lg:items-start lg:gap-8 xl:grid-cols-[220px_minmax(0,800px)] 2xl:grid-cols-[240px_minmax(0,1120px)] min-[137.5rem]:grid-cols-[260px_minmax(0,1440px)] dv:lg:gap-6">
        {/* 긴 칸을 내려도 메뉴는 남게 — 상단 바 아래 본문 첫 줄 자리에 붙인다(클래식: 떠 있는 바 0.75rem + 4rem + 본문 위 여백 1.25rem, 디비전: 헤더 6rem + 1.5rem) */}
        <nav aria-label={t.account.nav.label} className="max-lg:hidden lg:sticky lg:top-[calc(6rem+var(--safe-top))] dv:lg:top-[calc(7.5rem+var(--safe-top))]">
          {/* 메뉴는 카드 밖 바탕에 바로 놓여 받침(.wall-plate)을 깐다 — 홈 밖 배경 그림 위에서 흐린 글자가 4.5:1 을 지키게. 고른 항목은 연한 강조 바탕 밑에 바탕색을 채워 그림이 비치지 않게 하고(그림이 없을 때와 같은 모습), 글자는 강조색 배지와 같은 색(.on-accent-soft, styles/theme.css) */}
          <ul className="wall-plate space-y-1 rounded-xl">
            {SECTIONS.map(({ id, icon: I }) => (
              <li key={id}>
                <a
                  href={hrefOf('account', id)}
                  onClick={(e) => choose(e, id)}
                  aria-current={id === sel ? 'page' : undefined}
                  className={`${NAV_ITEM} ${id === sel ? 'on-accent-soft bg-bg bg-linear-to-r from-accent-soft to-accent-soft text-accent dv:from-brand-soft dv:to-brand-soft dv:text-brand-fg' : NAV_OFF}`}
                >
                  <I className="size-[18px] flex-none" aria-hidden="true" />
                  <span className="truncate">{label[id]}</span>
                </a>
              </li>
            ))}
            {/* 로그아웃은 맨 아래 구분선 아래 — 칸을 보여 주지 않고 바로 확인 창을 연다. 닫으면 초점은 이 버튼으로(dialog 가 돌려준다) */}
            <li className="mt-3 border-t border-line pt-3 dv:mt-2 dv:pt-2">
              <button type="button" onClick={() => setConfirm(true)} aria-haspopup="dialog" className={`${NAV_ITEM} ${NAV_OFF} cursor-pointer`}>
                <LogOut className="size-[18px] flex-none" aria-hidden="true" />
                <span className="truncate">{t.account.logout.title}</span>
              </button>
            </li>
          </ul>
        </nav>

        <div ref={contentRef} tabIndex={-1} className="grid min-w-0 grid-cols-1 gap-5 outline-none dv:gap-4">
          <div className={pc('profile')}>
            <ProfileCard me={me} loading={loading} />
          </div>

          <Panel
            title={t.account.signIn.title}
            icon={ShieldCheck}
            description={t.account.signIn.description}
            className={`max-lg:order-2 ${pc('sign-in')}`}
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
            className={`max-lg:order-3 ${pc('devices')}`}
          >
            <DeviceList />
          </Panel>

          <Panel title={t.account.display} icon={Palette} className={`max-lg:order-1 ${pc('display')}`}>
            <ThemeSettings theme={theme} onCustomize={onCustomize} />
          </Panel>
          {/* 화면 칸 바로 아래 — 휴대폰도 같은 순서(order-1, 그다음 DOM 순서). 넓은 PC(2xl)는 칸이 넓어도 버튼 묶음은 화면 설정 한 열 폭까지만 */}
          <OpenWithSettings className={`max-lg:order-1 2xl:[&_[role=radiogroup]]:max-w-[520px] ${pc('display')}`} />

          {/* 휴대폰만 — PC 는 왼쪽 메뉴의 로그아웃 버튼 */}
          <section aria-labelledby="logout-title" className="glass rounded-3xl p-5 max-lg:order-4 sm:p-6 lg:hidden dv:rounded-xl dv:sm:p-5">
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
          </section>
        </div>
      </div>
      {/* 칸 밖에 둔다 — PC 는 로그아웃 칸이 숨어(display: none) 그 안의 창도 뜨지 않는다 */}
      <LogoutConfirm open={confirm} onClose={() => setConfirm(false)} />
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

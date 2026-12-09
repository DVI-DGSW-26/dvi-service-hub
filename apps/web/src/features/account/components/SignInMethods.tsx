import { useQuery } from '@tanstack/react-query'
import { Fingerprint, KeyRound, SmartphoneNfc, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import {
  accountActionUrl,
  clearAccountActionResult,
  readAccountActionResult,
  type AccountAction,
} from '../lib/account'
import { clockTime, dateTime } from '@/shared/format'
import { accountQueries } from '../api/queries'
import type { Credential } from '@/shared/types'
import { LoadError, Skeleton } from '@/shared/ui'

const OUTLINE =
  'inline-flex min-h-9 flex-none items-center rounded-xl px-3 text-sm font-semibold text-accent ring-1 ring-accent/60 transition-[background-color,scale] duration-150 hover:bg-accent-soft active:scale-[0.97] dv:rounded-md dv:bg-surface dv:text-fg-muted dv:ring-line-strong dv:hover:bg-surface-2 dv:hover:text-fg dv:active:scale-100'
/** 지우기 — 디비전은 등록(OUTLINE)과 같은 무게의 테두리형으로. 채운 빨강이 줄마다 있으면 화면에서 지우기가 가장 눈에 띈다 */
const DANGER =
  'inline-flex min-h-9 flex-none items-center rounded-xl bg-danger-fill px-3 text-sm font-semibold text-white transition-[filter,scale] duration-150 hover:brightness-110 active:scale-[0.97] dv:rounded-md dv:bg-surface dv:text-danger-fg dv:ring-1 dv:ring-danger-fill dv:transition-colors dv:hover:bg-danger-soft dv:hover:brightness-100 dv:active:scale-100'
/** 목록을 못 받았을 때의 안내 — 맨 위에 한 번, 내용 사이에 끼지 않게 */
const NOTE = 'rounded-2xl bg-subtle px-4 py-3 text-sm/relaxed text-muted dv:rounded-lg'

/**
 * 로그인 수단 — 비밀번호 · OTP 앱 · 패스키를 보고, 바꾸기 · 등록 · 삭제는 통합 로그인(Keycloak) 화면으로 보낸다.
 * 기본 인증 · 2차 인증을 따로 묶은 목록(설정 앱처럼) — 수단마다 한 줄, 등록한 것은 그 아래 줄로.
 * 버튼은 서버 API 없이 동작한다. 목록은 허브 서버의 GET /account/credentials.
 */
export function SignInMethods() {
  const { t } = useI18n()
  const c = t.account.signIn
  const query = useQuery(accountQueries.credentials())
  const data = query.data

  return (
    <div className="space-y-5">
      <ActionResult />

      {query.isError && <LoadError error={query.error} className={NOTE} />}

      <Group title={c.basic}>
        <MethodRow
          icon={KeyRound}
          title={c.password.title}
          description={c.password.description}
          action={
            <a href={accountActionUrl('UPDATE_PASSWORD')} className={OUTLINE}>
              {c.password.change}
            </a>
          }
        >
          {query.isPending ? <Skeleton className="mt-2 h-4 w-40 rounded-md" /> : data?.password && <Created credential={data.password} />}
        </MethodRow>
      </Group>

      <Group title={c.secondFactor}>
        <MethodRow
          icon={SmartphoneNfc}
          title={c.otp.title}
          description={c.otp.description}
          action={<a href={accountActionUrl('CONFIGURE_TOTP')} className={OUTLINE} aria-label={c.otp.add}>{c.register}</a>}
        />
        <CredentialList items={data?.otp} loading={query.isPending} fallbackLabel={c.otp.defaultLabel} empty={c.otp.empty} />
        <MethodRow
          icon={Fingerprint}
          title={c.passkey.title}
          description={c.passkey.description}
          action={<a href={accountActionUrl('webauthn-register-passwordless')} className={OUTLINE} aria-label={c.passkey.add}>{c.register}</a>}
        />
        <CredentialList items={data?.passkeys} loading={query.isPending} fallbackLabel={c.passkey.defaultLabel} empty={c.passkey.empty} />
      </Group>
    </div>
  )
}

/** 통합 로그인에서 돌아왔을 때 결과 한 줄 */
function ActionResult() {
  const { t } = useI18n()
  const r = t.account.signIn.result
  // 처음 그릴 때 한 번 읽고, 주소에서는 지운다 — 새로 고침하면 다시 뜨지 않는다
  const [result] = useState(readAccountActionResult)
  useEffect(clearAccountActionResult, [])
  if (!result) return null

  const message =
    result.status === 'cancelled' ? r.cancelled : result.status === 'error' ? r.error : ((r as Partial<Record<string, string>>)[result.action] ?? r.done)
  const tone = result.status === 'success' ? 'bg-ok-soft text-ok' : result.status === 'error' ? 'bg-danger-soft text-danger' : 'bg-subtle text-muted'
  return (
    <p role="status" className={`rounded-2xl px-4 py-3 text-sm font-semibold dv:rounded-lg ${tone}`}>
      {message}
    </p>
  )
}

/** 제목 아래 한 덩어리 목록 — 줄 사이는 가는 선 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 px-1 text-[13px] font-semibold text-muted dv:px-0 dv:text-xs dv:font-medium">{title}</h3>
      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-subtle ring-1 ring-line dv:rounded-lg">{children}</div>
    </section>
  )
}

function MethodRow({ icon: I, title, description, action, children }: { icon: LucideIcon; title: string; description: string; action: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <span className="grid size-9 flex-none place-items-center rounded-xl bg-accent-soft text-accent dv:rounded-lg">
        <I className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="text-[15px] font-bold dv:text-sm dv:font-semibold">{title}</h4>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
        {children}
      </div>
      {action}
    </div>
  )
}

/** 등록한 OTP · 패스키 — 수단 줄 아래, 아이콘 자리만큼 들여서 */
function CredentialList({ items, loading, fallbackLabel, empty }: { items?: Credential[]; loading: boolean; fallbackLabel: string; empty: string }) {
  const { t, f } = useI18n()
  if (loading) return <div className="py-3 pr-4 pl-16"><Skeleton className="h-10 rounded-xl dv:rounded-lg" /></div>
  // 목록을 못 받았으면 아무것도 그리지 않는다 — 위에 안내가 한 번 나온다
  if (!items) return null
  if (items.length === 0) return <p className="py-3 pr-4 pl-16 text-sm text-muted">{empty}</p>
  return (
    <ul className="divide-y divide-line">
      {items.map((cr) => {
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- 이름이 빈 문자열이어도 기본 이름으로
        const name = cr.label || fallbackLabel
        return (
          <li key={cr.id} className="flex items-center gap-3 py-3 pr-4 pl-16">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold dv:text-sm">{name}</p>
              <Created credential={cr} />
            </div>
            <a href={accountActionUrl(`delete_credential:${cr.id}` satisfies AccountAction)} className={DANGER} aria-label={f(t.account.signIn.deleteLabel, { name })}>
              {t.account.signIn.delete}
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function Created({ credential }: { credential: Credential }) {
  const { t, lang } = useI18n()
  return (
    <p className="mt-1 text-sm text-muted">
      {/* 사이에 띄어쓰기를 둔다 — 여백(mr)만 두면 'Added' 와 날짜가 한 낱말이 되어 낱말 가운데서 꺾였다(Septembe / r) */}
      <span className="mr-1 font-semibold">{t.account.signIn.created}</span>{' '}
      {/* 날짜와 시각을 각각 한 덩이로 — 360 폭에서 '2026년 9월 / 30일'처럼 날짜 가운데서 꺾였다. 둘을 묶으면 삭제 버튼 옆 좁은 줄에서 넘친다 */}
      <span className="whitespace-nowrap">{dateTime(credential.createdDate, undefined, lang)}</span>
      {credential.createdTime && <> <span className="whitespace-nowrap">{clockTime(credential.createdTime, lang)}</span></>}
    </p>
  )
}

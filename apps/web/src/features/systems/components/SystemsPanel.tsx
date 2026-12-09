import { LayoutGrid } from 'lucide-react'
import { hrefOf, useClipRows } from '@/shared/hooks'
import type { Service } from '../lib/services'
import { markUsed } from '../api/queries'
import { useI18n } from '@/shared/i18n'
import { isMini, type StackSize } from '@/shared/widget'
import { CardPages } from './CardPages'
import { ServiceCard, ServiceLogo } from './ServiceCard'
import { ServiceDenseSkeleton, ServiceIconSkeleton } from './ServiceSkeleton'
import { CountTag, Panel, SmallPanel, Skeleton, SkeletonText } from '@/shared/ui'

interface SystemsPanelProps {
  /** 로그인 정보(권한)를 받는 중 — 목록이 권한으로 걸러지기 전이라 카드 대신 자리만 */
  loading?: boolean
  /** 권한으로 거른 목록 (/api/auth/me 의 realm · svc 역할과 services.ts 의 access 를 맞춰 본다) */
  services: Service[]
  /** 좁은 화면 크기 — 작게는 로고 네 개, 크게면 휴대폰에서도 카드를 모두 */
  stack?: StackSize
  className?: string
}

/** 실제 서비스 수와 비슷하게 */
const SKELETON_COUNT = 10
/** 작은 칸마다 한 페이지 로고 수 · 페이지 grid */
const SMALL = {
  '1x1': [1, 'grid-rows-1'],
  '1x2': [2, 'grid-rows-2 gap-2'],
  '4x1': [4, 'grid-cols-4 grid-rows-1 gap-2'],
  s: [4, 'grid-cols-2 grid-rows-2 gap-2'],
  w: [4, 'grid-cols-4 grid-rows-1 gap-2'],
} as const
/**
 * 보통(4×3) — 한 페이지 여덟 개(네 열 × 두 줄, 휴대폰 홈 화면처럼 로고 아래 이름). 넘치면 다음 페이지로.
 * 줄 수를 고정한다 — 카드 높이로 재면 디비전 360 폭에서 제목 줄이 높아 한 줄 × 3쪽이 되어 디자인마다 개수가 달랐다. 낮은 칸에서는 로고가 줄어든다(ServiceLogo 의 tile)
 */
const TILE = [8, 'grid-cols-4 grid-rows-2 gap-x-2 gap-y-1 [&>li]:min-h-0'] as const
/** 넓은 화면의 반쪽 카드(dense) grid — 칸이 낮은 노트북에서도 한 페이지에 다 들어가게 */
const DENSE_GRID = 'grid-cols-[repeat(auto-fill,minmax(min(170px,100%),1fr))] gap-2'
/**
 * 크게(4×4) — 한 페이지 열 장(두 열 × 다섯 줄, 넓은 화면 홈과 같은 작은 카드). 넘치면 다음 페이지로.
 * 한 줄 카드 넷은 카드가 칸 폭 · 높이를 다 차지해 휑했다. 줄 수를 고정한다 — 카드 높이로 재면 폭 360px 휴대폰(S26)에서 두 장만 들어갔다
 */
const LARGE = [10, 'grid-cols-2 grid-rows-5 gap-1.5 [&>li]:min-h-0'] as const

/**
 * 로고 한 칸 — named 면 이름까지.
 * bare 는 휴대폰 홈 화면처럼 칸 배경 없이 로고 아래 이름 — 칸 배경과 로고 크기가 거의 같으면 답답해 보인다
 */
function Tile({ service: s, named, bare = false }: { service: Service; named: boolean; bare?: boolean }) {
  const { t } = useI18n()
  return (
    <li className="min-w-0">
      <a
        href={s.links[0].url}
        onClick={() => markUsed(s.id)}
        target="_blank"
        rel="noreferrer"
        aria-label={`${s.name} ${t.common.newTab}`}
        title={s.name}
        className={`flex h-full flex-col items-center justify-center rounded-2xl transition-[background-color,scale] duration-200 active:scale-95 dv:rounded-lg ${
          bare ? 'gap-1.5 hover:bg-subtle' : 'gap-1 bg-subtle ring-1 ring-line hover:bg-raised'
        } ${named && !bare ? '' : '[container-type:size]'}`}
      >
        {/* 로고만 있는 칸 · 4×3 칸은 칸 높이에 맞춰 — 2×2 칸(40px 남짓)에서 로고가 칸 밖으로, 낮은 4×3 에서 이름 위로 나가지 않게 */}
        <ServiceLogo service={s} size={named ? (bare ? 'tile' : 'md') : 'fit'} />
        {named && <span className="max-w-full truncate px-1 text-xs/[14px] font-semibold">{s.name}</span>}
      </a>
    </li>
  )
}

export function SystemsPanel({ loading = false, services, stack, className = '' }: SystemsPanelProps) {
  const { t, f, rich } = useI18n()
  const skeletonRows = useClipRows<HTMLUListElement>(loading)

  // 작은 칸 — 로고(넓게 4×2 는 이름까지)를 칸마다 정해진 수씩 페이지로, 옆 · 위아래로 쓸어 넘긴다(점은 자리가 없어 없다)
  const small = stack && stack in SMALL ? SMALL[stack as keyof typeof SMALL] : undefined
  const tiles = small && (
    <CardPages count={services.length} label={t.home.systems.pages} perPage={small[0]} grid={small[1]} dots={false}>
      {(from, to) =>
        services.slice(from, to).map((s) => <Tile key={s.id} service={s} named={stack === 'w'} />)
      }
    </CardPages>
  )

  // 아주 작은 칸 — 제목 없이 로고만: 1×1 하나, 1×2 둘(세로), 4×1 넷(가로)
  if (isMini(stack)) {
    return (
      <section aria-label={t.home.systems.title} className={`glass flex flex-col rounded-3xl p-2 dv:rounded-xl ${className}`}>
        {loading ? <Skeleton className="w-full flex-1 rounded-2xl dv:rounded-lg" /> : tiles}
      </section>
    )
  }

  // 작게 — 로고 2 × 2(넓게 4×2 는 한 줄 넷에 이름까지). 이름은 화면낭독 · 마우스 올리기로
  if (stack === 's' || stack === 'w') {
    return (
      <SmallPanel title={t.home.systems.title} icon={LayoutGrid} className={className}>
        {loading ? <Skeleton className="h-20 w-full" /> : services.length ? tiles : <p className="text-[13px] text-muted break-keep dv:text-xs">{t.home.systems.noAccess}</p>}
        {stack === 'w' && (
          <a href={hrefOf('systems')} className="mt-2 text-[13px] font-semibold text-accent dv:text-sm">
            {f(t.home.systems.mobileAll, { count: services.length })}
          </a>
        )}
      </SmallPanel>
    )
  }

  return (
    <Panel
      title={t.home.systems.title}
      icon={LayoutGrid}
      meta={
        <CountTag>
          {rich(t.home.systems.total, { count: loading ? <SkeletonText className="h-3 w-3" /> : services.length }, loading ? undefined : services.length)}
        </CountTag>
      }
      action={{ label: t.common.viewAll, href: hrefOf('systems') }}
      className={className}
    >
      {loading ? (
        // 실제 목록과 같은 grid(넓은 화면 작은 카드 · 보통 로고 칸 · 크게 두 열)에 자리만 — 다 들어가지 않는 줄은 통째로 숨긴다
        <ul
          ref={skeletonRows}
          className={`grid min-h-0 flex-1 content-start overflow-hidden p-1 -m-1 ${stack === 'm' ? TILE[1] : stack === 'l' ? LARGE[1] : `auto-rows-fr ${DENSE_GRID}`}`}
          aria-busy="true"
          aria-label={t.home.systems.loading}
        >
          {Array.from({ length: stack === 'm' ? 8 : SKELETON_COUNT }, (_, i) => (stack === 'm' ? <ServiceIconSkeleton key={i} /> : <ServiceDenseSkeleton key={i} />))}
        </ul>
      ) : services.length === 0 ? (
        <div className="grid flex-1 place-items-center rounded-2xl border border-dashed border-line px-4 py-12 text-center dv:rounded-lg dv:py-10">
          {/* 권한으로 모두 걸러진 경우 — 권한 요청 쪽으로 안내한다 */}
          <p className="text-sm text-muted">
            {t.home.systems.noAccess}
            <br />
            {t.home.systems.noAccessHint}
          </p>
        </div>
      ) : (
        // 위젯 칸에 다 들어가는 만큼씩 페이지로 — 옆으로 밀거나 아래 점을 눌러 넘긴다. 반쯤 잘린 줄 없이 카드 크기는 모두 같다.
        // 보통(좁은 화면 4×3)은 카드 대신 휴대폰 홈 화면처럼 로고 · 이름을 한 줄에 넷 — 카드는 한 줄에 하나라 몇 개 안 보인다. 넓은 화면(stack 없음)은 반쪽 카드
        <CardPages
          count={services.length}
          label={t.home.systems.pages}
          perPage={stack === 'm' ? TILE[0] : stack === 'l' ? LARGE[0] : undefined}
          grid={stack === 'm' ? TILE[1] : stack === 'l' ? LARGE[1] : stack ? undefined : DENSE_GRID}
          fill={!stack}
        >
          {(from, to) =>
            services.slice(from, to).map((s) =>
              stack === 'm' ? (
                <Tile key={s.id} service={s} named bare />
              ) : (
                <ServiceCard
                  key={s.id}
                  service={s}
                  variant={stack && stack !== 'l' ? 'compact' : 'dense'}
                />
              ),
            )
          }
        </CardPages>
      )}
    </Panel>
  )
}

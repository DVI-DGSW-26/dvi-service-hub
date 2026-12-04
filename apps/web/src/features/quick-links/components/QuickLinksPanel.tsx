import { ChevronRight, LoaderCircle, Zap } from 'lucide-react'
import { Suspense, useState, type MouseEvent } from 'react'
import { quickLinks as defaults } from '../lib/quickLinks'
import { isMini, type StackSize } from '@/shared/widget'
import type { QuickLink } from '@/shared/types'
import { useI18n } from '@/shared/i18n'
import { appUrlOf, openLink, savedChoice, type OpenWith } from '../lib/openApp'
import { OpenWithModal } from './OpenWithModal'
import { DV_TILE, DV_TILE_ICON, Icon, Panel, SmallPanel } from '@/shared/ui'
import { useClipRows, useLazyModal } from '@/shared/hooks'
import { LazyOrgChartModal as OrgChartModal } from '@/features/info'


const isExternal = (url: string) => /^https?:/.test(url)

/** 디비전 — 아이콘만 있는 칸도 카드 안 누르는 칸(8px · surface-2 · 아이콘 fg-muted)으로 */
const DV_MINI = 'dv:rounded-lg dv:bg-surface-2 dv:text-fg-muted dv:hover:bg-surface-2 dv:hover:text-fg dv:hover:ring-line-strong'

export function QuickLinksPanel({ size, className = '' }: { size?: StackSize; className?: string }) {
  const { t } = useI18n()
  // 기본 항목의 이름 · 설명은 사전에서 — 영어 화면에서도 한국어로 나왔다. 사전에 없는 id 는 적어 둔 값 그대로
  const names: Partial<Record<string, { title: string; description: string }>> = t.home.quickLinks.items
  const quickLinks = defaults.map((q) => ({ ...q, ...names[q.id] }))
  const org = useLazyModal(OrgChartModal.preload)
  const ask = useLazyModal()
  const [asking, setAsking] = useState<QuickLink>()
  /** 앱 · 새 탭으로 여는 중인 바로가기 id — 앱 전환 · Custom Tab 이 뜨기까지 아무 표시가 없었다 */
  const [opening, setOpening] = useState<string>()
  const rows = useClipRows<HTMLUListElement>(!!size)

  const open = (q: QuickLink, how: OpenWith) => {
    setOpening(q.id)
    void openLink(q, how).finally(() => setOpening(undefined))
  }
  /** 바로가기 아이콘 — 여는 중이면 도는 표시 */
  const icon = (q: QuickLink, className: string) =>
    opening === q.id ? <LoaderCircle className={`${className} animate-spin`} aria-hidden="true" /> : <Icon name={q.icon} className={className} strokeWidth={2} />

  const linkProps = (q: QuickLink) => ({
    href: q.url,
    ...(isExternal(q.url) ? { target: '_blank', rel: 'noreferrer' } : {}),
    ...(q.modal && { 'aria-haspopup': 'dialog' as const }),
    'aria-busy': opening === q.id || undefined,
    // 창으로 여는 바로가기(조직도)는 홈에서 바로, 이 기기에 앱이 있는 바로가기는 앱부터(ask 면 먼저 묻기)
    // — 새 탭 열기(가운데 · Ctrl 누르기)는 그대로 웹 주소로 간다
    onClick: (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      if (q.modal === 'org') {
        e.preventDefault()
        org.show()
      } else if (appUrlOf(q)) {
        e.preventDefault()
        const how = q.ask ? savedChoice(q.id) : 'app'
        if (how) open(q, how)
        else {
          setAsking(q)
          ask.show()
        }
      }
    },
  })
  const modal = (
    <>
      {org.mounted && (
        <Suspense>
          <OrgChartModal key={org.key} open={org.open} onClose={org.close} />
        </Suspense>
      )}
      {asking && <OpenWithModal key={ask.key} link={asking} open={ask.open} onOpen={(how) => open(asking, how)} onClose={ask.close} />}
    </>
  )

  // 아주 작은 칸 — 제목 없이 아이콘만: 1×1 하나, 1×2 둘(세로), 4×1 넷(가로). 이름은 화면낭독 · 마우스 올리기로
  if (isMini(size)) {
    return (
      <section aria-label={t.home.quickLinks.title} className={`glass flex rounded-3xl p-2 dv:rounded-xl ${className}`}>
        <ul className={`grid min-h-0 flex-1 gap-2 ${size === '4x1' ? 'grid-cols-4' : 'auto-rows-fr'}`}>
          {quickLinks.slice(0, size === '1x1' ? 1 : size === '1x2' ? 2 : 4).map((q) => (
            <li key={q.id} className="min-w-0">
              <a
                {...linkProps(q)}
                aria-label={q.title}
                title={q.title}
                className={`grid h-full place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-line transition-[background-color,color,scale] duration-200 hover:bg-accent-fill hover:text-white active:scale-95 ${DV_MINI}`}
              >
                {icon(q, 'size-6')}
              </a>
            </li>
          ))}
        </ul>
        {modal}
      </section>
    )
  }

  // 넓게(4×2) — 아이콘 넷을 한 줄로, 아래에 짧은 이름
  if (size === 'w') {
    return (
      <SmallPanel title={t.home.quickLinks.title} icon={Zap} className={className}>
        <ul className="grid min-h-0 flex-1 grid-cols-4 gap-2">
          {quickLinks.map((q) => (
            <li key={q.id} className="min-w-0">
              <a
                {...linkProps(q)}
                className="group flex h-full flex-col items-center justify-center gap-1.5 rounded-2xl transition-[scale] duration-200 active:scale-95"
              >
                <span className={`grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-line transition-colors group-hover:bg-accent-fill group-hover:text-white ${DV_TILE_ICON} dv:bg-surface-2 dv:group-hover:bg-surface-2`}>
                  {icon(q, 'size-6')}
                </span>
                <span className="max-w-full truncate text-xs font-semibold dv:font-medium dv:text-fg-muted">{q.title}</span>
              </a>
            </li>
          ))}
        </ul>
        {modal}
      </SmallPanel>
    )
  }

  // 작게 — 아이콘 2 × 2 만. 이름은 화면낭독 · 마우스 올리기로
  if (size === 's') {
    return (
      <SmallPanel title={t.home.quickLinks.title} icon={Zap} className={className}>
        <ul className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2">
          {quickLinks.map((q) => (
            <li key={q.id}>
              <a
                {...linkProps(q)}
                aria-label={q.title}
                title={q.title}
                className={`grid h-full place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-line transition-[background-color,color,scale] duration-200 hover:bg-accent-fill hover:text-white active:scale-95 ${DV_MINI}`}
              >
                {icon(q, 'size-6')}
              </a>
            </li>
          ))}
        </ul>
        {modal}
      </SmallPanel>
    )
  }

  // 크게 — 한 줄에 하나씩, 아이콘 옆에 이름 · 설명을 넓게. 보통(좁은 화면 4×3)은 두 줄 두 칸, 아이콘 옆에 이름
  // 두 칸인데 목록 폭이 좁으면(380px 아래) 이름이 몇 글자로 잘리므로 아이콘만 — 이름은 화면낭독 · 마우스 올리기로
  const wide = size === 'l'
  /** 디비전 — 380px 아래에서도 이름을 아이콘 아래로 보여 준다(위 주석) */
  const DV_NARROW = 'dv:@max-[380px]:flex-col dv:@max-[380px]:items-start dv:@max-[380px]:justify-center dv:@max-[380px]:gap-2 dv:@max-[240px]:items-center'
  // 한 화면 모드의 좁고 낮은 칸은 이름을 아래 둘 높이가 없다 — 아이콘 옆에 이름만
  const DV_LOW = 'dv:[@container(max-width:380px)_and_(min-height:136px)_and_(max-height:200px)]:flex-row! dv:[@container(max-width:380px)_and_(min-height:136px)_and_(max-height:200px)]:items-center! dv:[@container(max-width:380px)_and_(min-height:136px)_and_(max-height:200px)]:py-2!'
  // 한 화면 모드에서 두 줄이 안 들어가는 낮은 칸(135px 아래) — 바로가기는 숨기지 않고 한 줄에 넷, 아이콘 아래 이름만(목록 폭 380px 아래면 아이콘만)
  const ROW_LIST = 'fit:[@container(max-height:135px)]:grid-cols-4 fit:[@container(max-height:135px)]:gap-2'
  const ROW_TILE = 'fit:[@container(max-height:135px)]:flex-col! fit:[@container(max-height:135px)]:items-center! fit:[@container(max-height:135px)]:justify-center! fit:[@container(max-height:135px)]:gap-1! fit:[@container(max-height:135px)]:p-2!'
  const ROW_NAME = 'fit:[@container(max-height:135px)]:text-center fit:[@container(max-width:380px)_and_(max-height:135px)]:sr-only!'
  // 좁은 화면 고정 칸(size)은 높이가 정해져 있어 이름을 붙인 두 줄이 다 들어가게 줄인다 — 설명은 빼고, 아이콘 28px · 안쪽 10px.
  // 줄은 칸 높이를 나눠 채운다(auto-rows-fr) — 줄이 숨겨지거나 아래가 비지 않게
  const dvFixed = size && !wide
  // 고정 칸 목록은 넘치는 줄을 잘라 내니(overflow-hidden) 타일 테두리(ring 1px, 바깥에 그려짐)가 가장자리에서 잘린다 — 안쪽 1px 여유, 바깥 -1px 로 자리는 그대로
  const DV_FIXED_LIST = `${size ? 'dv:-m-px dv:p-px' : ''} ${dvFixed ? 'dv:auto-rows-fr dv:gap-2' : ''}`
  const DV_FIXED_TILE = dvFixed ? 'dv:@max-[380px]:gap-1.5 dv:@max-[380px]:p-2.5' : ''
  const DV_FIXED_ICON = dvFixed ? 'dv:@max-[380px]:size-7 dv:@max-[380px]:[&>svg]:size-4' : ''
  return (
    <Panel title={t.home.quickLinks.title} icon={Zap} className={className}>
      {/* 한 화면 모드에서 목록 칸 높이를 재는 틀 — 목록이 제 칸 높이로 한 줄 · 두 줄을 고른다(ROW_LIST). 그 밖에서는 없는 것과 같다 */}
      <div className="contents fit:block fit:min-h-0 fit:flex-1 fit:[container-type:size]">
        <ul ref={rows} className={`@container grid fit:h-full fit:auto-rows-fr fit:[container-type:size] ${wide ? 'grid-cols-1 gap-1.5' : `grid-cols-2 gap-2.5 ${ROW_LIST}`} ${size ? 'min-h-0 flex-1 overflow-hidden' : ''} ${DV_FIXED_LIST}`}>
          {quickLinks.map((q) => (
            <li key={q.id}>
              <a
                {...linkProps(q)}
                title={q.title}
                className={`group flex h-full items-center gap-3 rounded-2xl bg-subtle p-3 ${wide ? 'py-2.5' : `@max-[380px]:justify-center ${size ? '' : 'max-sm:flex-col max-sm:items-start max-sm:gap-2.5'} ${DV_NARROW}`} tall:flex-col tall:items-start tall:justify-between tall:p-4 ring-1 ring-line transition-[background-color,box-shadow,scale] duration-200 hover:bg-raised hover:ring-fg/15 active:scale-[0.97] ${DV_TILE} dv:tall:p-4 ${DV_LOW} ${DV_FIXED_TILE} ${ROW_TILE}`}
              >
                <span className={`grid size-10 flex-none place-items-center rounded-xl tall:size-12 bg-accent-soft text-accent transition-colors group-hover:bg-accent-fill group-hover:text-white ${DV_TILE_ICON} dv:tall:size-10 ${DV_FIXED_ICON}`}>
                  {icon(q, 'size-5')}
                </span>
                <span className={`min-w-0 max-w-full ${wide ? '' : `@max-[380px]:sr-only dv:@max-[380px]:not-sr-only dv:@max-[240px]:sr-only ${ROW_NAME}`}`}>
                  <span className="block truncate text-[15px] font-bold tall:text-base dv:text-sm dv:font-semibold dv:tall:text-sm">{q.title}</span>
                  <span className={`mt-1 block truncate text-[13px] text-muted dv:mt-0.5 dv:text-xs dv:[@container(max-width:380px)_and_(max-height:200px)]:hidden fit:[@container(max-height:135px)]:hidden ${dvFixed ? 'dv:@max-[380px]:hidden' : ''}`}>{q.description}</span>
                </span>
                {wide && <ChevronRight className="ml-auto size-5 flex-none text-muted dv:size-4 dv:text-fg-subtle" aria-hidden="true" />}
              </a>
            </li>
          ))}
        </ul>
      </div>
      {modal}
    </Panel>
  )
}

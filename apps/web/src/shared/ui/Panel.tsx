import { ChevronRight, type LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { MiniSize } from '@/shared/widget'
import { DV_CHIP, DV_SIZE, DV_TONE } from './dv'

interface PanelProps {
  title: string
  icon?: LucideIcon
  /** 제목 옆 작은 표시 (From 플로우, 총 9개 …) */
  meta?: ReactNode
  description?: string
  /** 오른쪽 위 조작 (보기 전환 …) */
  toolbar?: ReactNode
  /** 오른쪽 위 링크 (더보기 · 전체보기) */
  action?: { label: string; href: string }
  className?: string
  children: ReactNode
}

/** 패널 오른쪽 위 글자 단추 · 링크. 디비전은 카드 제목 줄의 Small 버튼(PDF 7.7) */
export const PANEL_LINK = `flex cursor-pointer items-center gap-0.5 rounded-lg px-2 py-1 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft ${DV_SIZE.sm} dv:text-brand-fg dv:hover:bg-surface-2`

/** 카드 제목 옆 아이콘 — 디비전은 바탕 칸 없이 20px fg-muted 아이콘(PDF 7.3 · 7.7) */
const DV_TITLE_ICON = 'dv:size-5 dv:rounded-none dv:bg-transparent dv:text-fg-muted'
const DV_TITLE_SVG = 'dv:size-5 dv:stroke-2'

/**
 * 대시보드의 모든 상자가 쓰는 유리 겉틀.
 * 디비전은 카드(PDF 7.7) — surface + edge + 12px 모서리, 제목 줄(좌우 20 · 상하 12, 14px SemiBold, 아래 1px line) + 본문 안쪽 20px.
 * 본문 칸은 클래식에서 display: contents 라 배치가 그대로다
 */
export function Panel({ title, icon: IconC, meta, description, toolbar, action, className = '', children }: PanelProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={`glass flex flex-col rounded-3xl p-5 sm:p-6 fit:p-5 dv:rounded-xl dv:p-0 dv:fit:p-0 ${className}`}>
      {/* 조작(toolbar)은 늘 제목 줄 오른쪽에 — 좁은 화면에서 줄이 바뀌면 제목 옆 표시가 아래로 내려간다.
          제목 줄 폭이 컨테이너(@container)라 조작 안의 글자는 칸 폭에 따라 숨길 수 있다(@max-[…]:sr-only) */}
      <div className={`@container flex items-start justify-between gap-3 ${description ? '' : 'mb-4 fit:mb-3'} dv:mb-0 dv:fit:mb-0 dv:min-h-12 dv:flex-none dv:items-center dv:border-b dv:border-line dv:px-5 dv:py-3`}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {/* 아이콘과 제목은 한 줄로 붙인다 — 따로 두면 좁은 칸에서 제목만 아랫줄로 꺾여 본문 자리를 먹는다. 모자라면 제목이 말줄임 */}
            <span className="flex min-w-0 max-w-full items-center gap-2">
              {IconC && (
                <span className={`grid size-8 flex-none place-items-center rounded-xl bg-accent-soft text-accent ${DV_TITLE_ICON}`}>
                  <IconC className={`size-[18px] ${DV_TITLE_SVG}`} strokeWidth={2.2} aria-hidden="true" />
                </span>
              )}
              <h2 id={headingId} className="min-w-0 truncate text-lg font-bold tracking-[-0.015em] dv:text-sm dv:font-semibold dv:tracking-normal">
                {title}
              </h2>
            </span>
            {/* 아주 좁은 칸은 표시를 뺀다 — 조작과 겹친다 */}
            {meta && <span className="contents @max-[14rem]:hidden">{meta}</span>}
          </div>
        </div>
        {/* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- ReactNode 라 false · '' 도 없는 것 */}
        {(toolbar || action) && (
          <div className="flex flex-none items-center gap-2">
            {toolbar}
            {action && (
              <a
                href={action.href}
                title={action.label}
                className={PANEL_LINK}
              >
                {/* 아주 좁은 칸은 화살표만 — 글자까지 두면 제목이 한두 글자로 잘린다 */}
                <span className="@max-[14rem]:sr-only">{action.label}</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
      {/* 설명은 제목 줄 아래 폭 가득 — 오른쪽 조작 옆에 끼우면 좁은 화면에서 한두 낱말씩 줄이 바뀐다 */}
      <div className="contents dv:flex dv:min-h-0 dv:flex-1 dv:flex-col dv:p-5">
        {description && <p className="mt-2 mb-4 text-[15px] text-muted fit:mb-3 dv:mt-0 dv:text-sm">{description}</p>}
        {children}
      </div>
    </section>
  )
}

/**
 * 좁은 화면의 '작게'(두 칸 중 한 칸) 위젯 겉틀 — 폭이 150px 남짓이라 제목 줄의 표시 · 조작은 빼고 아이콘과 제목만.
 * 내용은 한두 가지 핵심만 크게(iOS 작은 위젯처럼), 나머지는 누르면 여는 창에서
 */
export function SmallPanel({ title, icon: IconC, className = '', children }: { title: string; icon: LucideIcon; className?: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={`glass flex flex-col rounded-3xl p-4 dv:rounded-xl ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <span className={`grid size-7 flex-none place-items-center rounded-lg bg-accent-soft text-accent ${DV_TITLE_ICON}`}>
          <IconC className={`size-4 ${DV_TITLE_SVG}`} strokeWidth={2.2} aria-hidden="true" />
        </span>
        {/* 한 줄 말줄임 — 두 줄로 꺾이면 반 폭 칸에서 본문 자리를 먹고, 긴 영어 낱말은 가운데서 끊긴다 */}
        <h2 id={headingId} className="min-w-0 truncate text-[15px]/tight font-bold tracking-[-0.01em] dv:text-sm/tight dv:font-semibold dv:tracking-normal">
          {title}
        </h2>
      </div>
      {children}
    </section>
  )
}

/**
 * 좁은 화면의 아주 작은 칸 위젯 — 통째로 누르는 버튼 하나(그 위젯의 창을 연다).
 * 1×1 은 아이콘과 숫자, 1×2 는 아이콘 · 숫자 · 제목을 세로로, 4×1 은 아이콘 · 제목 · 한 줄 요약 · 숫자를 가로로
 */
export function MiniPanel({ size, title, icon: IconC, value, detail, onClick, className = '', children }: {
  size: MiniSize
  title: string
  icon: LucideIcon
  value?: string | number
  /** 한 줄 요약 — 4×1 에서만 보이고, 1×1 · 1×2 는 화면낭독 · 마우스 올리기로 */
  detail?: string
  onClick: () => void
  className?: string
  /** 여는 창 */
  children?: ReactNode
}) {
  const strip = size === '4x1'
  const label = [title, value, detail].filter((x) => x !== undefined && x !== '').join(', ')
  const icon = (
    <span className={`grid size-8 flex-none place-items-center rounded-xl bg-accent-soft text-accent ${DV_TITLE_ICON}`}>
      <IconC className={`size-[18px] ${DV_TITLE_SVG}`} strokeWidth={2.2} aria-hidden="true" />
    </span>
  )
  return (
    <section className={`glass flex rounded-3xl dv:rounded-xl dv:hover:border-line-strong ${className}`}>
      <button
        type="button"
        onClick={onClick}
        aria-haspopup="dialog"
        aria-label={strip ? undefined : label}
        title={strip ? undefined : label}
        className={`flex min-w-0 flex-1 cursor-pointer items-center rounded-[inherit] transition-[scale] duration-150 active:scale-[0.97] ${
          strip ? 'gap-3 px-4' : size === '1x2' ? 'flex-col justify-between px-1.5 py-4' : 'flex-col justify-center gap-1'
        }`}
      >
        {icon}
        {strip ? (
          <>
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-xs font-semibold text-muted">{title}</span>
              <span className="block truncate text-[15px] font-semibold dv:text-sm">{detail}</span>
            </span>
            {value !== undefined && <span className="flex-none text-lg font-bold tabular-nums dv:text-xl dv:font-semibold">{value}</span>}
          </>
        ) : (
          <>
            {value !== undefined && <span className={`font-bold tabular-nums dv:font-semibold ${size === '1x2' ? 'text-2xl/none dv:text-xl/none' : 'text-[15px]/none dv:text-sm/none'}`}>{value}</span>}
            {size === '1x2' && <span className="line-clamp-2 text-center text-[11px]/tight font-semibold break-keep text-muted">{title}</span>}
          </>
        )}
      </button>
      {children}
    </section>
  )
}

/**
 * 작은 위젯 안에서 누르면 창을 여는 넓은 버튼 — 남는 높이를 채우고 내용을 위아래로 벌린다.
 * 줄은 줄어들지 않는다(shrink-0) — 줄이면 말줄임 줄(line-clamp)이 눌려 글이 반쯤 잘린다. 칸이 모자라면 아래 줄을 숨긴다(useClipRows)
 */
export const SMALL_BODY = 'flex min-h-0 flex-1 cursor-pointer flex-col items-start rounded-2xl text-left transition-[scale] duration-150 active:scale-[0.97] dv:rounded-lg [&>*]:shrink-0'

/** 제목 옆 출처 표시 (From 플로우) */
export function SourceTag({ children }: { children: ReactNode }) {
  return <span className={`rounded-full bg-accent-soft px-2.5 py-0.5 text-xs whitespace-nowrap font-semibold text-accent ${DV_CHIP} ${DV_TONE.brand}`}>{children}</span>
}

/** 제목 옆 개수 표시 */
export function CountTag({ children }: { children: ReactNode }) {
  return <span className={`rounded-full bg-subtle px-2.5 py-0.5 text-xs whitespace-nowrap font-semibold text-muted ring-1 ring-line dv:tabular-nums ${DV_CHIP} ${DV_TONE.neutral}`}>{children}</span>
}

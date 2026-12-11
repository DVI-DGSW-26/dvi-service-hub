import { useInfiniteQuery } from '@tanstack/react-query'
import { Newspaper } from 'lucide-react'
import { useState } from 'react'
import { hrefOf, useClipRows } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { isMini, type StackSize } from '@/shared/widget'
import { formatDate, useTitle } from '@/shared/format'
import { newsQueries } from '../api/queries'
import { MiniPanel, Panel, SMALL_BODY, SmallPanel, LoadError, Skeleton } from '@/shared/ui'
import { NewsModal } from './NewsModal'
import { NewsThumb } from './NewsThumb'

/** 홈에 보여줄 최신 소식 수 — 대표 1건(그림) + 제목 2건. 첫 쪽(6건)에서 여기서 자른다. 크게(좁은 화면)는 두 배 = 첫 쪽 전부 */
const SHOWN = 3

/**
 * 가장 최근 소식은 그림과 함께, 그다음 2건은 제목으로. 누르면 모달로 펼친다.
 * 한 화면 모드(fit)에서는 그림이 남는 높이만큼만 차지한다.
 */
export function NewsPanel({ size, className = '' }: { size?: StackSize; className?: string }) {
  // 사내정보의 소식 목록과 같은 캐시 — 홈은 첫 쪽만 쓴다
  const { data, isPending: loading, error } = useInfiniteQuery(newsQueries.pages())
  const { t, f, lang } = useI18n()
  const title = useTitle()
  const [open, setOpen] = useState<number | null>(null)
  const news = data?.pages[0]?.items ?? []
  const total = data?.pages[0]?.total ?? 0
  // 소식이 늘어도 패널 높이는 같고, 나머지는 '전체 n건'(사내정보)에서 — 펼쳐 보기 창도 이 3건만 넘긴다
  // 좁은 화면 고정 칸은 첫 쪽 전부 — 들어가는 줄만 보인다(useClipRows). 넓은 화면 한 화면 모드의 낮은 칸도 맨 위 소식을 먼저 담고 남는 줄만
  const shown = news.slice(0, size ? undefined : SHOWN)
  const rows = useClipRows<HTMLUListElement>(true)
  // 좁은 화면 보통(4×3) · 넓게(4×2)는 대표 소식을 그림 옆에 글로 — 위에 그림을 깔 높이가 없다
  const beside = size === 'm' || size === 'w'
  const top = shown.at(0)
  const listed = shown.slice(1)
  // 넓은 화면 · 보통 · 크게의 틀 — 불러오는 동안(자리표시)과 받은 뒤가 같은 class 를 쓴다(칸이 줄 때 같은 규칙으로 줄고 숨는다)
  const BOX = `fit:flex fit:min-h-0 fit:flex-1 fit:flex-col fit:[container-type:size] ${size ? 'flex min-h-0 flex-1 flex-col' : ''}`
  const TOP = `block w-full text-left fit:flex fit:min-h-min fit:flex-1 fit:items-center fit:gap-4 ${beside ? 'flex flex-none items-center gap-3' : ''}`
  const THUMB_BOX = `block overflow-hidden rounded-2xl ring-1 ring-line dv:rounded-lg dv:[@container(max-height:220px)]:rounded-lg fit:aspect-[16/10] fit:h-full fit:max-h-[30cqw] fit:flex-none [@container(max-height:220px)]:h-auto [@container(max-height:220px)]:w-28 [@container(max-height:220px)]:rounded-xl fit:[@container(max-width:260px)]:hidden [@container(max-height:130px)]:hidden! ${beside ? 'w-32 flex-none rounded-xl dv:rounded-lg' : ''}`
  const THUMB = `w-full fit:aspect-auto fit:h-full ${beside ? 'aspect-[16/10]' : size === 'l' ? 'aspect-[16/7]' : 'aspect-[2/1]'}`
  const TEXT = `block min-w-0 fit:mt-0 ${beside ? '' : 'mt-3'}`
  const SUMMARY_HIDE = `[@container(max-height:130px)]:hidden! ${size ? 'max-sm:hidden' : ''}`
  const LIST = `mt-3 divide-y divide-line border-t border-line fit:mt-2 tall:mt-4 ${size ? 'min-h-0 flex-1 overflow-hidden' : 'flex-none fit:min-h-0 fit:shrink fit:overflow-hidden'}`
  const ROW = 'flex w-full gap-3 py-3 text-left fit:py-2.5 tall:py-3.5'
  const modal = <NewsModal news={shown} index={open} onIndexChange={setOpen} viewAll={{ href: hrefOf('info', 'news'), count: total }} />

  // 아주 작은 칸 — 아이콘, 한 줄 띠면 가장 최근 소식 제목. 누르면 펼쳐 보기
  if (isMini(size)) {
    return (
      <MiniPanel size={size} title={t.home.news.title} icon={Newspaper} detail={top ? title(top.title) : loading || error ? undefined : t.home.news.empty} onClick={() => top && setOpen(0)} className={className}>
        {modal}
      </MiniPanel>
    )
  }

  // 넓게(4×2) — 대표 소식 하나를 왼쪽 그림 · 오른쪽 제목 · 날짜로
  if (size === 'w') {
    return (
      <SmallPanel title={t.home.news.title} icon={Newspaper} className={className}>
        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : error ? (
          <LoadError error={error} className="text-sm" />
        ) : top ? (
          <button type="button" onClick={() => setOpen(0)} aria-haspopup="dialog" className={`${SMALL_BODY} @container w-full flex-row gap-3`}>
            {/* 3×2 처럼 좁은 칸은 그림 폭을 줄여 제목 · 날짜 자리를 남긴다 */}
            <NewsThumb item={top} className="aspect-[16/10] h-full max-h-24 flex-none rounded-xl dv:rounded-lg @max-[260px]:max-w-[45%]" />
            <span className="flex min-w-0 flex-1 flex-col self-stretch">
              <span className="line-clamp-2 text-[15px] font-semibold break-keep dv:text-sm">{title(top.title)}</span>
              {/* 한 줄 — 3×2 칸은 글 폭이 90px 남짓이라 날짜가 숫자 가운데서 꺾였다 */}
              <span className="mt-auto truncate pt-1 text-[13px] text-muted tabular-nums dv:text-xs">{formatDate(top.date, lang)}</span>
            </span>
          </button>
        ) : (
          <p className="text-[13px] text-muted">{t.home.news.empty}</p>
        )}
        {modal}
      </SmallPanel>
    )
  }

  // 작게 — 가장 최근 한 건을 그림과 제목으로. 누르면 펼쳐 보기
  if (size === 's') {
    return (
      <SmallPanel title={t.home.news.title} icon={Newspaper} className={className}>
        {loading ? (
          <Skeleton className="h-28 w-full" />
        ) : error ? (
          <LoadError error={error} className="text-sm" />
        ) : top ? (
          <button type="button" onClick={() => setOpen(0)} aria-haspopup="dialog" className={SMALL_BODY}>
            {/* 2×2 칸에 그림 · 제목 두 줄까지 — 날짜는 넓게 이상에서 */}
            <NewsThumb item={top} className="h-12 w-full flex-none rounded-xl dv:rounded-lg" />
            <span className="mt-2 line-clamp-2 text-sm font-semibold break-keep">{title(top.title)}</span>
          </button>
        ) : (
          <p className="text-[13px] text-muted">{t.home.news.empty}</p>
        )}
        {modal}
      </SmallPanel>
    )
  }

  return (
    <Panel
      title={t.home.news.title}
      icon={Newspaper}
      // 전체 소식은 사내정보 페이지에서 — 가자마자 첫 소식을 펼쳐 넘겨 보고(#/info/news), 닫으면 그림과 함께 훑어본다
      action={news.length > 0 ? { label: f(t.home.news.viewAll, { count: total }), href: hrefOf('info', 'news') } : undefined}
      className={`fit:overflow-hidden ${className}`}
    >
      {loading ? (
        // 불러오는 동안도 실제와 같은 틀 — 그림 자리 · 글 줄이 칸 크기에 따라 같은 규칙으로 줄고 숨는다
        <div className={BOX} role="status" aria-label={t.common.loading}>
          <div className={TOP}>
            <div className={THUMB_BOX}>
              <Skeleton className={`rounded-none dv:rounded-none ${THUMB}`} />
            </div>
            <div className={`${TEXT} flex-1 space-y-2`}>
              <Skeleton className="h-5 w-4/5 rounded-md" />
              <Skeleton className={`h-4 rounded-md ${SUMMARY_HIDE}`} />
              <Skeleton className="h-3 w-1/4 rounded-md" />
            </div>
          </div>
          <ul ref={rows} className={LIST}>
            {[0, 1].map((i) => (
              <li key={i} className={`${ROW} items-center`}>
                <Skeleton className="h-4 flex-1 rounded-md" />
                <Skeleton className="h-3 w-16 flex-none rounded-md" />
              </li>
            ))}
          </ul>
        </div>
      ) : error ? (
        <LoadError error={error} />
      ) : top ? (
        // 한 화면 모드: 칸이 넓고 낮아 위에 그림을 깔면 띠처럼 잘린다. 그림을 왼쪽에 제 비율(16:10)로 두고
        // (높이 = 남는 높이와 칸 폭 48% 에 맞는 높이(30cqw) 중 작은 쪽), 아주 낮으면 작은 그림으로 줄이고, 아주 좁으면 그림을 빼 제목에 폭을 준다.
        // 아주 낮으면(130px 아래) 그림 · 요약을 빼고 제목은 한 줄.
        // 맨 위 소식은 글 높이 아래로 줄지 않는다(min-h-min) — 줄면 가운데 정렬된 글이 위 머리줄 · 아래 목록을 덮는다. 모자란 높이는 목록이 줄을 덜 보여 내준다(docs/widget-overflow.md)
        <div className={BOX}>
          <button type="button" onClick={() => setOpen(0)} aria-haspopup="dialog" className={`group cursor-pointer transition-[scale] duration-150 active:scale-[0.99] ${TOP}`}>
            <span className={THUMB_BOX}>
              <NewsThumb item={top} className={`transition-transform duration-300 group-hover:scale-[1.03] ${THUMB}`} />
            </span>
            <span className={TEXT}>
              <span className="line-clamp-2 font-bold group-hover:text-accent dv:text-base dv:font-semibold [@container(max-height:130px)]:line-clamp-1">{title(top.title)}</span>
              <span className={`mt-1 line-clamp-2 text-sm/relaxed text-muted tall:line-clamp-3 dv:[@container(max-width:300px)_and_(min-height:221px)]:line-clamp-3 [@container(max-height:220px)]:line-clamp-1 ${SUMMARY_HIDE}`}>
                {top.summary}
              </span>
              <span className="mt-1.5 block text-[13px] text-muted tabular-nums dv:text-xs">{formatDate(top.date, lang)}</span>
            </span>
          </button>

          {listed.length > 0 && (
            <ul ref={rows} className={LIST}>
              {listed.map((n, i) => (
                <li key={n.id}>
                  <button type="button" onClick={() => setOpen(i + 1)} aria-haspopup="dialog" className={`group cursor-pointer items-baseline ${ROW}`}>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold group-hover:text-accent dv:text-sm dv:font-medium">{title(n.title)}</span>
                    <span className="flex-none text-[13px] text-muted tabular-nums dv:text-xs">{formatDate(n.date, lang)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="py-4 text-base text-muted dv:text-sm">{t.home.news.empty}</p>
      )}

      {modal}
    </Panel>
  )
}

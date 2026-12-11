import { ChevronRight } from 'lucide-react'
import { useId, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { formatDate, useTitle } from '@/shared/format'
import type { NewsItem } from '@/shared/types'
import { useLastIndex } from '@/shared/hooks'
import { DV_BUTTON, DV_MODAL_EYEBROW, DV_MODAL_TITLE, DV_SIZE, ImageViewer, Modal, OpenLink, Pager } from '@/shared/ui'
import { NewsThumb } from './NewsThumb'

interface NewsModalProps {
  news: NewsItem[]
  /** 보고 있는 소식. null 이면 닫힘 */
  index: number | null
  onIndexChange: (i: number | null) => void
  /** 홈에서 열었을 때 — 창에는 최신 몇 건만 있으니 '전체 n건'(사내정보)으로 가는 링크를 둔다 */
  viewAll?: { href: string; count: number }
  /** 넘기기의 전체 수 — 아직 받지 않은 소식까지(사내정보). 받은 것보다 뒤로 넘기면 onIndexChange 를 받은 쪽이 이어 받는다. 없으면 news 수 */
  count?: number
}

/**
 * 사내 소식 펼쳐 보기. 이전 · 다음으로 넘기고, 아래 목록에서 다른 소식을 고른다.
 * 넓은 화면에서는 왼쪽에 그림을 크게, 오른쪽에 글을 두고 글만 스크롤한다.
 */
export function NewsModal({ news, index, onIndexChange, viewAll, count = news.length }: NewsModalProps) {
  const titleId = useId()
  const { t, f, lang } = useI18n()
  const title = useTitle()
  const shown = useLastIndex(index, news.length)
  // 소식이 없으면 shown 이 -1 이다
  const item = news[shown] as NewsItem | undefined
  // 큰 그림을 눌러 화면 가득 — 키워서 볼 수 있다
  const [zoom, setZoom] = useState(false)
  const big = item && (item.imageLarge ?? item.image)
  const thumbClass = 'aspect-[16/8] w-full @2xl:aspect-auto @2xl:h-full'

  return (
    <Modal open={index !== null} onClose={() => onIndexChange(null)} labelledBy={titleId} wide className="lg:h-[64dvh]">
      {item && (
        <>
          {/* 다른 소식으로 넘기면 맨 위부터(key) */}
          <div key={shown} className="min-h-0 flex-1 overflow-y-auto overscroll-contain @2xl:grid @2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @2xl:overflow-hidden">
            {big ? (
              <button type="button" onClick={() => setZoom(true)} aria-label={t.common.viewImage} className={`block cursor-zoom-in ${thumbClass}`}>
                <NewsThumb item={item} large className="size-full" />
              </button>
            ) : (
              <NewsThumb item={item} large className={thumbClass} />
            )}

            <div className="p-6 sm:p-8 @2xl:overflow-y-auto @2xl:overscroll-contain @2xl:p-10 @2xl:pt-14">
              <p className={`text-[15px] font-semibold text-accent tabular-nums ${DV_MODAL_EYEBROW}`}>{formatDate(item.date, lang)}</p>
              <h2 id={titleId} className={`mt-2 text-[clamp(22px,2.4vw,28px)]/[1.3] font-bold tracking-[-0.025em] text-balance ${DV_MODAL_TITLE}`}>
                {title(item.title)}
              </h2>
              {/* 요약은 행사 설명, 본문은 행사 메모(notes)를 줄바꿈(\n)으로 이은 일반 글자 — 서로 다른 내용이라 둘 다(명세 6.2).
                  요약이 비면 서버가 본문 앞 150자를 요약으로 주니, 그때는 본문만 한 번 */}
              {/* eslint-disable-next-line @typescript-eslint/prefer-optional-chain -- ?. 는 빈 본문('')을 거르지 못한다 */}
              {item.body && item.body.startsWith(item.summary) ? (
                <p className="mt-4 text-[17px]/[1.75] whitespace-pre-line text-fg/90 select-text dv:text-sm/[1.75] dv:text-fg">{item.body}</p>
              ) : (
                <>
                  <p className="mt-4 text-[17px]/[1.75] whitespace-pre-line text-fg/90 select-text dv:text-sm/[1.75] dv:text-fg">{item.summary}</p>
                  {item.body && <p className="mt-3 text-[15px]/[1.7] whitespace-pre-line text-muted select-text dv:text-sm/[1.7]">{item.body}</p>}
                </>
              )}

              {news.length > 1 && (
                <section aria-label={t.home.news.others} className="mt-8 border-t border-line pt-6 dv:mt-6 dv:pt-5">
                  <h3 className="mb-3 text-base font-bold dv:font-semibold">{t.home.news.others}</h3>
                  <ul className="space-y-2">
                    {news.map((n, i) =>
                      i === shown ? null : (
                        <li key={n.id}>
                          <button
                            type="button"
                            onClick={() => onIndexChange(i)}
                            className="flex w-full cursor-pointer items-center gap-4 rounded-2xl p-2 text-left transition-[background-color,scale] duration-150 hover:bg-subtle active:scale-[0.99] dv:gap-3 dv:rounded-lg"
                          >
                            <NewsThumb item={n} className="aspect-[16/10] w-24 flex-none rounded-xl dv:rounded-lg" />
                            <span className="min-w-0">
                              <span className="block truncate text-base font-semibold dv:text-sm">{title(n.title)}</span>
                              <span className="mt-1 block text-sm text-muted tabular-nums dv:mt-0.5 dv:text-xs">{formatDate(n.date, lang)}</span>
                            </span>
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                </section>
              )}

              {viewAll && (
                <a
                  href={viewAll.href}
                  className={`mt-6 flex min-h-11 items-center justify-center gap-1 rounded-xl text-[15px] font-semibold text-accent ring-1 ring-line transition-[background-color,scale] duration-150 hover:bg-accent-soft active:scale-[0.98] ${DV_SIZE.md} ${DV_BUTTON.secondary} dv:mt-5`}
                >
                  {f(t.home.news.viewAll, { count: viewAll.count })}
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* 원문 · 이전 · 다음은 창 아래에 고정 — 본문 길이에 따라 오르내리지 않게 */}
          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4 sm:px-8 dv:gap-2">
            <OpenLink href={item.url} label={t.home.news.original} />
            {count > 1 && <Pager index={shown} count={count} onChange={onIndexChange} prevLabel={t.home.news.prev} nextLabel={t.home.news.next} />}
          </div>
          {zoom && big && <ImageViewer src={big} onClose={() => setZoom(false)} />}
        </>
      )}
    </Modal>
  )
}

import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronRight, Newspaper, Network } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NewsModal, NewsThumb, NEWS_PAGE, newsQueries } from '@/features/news'
import { OrgChartModal } from './OrgChartModal'
import { unitCount } from '../lib/orgMatch'
import { PANEL_LINK, Panel, LoadError, PageTitle, Skeleton, SkeletonLine } from '@/shared/ui'
import { orgChart } from '../lib/orgChart'
import { hrefOf } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { formatDate, useTitle } from '@/shared/format'

/**
 * 사내정보: 사내 소식 + 조직도(창). 규정 · 매뉴얼 같은 분류는 아직 자료가 없어 두지 않는다.
 * #/info/org 로 오면(홈 바로가기를 새 탭으로 연 경우) 조직도 창을, #/info/news 로 오면(홈 소식의 '전체 n건') 첫 소식 창을 바로 연다.
 */
export function InfoPage({ categoryId }: { categoryId?: string }) {
  const { t, f, lang } = useI18n()
  const title = useTitle()
  // 소식은 한 쪽(6건)씩 받고 '더 보기'로 다음 쪽을 이어 받는다 — 홈 패널과 같은 캐시
  const news = useInfiniteQuery(newsQueries.pages())
  const all = news.data?.pages.flatMap((p) => p.items) ?? []
  const total = news.data?.pages[0]?.total ?? 0
  const left = Math.max(0, total - all.length)
  // #/info/org · #/info/news 로 들어오면 주소는 곧바로 사내정보로 바꿔 두고 그 창만 띄운다 — 새로고침해도 다시 뜨지 않고,
  // 뒤로 가기는 창을 닫는다(Modal 이 쌓는 기록). 창이 기록을 쌓기(자식 effect) 전에 바꿔야 해서 처음 그릴 때 한다
  const [arrived] = useState(() => {
    if (categoryId !== 'org' && categoryId !== 'news') return undefined
    history.replaceState(history.state, '', hrefOf('info'))
    return categoryId
  })
  const [openNews, setOpenNews] = useState<number | null>(arrived === 'news' ? 0 : null)
  // 받은 소식보다 뒤로 넘기면(받은 끝에서 다음 · 첫 소식에서 이전) 그 자리까지 이어 받은 뒤 연다. 못 받으면 그 자리에 머문다
  const showNews = async (i: number | null) => {
    let r: { data?: typeof news.data; hasNextPage: boolean } = news
    while (i !== null && i >= (r.data?.pages.flatMap((p) => p.items).length ?? 0) && r.hasNextPage) {
      const next = await news.fetchNextPage({ cancelRefetch: false })
      if (next.isError) return
      r = next
    }
    setOpenNews(i)
  }
  // 창으로 넘겨 보다 받은 끝에서 둘째 안으로 오면 다음 쪽을 미리 받아 둔다 — 다음을 눌러도 기다리지 않게
  useEffect(() => {
    if (openNews !== null && openNews >= all.length - 2 && news.hasNextPage && !news.isFetchingNextPage) void news.fetchNextPage()
  }, [openNews, all.length, news])
  const [org, setOrg] = useState(arrived === 'org')
  const [orgMounted, setOrgMounted] = useState(org)
  // 처음 열 때 고를 팀 (조직도 패널의 팀 칸을 누른 경우)
  const [orgTeam, setOrgTeam] = useState<string>()
  const openOrg = (team?: string) => {
    setOrgTeam(team)
    setOrgMounted(true)
    setOrg(true)
  }
  // 사내정보를 보는 중에 #/info/org · #/info/news 로 오면 — 주소가 아직 그대로일 때만(위에서 바꿨으면 건너뛴다)
  useEffect(() => {
    if ((categoryId !== 'org' && categoryId !== 'news') || location.hash === hrefOf('info')) return
    history.replaceState(history.state, '', hrefOf('info'))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소(#/info/org)가 바뀐 뒤에 창을 연다 — 바깥 변화에 맞추는 일
    if (categoryId === 'org') openOrg()
    else setOpenNews(0)
  }, [categoryId])

  return (
    <>
      <PageTitle title={t.info.title} description={t.info.description} />

      <OrgPanel onOpen={openOrg} className="mb-5 dv:mb-4" />

      <Panel title={t.info.news} icon={Newspaper}>
        {news.isPending ? (
          // 받은 뒤와 같은 카드 틀(그림 · 제목 · 요약 두 줄 · 날짜)을 첫 화면에 보일 만큼만 — 휴대폰 두 장, 넓으면 한 줄.
          // 한 쪽(6건)을 다 그리면 휴대폰에서 2000px 가까이 되어, 받지 못하면(오류 문구 한 줄) 화면 가득한 상자가 크게 줄었다
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label={t.common.loading}>
            {[0, 1, 2].map((i) => (
              <li key={i} className={i === 2 ? 'max-xl:hidden' : ''} aria-hidden="true">
                <Skeleton className="aspect-[16/9] w-full rounded-2xl dv:rounded-xl" />
                <SkeletonLine className="mt-3 text-[17px] dv:text-base" width="w-4/5" />
                <SkeletonLine className="mt-1 text-[15px]/relaxed dv:text-sm/relaxed" />
                <SkeletonLine className="text-[15px]/relaxed dv:text-sm/relaxed" width="w-3/5" />
                <SkeletonLine className="mt-1.5 text-sm" width="w-24" />
              </li>
            ))}
          </ul>
        ) : news.isError ? (
          <LoadError error={news.error} />
        ) : all.length === 0 ? (
          // 받았는데 0건 — 빈 칸만 두면 아직 받는 중인지 고장인지 알 수 없다. 홈 위젯과 같은 문구
          <p className="py-4 text-base text-muted dv:text-sm">{t.home.news.empty}</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {all.map((n, i) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => setOpenNews(i)}
                  aria-haspopup="dialog"
                  className="group block w-full cursor-pointer text-left transition-[scale] duration-150 active:scale-[0.99]"
                >
                  <span className="block overflow-hidden rounded-2xl ring-1 ring-line dv:rounded-xl">
                    <NewsThumb item={n} className="aspect-[16/9] w-full transition-transform duration-300 group-hover:scale-[1.03]" />
                  </span>
                  <span className="mt-3 block text-[17px] font-bold group-hover:text-accent dv:text-base dv:font-semibold">{title(n.title)}</span>
                  <span className="mt-1 line-clamp-2 text-[15px]/relaxed text-muted dv:text-sm/relaxed">{n.summary}</span>
                  <span className="mt-1.5 block text-sm text-muted tabular-nums">{formatDate(n.date, lang)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {news.hasNextPage && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => void news.fetchNextPage()}
              disabled={news.isFetchingNextPage}
              className="h-11 cursor-pointer rounded-xl px-5 text-[15px] font-semibold ring-1 ring-line transition-[background-color,scale,opacity] duration-150 hover:bg-subtle active:scale-95 disabled:cursor-wait disabled:opacity-60 dv:h-10 dv:rounded-md dv:bg-surface dv:px-4 dv:text-sm dv:text-fg-muted dv:ring-line-strong dv:hover:bg-surface-2 dv:hover:text-fg dv:active:scale-100 dv:disabled:bg-surface-3 dv:disabled:text-fg-faint dv:disabled:opacity-100 dv:disabled:ring-transparent"
            >
              {news.isFetchingNextPage ? t.common.loading : f(t.info.moreNews, { count: Math.min(NEWS_PAGE, left), left })}
            </button>
          </div>
        )}
        {/* 바로 열기(#/info/news)는 소식을 받은 뒤에 — 빈 창이 먼저 뜨지 않게 */}
        <NewsModal news={all} index={all.length ? openNews : null} onIndexChange={(i) => void showNews(i)} count={Math.max(total, all.length)} />
      </Panel>
      {orgMounted && (
        <OrgChartModal
          open={org}
          team={orgTeam}
          onClose={() => setOrg(false)}
        />
      )}
    </>
  )
}

/**
 * 조직도 미리보기 — 팀 이름을 칩으로 늘어놓고, 누르면 조직도 창에서 그 팀을 보여준다.
 * 큰 그림은 창에서만 그린다 (페이지에 그대로 두면 소식이 한참 아래로 밀린다).
 */
function OrgPanel({ onOpen, className = '' }: { onOpen: (team?: string) => void; className?: string }) {
  const { t, f } = useI18n()
  const teams = orgChart.teams
  const units = teams.reduce((n, team) => n + unitCount(team), 0)

  return (
    <Panel
      title={t.info.org.title}
      icon={Network}
      description={f(t.info.org.summary, { teams: teams.length, units })}
      toolbar={
        <button
          type="button"
          onClick={() => onOpen()}
          aria-haspopup="dialog"
          title={t.info.org.open}
          className={PANEL_LINK}
        >
          {/* 좁은 머리줄(360px 휴대폰 클래식)은 화살표만 — 글자까지 두면 영어 제목(Organization chart)이 말줄임으로 잘린다. Panel 의 링크와 같은 방식 */}
          <span className="@max-[19rem]:sr-only">{t.info.org.open}</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      }
      className={className}
    >
      <ul className="flex flex-wrap gap-2">
        {teams.map((team) => (
          <li key={team.id}>
            <button
              type="button"
              onClick={() => onOpen(team.id)}
              aria-haspopup="dialog"
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-subtle px-3.5 py-2.5 ring-1 ring-line transition-[background-color,scale] duration-150 hover:bg-raised active:scale-[0.97] dv:rounded-lg dv:px-3 dv:hover:bg-surface dv:hover:ring-line-strong dv:active:scale-100"
            >
              <span className="text-[15px] font-bold dv:text-sm dv:font-semibold">{team.name}</span>
              <span className="text-[13px] text-muted dv:text-xs">{f(t.info.org.units, { count: unitCount(team) })}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

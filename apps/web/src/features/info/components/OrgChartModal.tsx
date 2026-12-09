import { useEffect, useId, useRef, useState } from 'react'
import { orgChart } from '../lib/orgChart'
import { useI18n } from '@/shared/i18n'
import { SearchBox, Modal, useOpenedBody } from '@/shared/ui'
import { OrgChartView } from './OrgChartView'
import { orgMatch, unitCount } from '../lib/orgMatch'

/**
 * 조직도 창 — 오늘의 일정 창과 같은 틀(위 머리말 · 검색, 왼쪽 목록, 오른쪽 본문).
 * 왼쪽 팀을 누르면 그 팀으로 옮겨 강조하고, 검색하면 맞는 팀 · 파트만 또렷하게 남긴다.
 */
export function OrgChartModal({ open, onClose, team }: { open: boolean; onClose: () => void; /** 열 때 고를 팀 id */ team?: string }) {
  const titleId = useId()
  const { t, f } = useI18n()
  const teams = orgChart.teams
  const bodyRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<string>()
  const units = teams.reduce((n, team) => n + unitCount(team), 0)
  const listed = teams.filter((team) => orgMatch(team, query).any)

  const focusTeam = (id: string) => {
    setActive(id)
    // 나무 · 카드 둘 다 그려 두고 창 폭에 따라 하나만 보이므로, 보이는 쪽으로 옮긴다
    const target = [...(bodyRef.current?.querySelectorAll<HTMLElement>(`[data-team="${id}"]`) ?? [])].find((el) => el.offsetParent !== null)
    target?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }

  // 조직도(나무 · 카드)는 시트가 다 열린 뒤에 그린다 — 처음 그림 · 올라오는 도중의 그림이 무거워 시트가 늦게 나오거나 멈췄다(shared/ui 의 useOpenedBody)
  const body = useOpenedBody(open, bodyRef)

  // 열 때마다 빈 검색
  useEffect(() => {
    if (!open) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 열 때마다 검색 · 고른 팀을 처음으로 되돌린다
    setQuery('')
    setActive(team)
  }, [open, team])

  // 팀을 정해 열었으면 조직도가 그려진 뒤 그 팀으로
  useEffect(() => {
    if (!open || !body || !team) return
    const id = requestAnimationFrame(() => focusTeam(team))
    return () => cancelAnimationFrame(id)
    // focusTeam 은 여는 순간의 것만 쓴다 — deps 에 넣지 않는다
  }, [open, body, team])

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} wide className="lg:h-[70dvh]">
      <div className="flex flex-none flex-wrap items-end justify-between gap-4 border-b border-line p-6 pr-16 sm:p-8 sm:pr-20 dv:px-6 dv:py-5 dv:pr-16 dv:sm:px-6 dv:sm:py-5 dv:sm:pr-16">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-accent dv:text-sm">{t.info.title}</p>
          <h2 id={titleId} className="mt-2 text-[clamp(22px,2.4vw,28px)]/[1.3] font-bold tracking-[-0.025em] dv:mt-1 dv:text-xl dv:font-semibold dv:tracking-normal">
            {t.info.org.title}
          </h2>
          <p className="mt-1.5 text-base text-muted dv:mt-1 dv:text-sm">{f(t.info.org.summary, { teams: teams.length, units })}</p>
        </div>
        <SearchBox
          value={query}
          onChange={(q) => {
            setQuery(q)
            setActive(undefined)
          }}
          label={t.info.org.search}
          placeholder={t.info.org.searchPlaceholder}
          className="w-full sm:w-80"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col @2xl:flex-row">
        {/* 팀 목록 — 좁은 화면에서는 가로로 넘긴다 */}
        <nav aria-label={t.info.org.teams} className="flex-none border-b border-line @2xl:w-60 @2xl:border-r @2xl:border-b-0">
          <ul className="flex gap-1.5 overflow-x-auto p-3 [scrollbar-width:none] @2xl:h-full @2xl:[scrollbar-width:auto] @2xl:flex-col @2xl:overflow-y-auto @2xl:overscroll-contain">
            {listed.map((team) => {
              const on = team.id === active
              return (
                <li key={team.id} className="flex-none">
                  <button
                    type="button"
                    onClick={() => focusTeam(team.id)}
                    aria-current={on ? 'true' : undefined}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-[background-color,color,scale] duration-150 active:scale-[0.98] dv:h-10 dv:rounded-lg dv:px-3 dv:py-0 dv:active:scale-100 ${
                      on ? 'bg-accent-fill text-white dv:shadow-md' : 'hover:bg-subtle dv:text-fg-muted dv:hover:text-fg'
                    }`}
                  >
                    <span className="text-[15px] font-bold whitespace-nowrap dv:text-sm dv:font-semibold">{team.name}</span>
                    <span className={`text-sm font-semibold whitespace-nowrap tabular-nums ${on ? 'text-white/90' : 'text-muted'}`}>
                      {f(t.info.org.units, { count: unitCount(team) })}
                    </span>
                  </button>
                </li>
              )
            })}
            {!listed.length &&<li className="px-2 py-2 text-sm text-muted">{f(t.info.org.noResults, { query: query.trim() })}</li>}
          </ul>
        </nav>

        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6">
          {body && <OrgChartView query={query} active={active} />}
        </div>
      </div>
    </Modal>
  )
}

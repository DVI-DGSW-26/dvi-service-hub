import { ChevronLeft, ChevronRight } from 'lucide-react'
import { hrefOf, type Page } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { NAV_ITEMS } from '../lib/navItems'
import { Brand } from './Sidebar'

interface DvSidebarProps {
  page: Page
  collapsed: boolean
  onToggleCollapsed: () => void
}

/** 단독 메뉴 한 줄 (PDF 0.1 참조 코드) — 활성은 brand 채움, 그 밖은 회색 글자에 hover 만 surface-2 */
const ITEM = 'flex h-12 items-center gap-3 rounded-lg text-[0.9375rem]'
const ON = 'bg-brand font-bold text-on-brand shadow-md'
const OFF = 'font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

/**
 * 디비전 디자인의 사이드바 — 화면 높이 전체에 붙은 흰 판(헤더와 같은 바탕). 메뉴는 1단 넷이라 '단독 메뉴' 모양만 쓴다.
 * 메뉴 · 화면 이동 · 접기 상태는 클래식 사이드바와 같다. 물방울 드래그는 없고 평소 링크다.
 */
export function DvSidebar({ page, collapsed, onToggleCollapsed }: DvSidebarProps) {
  const { t } = useI18n()
  const toggleLabel = collapsed ? t.layout.sidebar.expand : t.layout.sidebar.collapse

  return (
    <aside
      className={`sidebar-scope fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface lg:flex ${collapsed ? 'w-18' : 'w-64'}`}
    >
      {/* 로고 영역 — 헤더와 같은 높이. 접힌 폭에는 로고만 들어가 ‹ 버튼은 오른쪽 테두리에 걸친다 */}
      <div className={`relative flex h-24 flex-none items-center ${collapsed ? 'justify-center' : 'gap-2 pr-4 pl-6'}`}>
        <div className={collapsed ? '' : 'min-w-0 flex-1'}>
          <Brand compact={collapsed} />
        </div>
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          title={toggleLabel}
          className={
            collapsed
              ? 'absolute top-1/2 -right-3 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-line bg-surface text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'
              : 'grid size-8 flex-none cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'
          }
        >
          {collapsed ? <ChevronRight className="size-4" aria-hidden="true" /> : <ChevronLeft className="size-5" aria-hidden="true" />}
        </button>
      </div>

      <nav aria-label={t.layout.mainNav} className="flex-1 overflow-y-auto px-4 pb-4">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ page: p, icon: I }) => {
            const label = t.layout.pages[p]
            const on = p === page
            return (
              <li key={p}>
                <a
                  href={hrefOf(p)}
                  aria-current={on ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  className={`${ITEM} ${collapsed ? 'justify-center' : 'px-3'} ${on ? ON : OFF}`}
                >
                  <I className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  {/* 접혀도 글자는 남겨 둔다 — 화면낭독기가 메뉴 이름으로 읽는다 */}
                  <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}

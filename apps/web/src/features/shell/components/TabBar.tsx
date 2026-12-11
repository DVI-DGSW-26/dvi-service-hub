import { Check, RotateCcw } from 'lucide-react'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Decor } from '@/features/decor'
import { hrefOf, useMedia, type Page } from '@/shared/hooks'
import { BOARD } from '@/shared/constants'
import { useLiquidNav } from '../hooks/useLiquidNav'
import { useSwipeTabs } from '../hooks/useSwipeTabs'
import { useI18n } from '@/shared/i18n'
import { DecorMenu } from '@/features/decor'
import { CarryChip, LiquidBlobs } from './LiquidParts'
import { PullRefresh } from './PullRefresh'
import { NAV_ITEMS } from '../lib/navItems'

// 아래 내비 바(앱은 그 뒤까지 그린다) · 홈 표시줄 위에 띄운다 — 바를 그 아래로 늘리면 3버튼 내비 바를 덮는다(S26).
// 높이는 그대로라 탭 바 위에 놓는 것들(bottom-[calc(5.25rem+inset)])은 고치지 않는다
const BAR = 'tab-bar glass-chrome fixed left-[calc(0.75rem+var(--safe-left))] right-[calc(0.75rem+var(--safe-right))] bottom-[calc(0.75rem+var(--safe-bottom))] z-30 rounded-[22px] p-1.5 lg:hidden dv:rounded-2xl'
/**
 * 탭 한 칸의 모양 — 아이콘 위 · 글자 아래. 글자는 rem 이라 글자 크기 설정을 따르고, 넘치면 말줄임 대신 줄 간격을 좁혀 낱말 사이에서 두 줄로 감싼다(낱말 가운데서는 꺾지 않는다).
 * 낱말 하나가 칸보다 길면(큰 글자 크기) 네 칸 글자를 같이 줄인다(--tab-fit, useFitLabels). 칸은 h-full 로 줄(grid)의 높이를 채워, 한 칸만 두 줄이 돼도 네 칸 높이가 같다
 */
// 낮은 화면(휴대폰 가로 등, 높이 500px 아래)은 아이콘 옆에 글자 — 탭 바가 60px 에서 48px 로 낮아진다. 가로라 칸 폭은 넉넉하다
const CELL =
  'flex h-full min-h-12 w-full flex-col items-center justify-center gap-0.5 [@media(max-height:500px)]:min-h-9 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-1.5 rounded-2xl text-center text-[calc(0.6875rem*var(--tab-fit,1))]/[1.15] font-semibold [overflow-wrap:normal] dv:rounded-xl dv:text-[calc(0.75rem*var(--tab-fit,1))]/[1.15]'

/**
 * 큰 글자 크기(브라우저 글자 크기 · 앱의 휴대폰 글자 크기)에서 가장 긴 낱말이 칸보다 넓으면 그만큼 네 칸 글자를 같이 줄인다 — 넘친 글자가 옆 칸 글자와 겹쳤다.
 * 앱 WebView 의 글자 크기는 계산된 글자 크기에 배율을 곱해 CSS(rem · cqi)만으로는 막을 수 없어, 그려진 너비를 재서 맞춘다. 화면 폭 · 언어 · 글꼴이 바뀌면 다시 잰다
 */
function useFitLabels(list: RefObject<HTMLUListElement | null>, key: string) {
  useLayoutEffect(() => {
    const ul = list.current
    if (!ul) return
    const fit = () => {
      ul.style.removeProperty('--tab-fit')
      let k = 1
      // 칸(li) 안 글자 span — 낱말 하나가 칸보다 길면 span 이 그 낱말만큼 넓어진다(꾸미기 메뉴는 감싼 div 째 넓어져 li 와 잰다)
      for (const span of ul.querySelectorAll<HTMLElement>(':scope > li > * > span, :scope > li > * > button > span')) {
        const cell = span.closest('li')?.clientWidth ?? 0
        // 글자 끝의 1px 남짓(반올림 · 글리프 삐침)까지 칸 안에 — 2px 여유
        if (cell && span.offsetWidth > cell - 2) k = Math.min(k, (cell - 2) / span.offsetWidth)
      }
      if (k < 1) ul.style.setProperty('--tab-fit', String(Math.floor(k * 100) / 100))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(ul)
    void document.fonts.ready.then(fit)
    return () => ro.disconnect()
  }, [list, key])
}
/** 편집 탭 바 한 칸. 꾸미기 단추(DecorMenu)는 휴대폰에서 글자를 숨기므로 여기서는 다시 보인다 */
const ITEM = `${CELL} cursor-pointer transition-[background-color,color,scale] duration-150 active:scale-95 [&>span]:not-sr-only`

/**
 * 좁은 화면 홈 편집 중의 탭 바 — 같은 자리 · 같은 네 칸을 배경 · 인사 카드 이미지 · 기본 배치 · 완료로 바꿔 쓴다.
 * 빈 곳을 눌러도 편집이 끝난다(App). 그림 위치 조정 중에는 조정 막대(EditDock)가 이 자리에 온다
 */
export function EditTabBar({ decor, onReset, onDone }: { decor: Decor; onReset: () => void; onDone: () => void }) {
  const { t, lang } = useI18n()
  const listRef = useRef<HTMLUListElement>(null)
  useFitLabels(listRef, lang)
  return (
    <div role="toolbar" aria-label={t.widgets.dock} className={BAR}>
      {/* [&>li]:grid — 꾸미기 메뉴는 단추를 한 겹 감싸서, 감싼 칸도 줄 높이를 채워야 네 칸 높이가 같다 */}
      <ul ref={listRef} className="grid grid-cols-4 [&>li]:grid">
        <li>
          <DecorMenu kind="wallpaper" decor={decor} className={`${ITEM} text-muted`} />
        </li>
        <li>
          <DecorMenu kind="hero" decor={decor} className={`${ITEM} text-muted`} />
        </li>
        <li>
          <button type="button" onClick={onReset} title={t.widgets.reset} className={`${ITEM} text-muted`}>
            <RotateCcw className="size-5" aria-hidden="true" />
            <span>{t.widgets.resetShort}</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={onDone} className={`${ITEM} bg-accent-fill text-white`}>
            <Check className="size-5" strokeWidth={2.4} aria-hidden="true" />
            <span>{t.widgets.done}</span>
          </button>
        </li>
      </ul>
    </div>
  )
}

/**
 * 좁은 화면 하단에 떠 있는 유리 탭바 — 엄지로 닿는 곳에 주 메뉴를 둔다.
 * 사이드바와 같은 물방울 선택 표시: 탭을 누른 채 좌우로 끌면 방울이 떨어져 나와 따라오고,
 * 닿는 탭으로 화면이 바뀐다. 튕기듯 놓으면 그 속도로 멈출 자리에 가장 가까운 탭으로 간다.
 */
export function TabBar({ page }: { page: Page }) {
  const { t, lang } = useI18n()
  const active = NAV_ITEMS.findIndex((n) => n.page === page)
  // 탭 바가 보이는 동안(좁은 화면 · 편집 아닐 때)은 본문을 옆으로 밀어도 탭이 넘어가고, 맨 위에서 당기면 새로 고친다
  const narrow = !useMedia(BOARD)
  useSwipeTabs(page, narrow)
  const { listRef, dropRef, chipRef, anchorRefs, lit, dragging, carry, onPointerDown, onDragStart } = useLiquidNav({
    axis: 'x',
    active,
    onCommit: (i) => {
      location.hash = hrefOf(NAV_ITEMS[i].page)
    },
  })
  useFitLabels(listRef, lang)

  return (
    <>
      <nav
        data-liquid-root
        aria-label={t.layout.mainNav}
        className={BAR}
      >
        <div className="relative">
          <LiquidBlobs dropRef={dropRef} anchorRefs={anchorRefs} rounded="rounded-2xl dv:rounded-xl" />

          {/* touch-none: 좌우로 끄는 동안 브라우저가 화면을 밀거나 뒤로 가지 않게 */}
          <ul ref={listRef} onPointerDown={onPointerDown} onDragStart={onDragStart} className="relative grid grid-cols-4 touch-none select-none">
            {NAV_ITEMS.map(({ page: p, icon: I }, i) => {
              const on = lit === i
              return (
                <li key={p}>
                  <a
                    href={hrefOf(p)}
                    aria-current={p === page ? 'page' : undefined}
                    // 앱처럼 — 지금 탭을 한 번 더 누르면 맨 위로(같은 주소라 화면 이동이 일어나지 않는다)
                    onClick={() => p === page && scrollTo({ top: 0, behavior: 'smooth' })}
                    // 탭 글자는 짧은 이름(layout.tabs) — 화면낭독기에는 온전한 이름을 읽힌다(짧은 이름이 그 앞부분이라 음성 명령도 맞는다)
                    aria-label={t.layout.pages[p]}
                    className={`${CELL} transition-[color,scale] duration-150 ${
                      dragging ? 'cursor-grabbing' : 'active:scale-95'
                    } ${on ? 'text-white dv:text-brand-fg' : 'text-muted dv:text-fg-muted'}`}
                  >
                    <I className="size-5" strokeWidth={on ? 2.4 : 2} aria-hidden="true" />
                    <span>{t.layout.tabs[p]}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>

      <CarryChip chipRef={chipRef} index={carry} />
      <PullRefresh enabled={narrow} />
    </>
  )
}

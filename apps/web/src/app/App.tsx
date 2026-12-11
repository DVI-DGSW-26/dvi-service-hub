import { useQuery } from '@tanstack/react-query'
import { Activity, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { useServices, canSee, LazySystemsPage } from '@/features/systems'
import { AppUpdate } from '@/features/app-release'
import { DvSidebar, GooFilter, Sidebar, EditTabBar, SwipePeek, TabBar, TopBar } from '@/features/shell'
import { DecorAdjust, Wallpaper, useDecor } from '@/features/decor'
import { EditDock, WidgetEditBar, GALLERY, visibleWidgets, useWidgetLayout, HomePage, HomeSkeleton } from '@/features/home'
import { hrefOf, useHashRoute, useMedia, type Page } from '@/shared/hooks'
import { BOARD, EASE } from '@/shared/constants'
import { usePortalTheme } from '@/features/theme'
import { useI18n } from '@/shared/i18n'
import { KEYS, readPref, writePref, motionOff, useDesign } from '@/shared/lib'
import { LazyAccountPage, accountQueries } from '@/features/account'
// 홈만 첫 번들에 — 나머지 화면은 처음 갈 때 받는다(Lazy*)
import { LazyInfoPage } from '@/features/info'
import { useAppStart, usePageIn } from './useAppStart'
import { useBackButton } from './useBackButton'

/**
 * 디비전 디자인의 셸 여백 — 사이드바(화면 높이 전체, w-64 · 접힘 w-18)에 붙은 오른쪽 열. 헤더는 열 맨 위에 붙고 본문(canvas)이 p-6(휴대폰 p-4).
 * PDF 6.1 은 main 만 스크롤하지만 허브는 문서 스크롤에 기대는 것(상단 바 data-scrolled · 당겨서 새로 고침 · 옆 탭 미리 보기 · 홈 board-fit)이 있어
 * 문서 스크롤을 그대로 두고 헤더를 sticky 로 붙인다(PDF 9장 B)
 */
const dvShell = (gallery: boolean, collapsed: boolean) =>
  `flex min-h-dvh flex-col pb-[calc(5rem+var(--safe-bottom))] lg:pb-0 ${gallery ? 'lg:pl-[408px]' : collapsed ? 'lg:pl-18' : 'lg:pl-64'}`
/** 편집 독을 본문 가운데에 두는 사이드바 폭(px). 디비전 폭은 rem 이라(넓은 화면 루트 17px) 그때의 루트 글자 크기로 바꾼다 */
const dvSide = (collapsed: boolean) => (collapsed ? 4.5 : 16) * parseFloat(getComputedStyle(document.documentElement).fontSize)
/** 앱 새 버전 알림 띠. 디비전은 헤더가 열 끝까지 붙어 있어 띠만 본문 여백 안으로 넣는다 */
function ShellUpdate({ dv }: { dv: boolean }) {
  if (!dv) return <AppUpdate />
  return (
    <div className="px-4 empty:hidden md:px-6">
      <AppUpdate />
    </div>
  )
}

export default function App() {
  const { t } = useI18n()
  const route = useHashRoute()
  const theme = usePortalTheme()
  const dv = useDesign() === 'dvision'
  // 디비전 사이드바는 마크업이 달라 따로 그린다 — 메뉴 · 접기 상태 · 핸들러는 같다
  const SideNav = dv ? DvSidebar : Sidebar
  // 받는 중이면 스켈레톤 · 받은 뒤 null 이면 로그인 정보 없음
  const meQuery = useQuery(accountQueries.me())
  const me = meQuery.data ?? null
  const meLoading = meQuery.isPending
  const [query, setQuery] = useState('')
  const { services, loading: servicesLoading } = useServices()
  const [collapsed, setCollapsed] = useState(() => readPref(KEYS.sidebar) === 'collapsed')

  // 권한으로 거른다 — 홈과 업무시스템 화면이 같은 목록을 쓴다
  const mine = services.filter((s) => canSee(s, me))

  // 상단 검색칸은 어느 화면에서든 업무시스템 화면으로 데려가 결과를 보여준다
  const onQueryChange = (q: string) => {
    setQuery(q)
    if (route.page !== 'systems') location.hash = hrefOf('systems')
  }

  const home = route.page === 'home'
  const visible = visibleWidgets(me)
  const widgets = useWidgetLayout(visible)
  // 홈을 떠나면 편집도 끝난다
  const [editingHome, setEditing] = useState(false)
  const editing = editingHome && home
  const stopEditing = () => setEditing(false)
  // 사진을 고르는 동안 앱이 내려갔다 돌아오면 고른 그림의 위치 조정을 편집으로 다시 연다
  const decor = useDecor(() => setEditing(true))
  // 좁은 화면 편집에서 위젯을 골라 테두리를 띄운 동안 — 아래 막대(편집 독 · 탭 바)가 손잡이를 가리지 않게 숨긴다
  const [picking, setPicking] = useState(false)
  // 테마 메뉴 · 설정 화면의 '홈 배경 · 그림 바꾸기' — 어느 화면에서든 홈으로 가서 편집을 연다
  const customize = () => {
    if (!home) location.hash = hrefOf('home') // 이미 홈이면 옮기지 않는다 — 뒤로 가기에 같은 홈이 한 칸 더 쌓인다
    setEditing(true)
  }
  // 좁은 화면은 '완료' 말고도 빈 곳(위젯 · 버튼 밖)을 누르면 끝난다 — 홈 화면 앱처럼. 위젯을 골라 둔 채 누르면 그 누름은 고르기만 푼다(StackBoard)
  const board = useMedia(BOARD)
  const pickedAtDown = useRef(false)
  const endOnEmpty = {
    onPointerDownCapture: () => void (pickedAtDown.current = picking),
    onClick: (e: MouseEvent) => {
      if (!editing || board || pickedAtDown.current || decor.adjusting) return
      if (!(e.target as Element).closest('[data-type], button, a, input, label, dialog, [role="toolbar"]')) setEditing(false)
    },
  }
  // 갤러리는 목업에서만 — 운영 · dev 는 편집 중에도 사이드바 · 탭 바가 그대로다
  const gallery = editing && GALLERY

  // Esc 로도 편집을 마친다(열린 창이 있으면 창부터, 배경 위치 조정 중이면 조정부터 끝난다)
  const adjusting = decor.adjusting
  useEffect(() => {
    if (!editing || adjusting) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && setEditing(false)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [editing, adjusting])
  useBackButton({ home, editing, stopEditing })
  // 편집이 끝나면(완료 · 다른 화면으로) 위치 조정도 지금 자리로 마친다
  useEffect(() => {
    if (!editing && adjusting) decor.endAdjust(true)
  })

  useAppStart()
  const mainRef = usePageIn(route.page, route.dir)
  const shellRef = useRef<HTMLDivElement>(null)
  // 본문 여백은 한 번에 바꾸고, 밀려나는 모습은 transform 으로만 그린다(FLIP).
  // padding 을 애니메이션하면 300ms 동안 매 프레임 대시보드 전체를 다시 배치한다
  const toggleCollapsed = () => {
    const el = shellRef.current
    const from = el ? parseFloat(getComputedStyle(el).paddingLeft) : 0
    writePref(KEYS.sidebar, collapsed ? null : 'collapsed')
    flushSync(() => setCollapsed(!collapsed))
    const dx = el ? from - parseFloat(getComputedStyle(el).paddingLeft) : 0
    if (el && dx && !motionOff()) {
      el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 300, easing: EASE })
    }
  }

  // 홈 밖의 화면 — 본문과 옆 탭 미리 보기(SwipePeek)가 같이 쓴다. 홈은 숨겨 둔 하나뿐이라 미리 보기에는 자리표시를, 사내정보는 첫 화면을
  const screen = (p: Page, peek = false) =>
    p === 'systems' ? <LazySystemsPage me={me} loading={meLoading || servicesLoading} services={mine} query={query} onQueryChange={setQuery} />
    : p === 'info' ? <LazyInfoPage categoryId={peek ? undefined : route.param} />
    : p === 'account' ? <LazyAccountPage me={me} loading={meLoading} section={peek ? undefined : route.param} theme={theme} onCustomize={customize} />
    : <HomeSkeleton layout={widgets} defs={visible} />

  return (
    <>
      {/* 해시는 화면 이동에 쓰므로 #main 링크 대신 버튼으로 초점만 옮긴다 */}
      <button
        type="button"
        onClick={() => document.getElementById('main')?.focus()}
        className="sr-only z-50 rounded-lg bg-accent-fill px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t.layout.skipToContent}
      </button>

      {/* 홈 배경 그림(위젯 편집의 꾸미기) — 다른 탭에서는 흐리고 진하게 덮어 깔기만(muted). 배경 위치 조정 중에는 위젯을 숨기고, 인사 카드 그림 조정 중에는 다른 위젯을 흐린다(아래 main) */}
      {decor.wallpaper && <Wallpaper src={decor.wallpaper} pos={decor.pos.wallpaper} muted={!home} pagesOff={!theme.wallpaperPages} />}
      {editing && adjusting && <DecorAdjust decor={decor} />}
      {/* 편집 도구 · 완료는 화면 아래 독에 — 상단 바는 그 항목 고치기만 */}
      {/* 좁은 화면은 탭 바가 편집 막대가 되고(EditTabBar), 이 독은 그림 위치 조정 때만 */}
      {editing && !picking && (board || adjusting) && (
        <EditDock
          decor={decor}
          onTidy={widgets.tidy}
          onUndo={widgets.canUndo ? widgets.undo : undefined}
          onReset={GALLERY ? undefined : widgets.reset}
          onDone={stopEditing}
          side={gallery ? 408 : dv ? dvSide(collapsed) : collapsed ? 104 : 276}
        />
      )}

      {/* 위젯 편집 중에는(목업) 사이드바 자리에 위젯 갤러리가, 탭 바 자리에 편집 막대가 들어온다 */}
      {gallery ? (
        <WidgetEditBar layout={widgets} defs={visible} picking={picking} />
      ) : (
        <SideNav page={route.page} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      )}

      {/* 사이드바(왼쪽 12px + 너비) 만큼 비우고 나머지 폭을 모두 쓴다 */}
      <div
        ref={shellRef}
        // 홈은 넓고 높은 화면에서 화면 높이에 딱 맞춘다 — 위젯 한 페이지가 스크롤 없이 한 장
        // 아래 여백은 탭 바(0.75rem + inset 위, 높이 4.5rem)를 비운다 — 앱은 내비 바 뒤까지 그려 inset 이 있다(S26 3버튼 48px)
        className={`${dv ? dvShell(gallery, collapsed) : `flex min-h-dvh flex-col px-3 pt-[calc(0.75rem+var(--safe-top))] pb-[calc(6rem+var(--safe-bottom))] sm:px-4 lg:pr-4 lg:pb-4 ${gallery ? 'lg:pl-[408px]' : collapsed ? 'lg:pl-[104px]' : 'lg:pl-[276px]'}`} ${home ? 'board-fit:h-dvh' : ''}`}
      >
        {/* 편집 중에는 상단 바도 고칠 수 있고, 끝에 '완료'가 들어온다 */}
        <TopBar
          me={me}
          meLoading={meLoading}
          page={route.page}
          query={query}
          onQueryChange={onQueryChange}
          theme={theme}
          onEditWidgets={home ? () => setEditing(true) : undefined}
          onCustomize={customize}
          editing={editing}
        />

        <ShellUpdate dv={dv} />

        {/* 화면을 옮기면 옮긴 방향에서 밀려 들어온다(usePageIn) */}
        {/* 편집 중에는 화면 아래 편집 독(아래 24px + 높이 56px) 자리를 비워 맨 아래 위젯과 손잡이가 가려지지 않게 — 한 화면 판은 그만큼 행이 낮아진다 */}
        <main ref={mainRef} id="main" tabIndex={-1} className={`flex-1 outline-none ${dv ? 'p-4 md:p-6' : 'pt-5'} ${home ? 'flex flex-col board-fit:min-h-0' : ''} ${home && editing ? 'lg:pb-24' : ''} ${adjusting === 'wallpaper' ? 'invisible' : ''}`} data-adjust={adjusting ?? undefined} {...endOnEmpty}>
          <SwipePeek page={route.page} render={(p) => screen(p, true)} />
          <Suspense>
            {/* 홈은 떠나도 숨겨 둔다 — 돌아올 때 위젯을 처음부터 다시 그리면 휴대폰에서 끊긴다 */}
            <Activity mode={home ? 'visible' : 'hidden'}>
              <HomePage
                ctx={{ me, meLoading, servicesLoading, services: mine, hero: decor.hero ? { src: decor.hero, pos: decor.pos.hero } : null }}
                layout={widgets}
                defs={visible}
                editing={editing}
                onEdit={() => setEditing(true)}
                onPick={setPicking}
                onDone={stopEditing}
                decor={decor}
              />
            </Activity>
            {!home && screen(route.page)}
          </Suspense>
        </main>

        {/* 휴대폰은 앱처럼 바닥글 없이 — 탭 바가 화면 끝이다 */}
        <footer className={`${dv ? 'px-6 pb-6 text-fg-muted' : 'px-1 pt-8 text-muted'} text-xs max-sm:hidden ${home ? 'board-fit:hidden' : ''}`}>© DVISION · DVI Portal</footer>
      </div>

      {!editing ? <TabBar page={route.page} /> : !board && !adjusting && !picking && <EditTabBar decor={decor} onReset={widgets.reset} onDone={stopEditing} />}
      <GooFilter />
    </>
  )
}

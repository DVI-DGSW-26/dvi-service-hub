import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { PHONE } from '@/shared/constants'
import { useMedia } from '@/shared/hooks'
import { useBackToClose, useScrollTrap, useSheetDrag } from './modalBehavior'

/**
 * 버튼 아래로 펼쳐지는 유리 패널. 누른 버튼(오른쪽 위)에서 자라나듯 나타난다 —
 * 어디서 왔는지 보이도록 transform-origin 을 버튼 쪽에 둔다.
 * 휴대폰에서는 모달 <dialog> 로 맨 위 층에 올려 아래 시트로 편다(styles/overlay.css 의 .popover-panel) — 편집 독처럼 transform 이 걸린
 * 부모 안에서도 화면 기준으로 놓이고, 뒤 화면은 눌리지 않는다(popover 의 막은 브라우저가 pointer-events: none 이라 누름이 뒤 위젯으로 샌다).
 * 모달 시트처럼 손잡이 · 아래로 끌어 닫기 · 뒤로 가기로 닫기가 된다.
 */
export function PopoverPanel({ label, onClose, className = '', children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const sheet = useMedia(PHONE)
  useLayoutEffect(() => {
    if (sheet && !ref.current?.open) ref.current?.showModal()
    // 넓은 화면 패널은 아래 탭 바(가로 휴대폰 · 태블릿) 위에서 끝난다 — 탭 바가 위 층이라 패널 아래쪽 항목이 그 밑에 깔려 눌리지 않았다
    const el = ref.current
    const bar = document.querySelector('.tab-bar')?.getBoundingClientRect()
    if (!sheet && el && bar?.height) el.style.maxHeight = `min(calc(100dvh - 6rem), ${bar.top - el.getBoundingClientRect().top - 8}px)`
  }, [sheet])
  const Tag = sheet ? 'dialog' : 'div'
  // 끌어 내려 닫으면 손 속도로 내려가는 transition 이 끝난 뒤에 지운다 — 바로 지우면 시트가 그 자리에서 사라진다
  useSheetDrag(ref, ref, sheet, () => {
    // 닫히기 시작했다는 표시 — 아래 탭바가 내려가는 시트와 같이 올라온다(styles/layout.css)
    if (ref.current) ref.current.dataset.closing = ''
    void Promise.allSettled(ref.current?.getAnimations().map((a) => a.finished) ?? []).then(onClose)
  })
  useBackToClose(sheet, onClose)
  useScrollTrap(ref, sheet)

  return (
    <Tag
      ref={ref as RefObject<HTMLDialogElement & HTMLDivElement>}
      role={sheet ? undefined : 'dialog'}
      aria-label={label}
      // Esc — 바로 닫지 않고 부모 상태로 닫는다(지우면서 닫힌다).
      // 안에서 연 모달(배경 메뉴의 '이미지 선택' 시트)의 cancel 은 React 에서 여기까지 올라온다 — 그 모달만 닫히게 제 것만 받는다
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        onClose()
      }}
      // 시트 뒤 어두운 막(::backdrop)을 누른 것도 이 요소로 온다 — 패널 밖이면 닫는다
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        if (sheet && e.target === e.currentTarget && e.clientY < r.top) onClose()
      }}
      className={`popover-panel glass-strong animate-materialize absolute top-full right-0 z-50 mt-2 flex origin-top-right sm:max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-2xl text-fg dv:rounded-xl dv:shadow-lg ${className} max-sm:fixed max-sm:inset-x-3 max-sm:top-[84px] max-sm:mt-0 max-sm:w-auto max-sm:origin-top`}
    >
      {/* 시트 손잡이 — 여기서는 어느 방향으로 움직여도 시트를 끈다 */}
      {sheet && (
        <div aria-hidden="true" data-sheet-handle className="flex h-7 touch-none justify-center pt-2.5">
          <span className="h-1.5 w-10 rounded-full bg-fg/25" />
        </div>
      )}
      {/* 안쪽 칸이 스크롤한다 — 패널이 스크롤하면 유리 흐림 층(::before)이 같이 밀려 올라가고, 시트는 스크롤 막기가 dialog 자신을 못 본다.
          넓은 화면 패널도 화면 높이(위 상단 바 · 아래 여백 6rem)를 넘으면 안에서 스크롤한다 — 낮은 화면에서 테마 메뉴 아래가 잘려 닿지 않았다.
          칸을 패널 여백 쪽으로 8px 넓혀 고른 색의 링 · 초점 테두리가 잘리지 않게 */}
      <div className={`min-h-0 overflow-y-auto overscroll-contain ${sheet ? '-mx-2 -mb-2 px-2 pb-2' : '-m-2 p-2'}`}>{children}</div>
    </Tag>
  )
}

/** 상단 바 · 메뉴의 아이콘 버튼. 디비전은 40×40 · 8px 모서리 · 아이콘 24px 의 Ghost 버튼(PDF 6.2 · 7.4) */
export const ICON_BUTTON =
  'relative grid size-10 cursor-pointer place-items-center rounded-xl text-muted transition-[background-color,color,scale] duration-150 hover:bg-subtle hover:text-fg active:scale-95 dv:rounded-lg dv:[&>svg]:size-6'

import { Palette } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PortalTheme } from '../hooks/usePortalTheme'
import { onDetailRequest } from '../lib/detail'
import { PHONE } from '@/shared/constants'
import { hrefOf, useMedia, usePopover } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { ICON_BUTTON, PopoverPanel, useBackToClose } from '@/shared/ui'
import { ThemeSettings } from './ThemeSettings'

export function ThemeMenu({ theme, onCustomize }: { theme: PortalTheme; onCustomize: () => void }) {
  const { open, toggle, close, ref } = usePopover()
  const { t } = useI18n()
  const phone = useMedia(PHONE)
  /**
   * 홈 밖에서 상세 설정을 연 동안 — 바뀐 모습이 보이게 홈 위에서 상세 보기만 띄운다(lib/detail.ts).
   * 메뉴가 쌓은 기록 칸의 주소만 홈으로 바꿔 쓰니, 그 칸이 빠지면(뒤로 · 닫기 · 브라우저 · 안드로이드 뒤로 가기) 아래 칸인 원래 화면으로 돌아간다
   */
  const [overHome, setOverHome] = useState(false)
  if (!open && overHome) setOverHome(false)
  // 돌아갈 화면과 그때 스크롤 자리
  const from = useRef({ hash: '', y: 0 })

  // 렌더마다 다시 단다 — 열림 상태를 늘 새로 본다
  useEffect(() =>
    onDetailRequest(() => {
      from.current = { hash: location.hash, y: scrollY }
      setOverHome(true)
      // 이미 열려 있으면(휴대폰 테마 시트) 홈으로 바뀌며 맨 위로 간다 — 시트가 묶어 둔 자리(useScrollTrap)도 화면이 바뀌면 새 자리를 따른다
      if (open) return
      // 홈은 맨 위부터 — 시트가 열리면 스크롤이 그 자리에 묶여(useScrollTrap) 설정 화면에서 내려온 자리로 홈이 보인다. 열기 전에 올린다
      scrollTo({ top: 0, behavior: 'instant' })
      toggle()
    }),
  )
  // 휴대폰 시트는 스스로 기록 칸을 쌓는다(PopoverPanel). 넓은 화면 메뉴는 쌓지 않아 이때만 여기서 쌓는다
  useBackToClose(open && overHome && !phone, close)
  // 기록 칸을 쌓은 뒤에 그 칸의 주소만 홈으로 — 화면은 hashchange 로 홈이 된다
  useEffect(() => {
    if (!open || !overHome) return
    history.replaceState(history.state, '', hrefOf('home'))
    dispatchEvent(new HashChangeEvent('hashchange'))
  }, [open, overHome])
  // 닫고 원래 화면으로 돌아오면 보던 자리로 — 화면을 옮기면 맨 위로 올라가서(useHashRoute)
  useEffect(() => {
    const { hash, y } = from.current
    if (overHome || !hash) return
    from.current.hash = ''
    const restore = () => {
      if (location.hash === hash) window.setTimeout(() => scrollTo({ top: y, behavior: 'instant' }), 60)
    }
    if (location.hash === hash) restore()
    else addEventListener('hashchange', restore, { once: true })
  }, [overHome])

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={t.theme.title} title={t.theme.title} className={ICON_BUTTON}>
        <Palette className="size-5" aria-hidden="true" />
      </button>

      {open && (
        <PopoverPanel label={t.theme.title} onClose={close} className="w-[min(312px,calc(100vw-24px))] p-4 dv:w-[min(340px,calc(100vw-24px))]">
          <ThemeSettings
            theme={theme}
            inMenu
            detailOnly={overHome}
            onClose={close}
            onCustomize={() => {
              // 홈 위에 띄운 상세 보기에서 배경을 고르러 가면 홈에 머문다 — 기록 칸의 열린 표시를 지워 닫아도 그 칸이 빠지지 않게(useBackToClose).
              // 뒤로 가기는 그대로 원래 화면으로 간다
              if (overHome) history.replaceState({ ...history.state, portalModals: [] }, '')
              close()
              onCustomize()
            }}
          />
        </PopoverPanel>
      )}
    </div>
  )
}

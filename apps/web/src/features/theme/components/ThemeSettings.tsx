import { Check, ChevronLeft, ChevronRight, Image, Monitor, Moon, SlidersHorizontal, Sun } from 'lucide-react'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { PortalTheme } from '../hooks/usePortalTheme'
import { LANGS, useI18n } from '@/shared/i18n'
import { ACCENTS, CARD_SEE_DEFAULT, GLASS_SEE_DEFAULT, MOTIONS, WALL_VEIL_DEFAULT, type ThemeMode } from '../lib/theme'
import { DESIGNS, KEYS, inApp, motionOff, readPref } from '@/shared/lib'
import { EASE, PHONE } from '@/shared/constants'
import { useMedia } from '@/shared/hooks'
import { DV_MODAL_HEAD, DV_MODAL_TITLE, Modal, Segmented, Slider, useBackToClose } from '@/shared/ui'

const MODES: { value: ThemeMode; icon: typeof Sun }[] = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
]

/** 줄 버튼 — 상세 설정 · 홈 배경으로 간다 */
const ROW = 'flex w-full cursor-pointer items-center gap-2.5 rounded-xl dv:rounded-lg bg-subtle px-3.5 py-2.5 text-left text-sm font-semibold ring-1 ring-line transition-colors hover:bg-raised'
/** 보기를 바꾸는 시간 — 들어오는 보기가 옆에서 살짝 밀려 오며 나타나고, 칸 높이도 같은 시간에 맞춘다 */
const SWAP_MS = 260

/** 설정이 저장되는 곳 안내 */
function Saved() {
  const { t } = useI18n()
  return <p className="mt-3 text-[11px] text-muted dv:text-xs">{inApp() ? t.theme.savedOnDevice : t.theme.savedLocally}</p>
}

/**
 * 디자인(클래식 · 디비전) · 화면 모드 · 언어 · 강조 색 · 유리 효과 · 애니메이션 · 상세 설정 · 홈 배경 바로가기. 상단 바의 테마 메뉴와 설정 화면이 같이 쓴다.
 * 상세 설정은 같은 칸 안에서 상세 설정 보기로 바꿔 보여 준다(뒤로 버튼 · Esc 로 돌아온다). 휴대폰 테마 메뉴(inSheet)는 그 바텀시트 한 장이 내용을 바꾸며
 * 높이를 맞추고, 안드로이드 뒤로 가기도 먼저 테마 메뉴로 돌아온다. 시트가 아닌 휴대폰 설정 화면에서는 상세 설정만 작은 바텀시트(Modal) 한 장으로 연다
 */
export function ThemeSettings({ theme, onCustomize, inSheet = false }: { theme: PortalTheme; onCustomize: () => void; inSheet?: boolean }) {
  const d = useI18n().t.theme.detail
  const phone = useMedia(PHONE)
  const [detail, setDetail] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const rowRef = useRef<HTMLButtonElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const inPlace = !phone || inSheet
  const items = <DetailItems theme={theme} onCustomize={onCustomize} />

  /** 같은 칸(넓은 화면의 칸 · 휴대폰 테마 메뉴 시트) 안에서 보기를 바꾼다. 칸 높이는 옛 높이에서 새 높이로 맞추고, 새 보기는 들어오는 쪽에서 살짝 밀려 오며 나타난다 */
  const swap = (to: boolean) => {
    const box = boxRef.current
    const from = box?.offsetHeight ?? 0
    flushSync(() => setDetail(to))
    // 초점은 새 보기의 첫머리(뒤로 버튼)로, 돌아오면 누른 '상세 설정' 줄로. 칸이 줄어 그 자리가 화면 밖이면 브라우저가 스크롤해 보여 준다
    ;(to ? backRef : rowRef).current?.focus()
    if (!box || motionOff()) return
    const opts = { duration: SWAP_MS, easing: EASE }
    box.style.overflow = 'clip'
    box.animate([{ height: `${from}px` }, { height: `${box.offsetHeight}px` }], opts).onfinish = () => box.style.removeProperty('overflow')
    box.firstElementChild?.animate([{ opacity: 0, translate: `${to ? 16 : -16}px 0` }, { opacity: 1, translate: '0 0' }], opts)
  }
  const shown = detail && inPlace
  // 휴대폰 시트 안 상세 보기 — 뒤로 가기는 시트를 닫지 않고 테마 메뉴로 돌아온다(시트의 기록 위에 한 칸 더 쌓는다)
  useBackToClose(shown && phone, () => swap(false))
  // Esc 도 먼저 테마 메뉴로 — 메뉴 · 시트의 Esc 닫기보다 먼저 받아 막는다(상자에 단 리스너가 document 보다 먼저 돈다)
  // 렌더마다 다시 단다 — swap 이 렌더마다 새로 만들어진다
  useEffect(() => {
    const box = boxRef.current
    if (!shown || !box) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      swap(false)
    }
    box.addEventListener('keydown', onKey)
    return () => box.removeEventListener('keydown', onKey)
  })

  return (
    <div ref={boxRef}>
      {shown ? (
        <div>
          <button type="button" ref={backRef} onClick={() => swap(false)} className="-mt-1 -ml-1.5 flex min-h-11 cursor-pointer items-center gap-1 rounded-lg pr-2 pl-0.5 text-sm font-semibold text-muted transition-colors hover:text-fg">
            <ChevronLeft className="size-5" aria-hidden="true" />
            {d.back}
          </button>
          <h3 className="mt-1 mb-4 text-base font-bold dv:font-semibold">{d.open}</h3>
          {items}
          <Saved />
        </div>
      ) : (
        <div>
          <GeneralSettings theme={theme} onCustomize={onCustomize} rowRef={rowRef} onDetail={() => (inPlace ? swap(true) : setDetail(true))} />
        </div>
      )}

      {/* 휴대폰 설정 화면 — 바텀시트 한 장. 끌어 내리기 · 뒤로 가기로 닫히고, 닫으면 초점은 '상세 설정' 줄로 돌아온다(dialog) */}
      {!inPlace && (
        <Modal open={detail} onClose={() => setDetail(false)} labelledBy={titleId} compact>
          <div className={`p-6 pr-16 ${DV_MODAL_HEAD}`}>
            <h2 id={titleId} className={`text-[22px]/[1.3] font-bold tracking-[-0.025em] ${DV_MODAL_TITLE}`}>
              {d.open}
            </h2>
          </div>
          <div className="px-6 pb-6">
            {items}
            <Saved />
          </div>
        </Modal>
      )}
    </div>
  )
}

/** 일반 설정 보기 — 상세 설정 줄(rowRef)은 상세 보기에서 돌아올 때 초점을 받는다 */
function GeneralSettings({ theme, onCustomize, rowRef, onDetail }: { theme: PortalTheme; onCustomize: () => void; rowRef: RefObject<HTMLButtonElement | null>; onDetail: () => void }) {
  const { t, lang, setLang } = useI18n()
  const modes = MODES.map((m) => ({ ...m, label: t.theme.modes[m.value] }))
  const dvision = theme.design === 'dvision'
  return (
    <>
      <p className="mb-2 text-xs font-semibold text-muted dv:font-medium">{t.theme.design}</p>
      <Segmented
        label={t.theme.design}
        value={theme.design}
        onChange={theme.setDesign}
        options={DESIGNS.map((d) => ({ value: d, label: t.theme.designs[d] }))}
        className="w-full"
      />

      <p className="mt-5 mb-2 text-xs font-semibold text-muted dv:font-medium">{t.theme.mode}</p>
      <Segmented label={t.theme.mode} value={theme.mode} onChange={theme.setMode} options={modes} className="w-full" />

      <p className="mt-5 mb-2 text-xs font-semibold text-muted dv:font-medium">{t.theme.language}</p>
      <Segmented label={t.theme.language} value={lang} onChange={setLang} options={LANGS} className="w-full" />

      <p className="mt-5 mb-2.5 text-xs font-semibold text-muted dv:font-medium">{t.theme.accent}</p>
      <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={t.theme.accent}>
        {ACCENTS.map((a) => {
          const active = a.id === theme.accent
          const label = t.theme.accents[a.id]
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={label}
              title={label}
              onClick={() => theme.setAccent(a.id)}
              style={{ background: `oklch(0.6 ${a.c} ${a.h})` }}
              className={`grid size-8 cursor-pointer place-items-center rounded-full text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_2px_6px_oklch(0_0_0/0.2)] transition-[scale] duration-150 hover:scale-110 active:scale-95 ${
                active ? 'ring-2 ring-fg/70 ring-offset-2 ring-offset-transparent' : ''
              }`}
            >
              {active && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      <div className="mt-5 space-y-4 border-t border-line pt-4">
        {/* 디비전은 유리 없이 불투명한 면만 써서 스위치가 할 일이 없다 — 숨기고, 고른 값은 남겨 두어 클래식으로 돌아오면 다시 쓴다 */}
        {!dvision && <SwitchRow label={t.theme.glass.label} hint={t.theme.glass.hint} on={theme.glass} onChange={theme.setGlass} />}
        <div>
          <span className="block text-sm font-semibold">{t.theme.motion.label}</span>
          <span className="mb-2 block text-xs text-muted">{t.theme.motion.hint}</span>
          <Segmented
            label={t.theme.motion.label}
            value={theme.motion}
            onChange={theme.setMotion}
            options={MOTIONS.map((m) => ({ value: m, label: t.theme.motion.levels[m] }))}
            className="w-full"
          />
        </div>
      </div>
      <button type="button" ref={rowRef} onClick={onDetail} className={`mt-4 ${ROW}`}>
        <SlidersHorizontal className="size-[18px] text-accent" aria-hidden="true" />
        <span className="flex-1">{t.theme.detail.open}</span>
        <ChevronRight className="size-4 text-muted" aria-hidden="true" />
      </button>
      {/* 배경 · 인사 카드 그림은 홈 편집에서 바꾼다 — '모양 바꾸기'를 찾아 여기 온 사람도 길을 찾게 */}
      <button type="button" onClick={onCustomize} className={`mt-2 ${ROW}`}>
        <Image className="size-[18px] text-accent" aria-hidden="true" />
        <span className="flex-1">{t.theme.customize}</span>
        <ChevronRight className="size-4 text-muted" aria-hidden="true" />
      </button>
      <Saved />
    </>
  )
}

/**
 * 상세 설정 항목 — 배경 선명도 · 비침(클래식은 유리, 디비전은 배경 위 카드) · 다른 화면에도 배경. 넓은 화면의 상세 보기와 휴대폰 시트가 같이 쓴다.
 * 쓸 수 없는 항목도 숨기지 않고 막대를 끈 채 이유를 보여 준다(배경이 없으면 배경 고르기로 가는 버튼)
 */
function DetailItems({ theme, onCustomize }: { theme: PortalTheme; onCustomize: () => void }) {
  const d = useI18n().t.theme.detail
  // shortcut: 저장된 배경 키로 본다 — 저장 공간이 모자라 이번 화면에만 깐 배경은 '없음'으로 보인다. 드물어 두고, 생기면 App 의 decor 를 넘긴다
  const wallpaper = !!readPref(KEYS.wallpaper)
  const pick = (
    <>
      {d.noWallpaper}{' '}
      <button type="button" onClick={onCustomize} className="-my-3 inline-flex min-h-11 cursor-pointer items-center px-1 font-semibold text-accent hover:underline">
        {d.pickWallpaper}
      </button>
    </>
  )
  const pct = (v: number) => `${v}%`
  return (
    <div className="space-y-5">
      <Slider label={d.veil.label} hint={d.veil.hint} ends={d.veil.ends} value={theme.wallVeil} onChange={theme.setWallVeil} defaultValue={WALL_VEIL_DEFAULT} valueText={pct(theme.wallVeil)} resetLabel={d.reset} off={wallpaper ? undefined : pick} />
      {theme.design === 'dvision' ? (
        <Slider label={d.card.label} hint={d.card.hint} ends={d.card.ends} value={theme.cardSee} onChange={theme.setCardSee} defaultValue={CARD_SEE_DEFAULT} valueText={pct(theme.cardSee)} resetLabel={d.reset} off={wallpaper ? undefined : pick} />
      ) : (
        <Slider label={d.glass.label} hint={d.glass.hint} ends={d.glass.ends} value={theme.glassSee} onChange={theme.setGlassSee} defaultValue={GLASS_SEE_DEFAULT} valueText={pct(theme.glassSee)} resetLabel={d.reset} off={theme.glass ? undefined : d.glass.off} />
      )}
      <SwitchRow label={d.wallpaper.label} hint={d.wallpaper.hint} on={theme.wallpaperPages} onChange={theme.setWallpaperPages} />
    </div>
  )
}

/** 이름 · 설명 + 켜고 끄는 스위치 한 줄 */
function SwitchRow({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const labelId = useId()
  return (
    <div className="flex items-center justify-between gap-3">
      <span>
        <span id={labelId} className="block text-sm font-semibold">
          {label}
        </span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={labelId}
        onClick={() => onChange(!on)}
        className={`relative h-7 w-12 flex-none cursor-pointer rounded-full transition-colors duration-200 ${on ? 'bg-accent-fill' : 'bg-fg/20'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_2px_4px_oklch(0_0_0/0.25)] transition-transform duration-200 ${on ? 'translate-x-5' : ''}`}
        />
      </button>
    </div>
  )
}

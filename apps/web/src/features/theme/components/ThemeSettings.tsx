import { Check, ChevronRight, Image, Monitor, Moon, Sun } from 'lucide-react'
import { useId } from 'react'
import type { PortalTheme } from '../hooks/usePortalTheme'
import { LANGS, useI18n } from '@/shared/i18n'
import { ACCENTS, MOTIONS, type ThemeMode } from '../lib/theme'
import { DESIGNS } from '@/shared/lib'
import { Segmented } from '@/shared/ui'

const MODES: { value: ThemeMode; icon: typeof Sun }[] = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
]

/** 디자인(클래식 · 디비전) · 화면 모드 · 언어 · 강조 색 · 유리 효과 · 애니메이션 · 홈 배경 바로가기. 상단 바의 테마 메뉴와 설정 화면이 같이 쓴다. */
export function ThemeSettings({ theme, onCustomize }: { theme: PortalTheme; onCustomize: () => void }) {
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
        {/* 디비전은 유리 없이 불투명한 면만 쓴다 — 고른 값은 남겨 두고 클래식으로 돌아오면 다시 쓴다 */}
        <SwitchRow
          label={t.theme.glass.label}
          hint={dvision ? t.theme.glass.dvisionHint : t.theme.glass.hint}
          on={theme.glass && !dvision}
          onChange={theme.setGlass}
          disabled={dvision}
        />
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
      {/* 배경 · 인사 카드 그림은 홈 편집에서 바꾼다 — '모양 바꾸기'를 찾아 여기 온 사람도 길을 찾게 */}
      <button
        type="button"
        onClick={onCustomize}
        className="mt-4 flex w-full cursor-pointer items-center gap-2.5 rounded-xl dv:rounded-lg bg-subtle px-3.5 py-2.5 text-left text-sm font-semibold ring-1 ring-line transition-colors hover:bg-raised"
      >
        <Image className="size-[18px] text-accent" aria-hidden="true" />
        <span className="flex-1">{t.theme.customize}</span>
        <ChevronRight className="size-4 text-muted" aria-hidden="true" />
      </button>
      <p className="mt-3 text-[11px] text-muted dv:text-xs">{t.theme.savedLocally}</p>
    </>
  )
}

/** 이름 · 설명 + 켜고 끄는 스위치 한 줄 */
function SwitchRow({ label, hint, on, onChange, disabled = false }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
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
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={`relative h-7 w-12 flex-none cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-not-allowed dv:disabled:bg-surface-3 ${on ? 'bg-accent-fill' : 'bg-fg/20'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_2px_4px_oklch(0_0_0/0.25)] transition-transform duration-200 ${on ? 'translate-x-5' : ''}`}
        />
      </button>
    </div>
  )
}

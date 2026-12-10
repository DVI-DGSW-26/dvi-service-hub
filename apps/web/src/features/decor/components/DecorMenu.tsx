import { Image } from 'lucide-react'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import type { Decor, DecorKind } from '../hooks/useDecor'
import { usePopover } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { inApp, native, type PhotoSource } from '@/shared/lib'
import { DV_BUTTON, DV_SIZE, PopoverPanel } from '@/shared/ui'
import { PRESETS, presetUrl } from '../lib/presets'

const BUTTON = `flex h-9 flex-none cursor-pointer items-center rounded-xl bg-subtle px-3 text-sm font-semibold ring-1 ring-line hover:bg-raised active:scale-95 ${DV_SIZE.sm} ${DV_BUTTON.secondary}`

interface DecorMenuProps {
  kind: DecorKind
  decor: Decor
  /** 여는 단추 모양 — 편집 독 · 인사 카드 위 */
  className: string
  /** 펼침 패널 자리 — 기본은 단추 아래 오른쪽 끝 */
  panelClassName?: string
}

/**
 * 꾸미기 그림 하나(배경 · 인사 카드)의 메뉴 — 기본 배경 열 가지 · 내 이미지 고르기 · 위치 조정 · 기본으로. 휴대폰은 아래 시트(PopoverPanel).
 * 배경은 편집 독(EditDock)에, 인사 카드 그림은 편집 중 카드 위(WidgetGrid)에 둔다 — 바꿀 것 바로 곁에서 바꾸게
 */
export function DecorMenu({ kind, decor, className, panelClassName = '' }: DecorMenuProps) {
  const { open, toggle, close, ref } = usePopover()
  const { t } = useI18n()

  return (
    // data-open — 열려 있는 동안 위젯 칸을 다른 위젯 위로(styles/widgets/grid.css)
    <div ref={ref} data-open={open || undefined} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} className={className}>
        <Image className="size-[18px]" aria-hidden="true" />
        <span className="max-sm:sr-only">{t.widgets.decor.button[kind]}</span>
      </button>

      {open && (
        <PopoverPanel label={t.widgets.decor[kind]} onClose={close} className={`w-[min(320px,calc(100vw-24px))] p-4 ${panelClassName}`}>
          <DecorRow kind={kind} decor={decor} onAdjust={close} />
          <p className="mt-3 text-[11px] text-muted dv:text-xs dv:text-fg-subtle">{inApp() ? t.theme.savedOnDevice : t.theme.savedLocally}</p>
        </PopoverPanel>
      )}
    </div>
  )
}

/** 못 불러온 미리 보기는 깨진 그림 아이콘 대신 빈 칸으로 */
const hideBroken = (e: SyntheticEvent<HTMLImageElement>) => void (e.currentTarget.hidden = true)

/** 기본 배경 · 미리보기 · 고르기 · 위치 조정 · 기본으로. 위치 조정을 시작하면 메뉴를 닫는다(onAdjust) — 기본 배경은 눌러 보며 고르게 메뉴를 둔다 */
function DecorRow({ kind, decor, onAdjust }: { kind: DecorKind; decor: Decor; onAdjust: () => void }) {
  const { t } = useI18n()
  const { open, input, error, pick, pickFrom, sources } = usePicker(kind, decor, onAdjust)
  const image = decor[kind]

  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-muted dv:font-medium">{t.widgets.decor[kind]}</p>
      <ul aria-label={t.widgets.decor.presets} className="mb-3 grid grid-cols-5 gap-2">
        {PRESETS[kind].map((id) => {
          const url = presetUrl(kind, id)
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => void pick(url)}
                aria-pressed={image === url}
                aria-label={t.widgets.decor.names[id]}
                title={t.widgets.decor.names[id]}
                className={`block w-full cursor-pointer overflow-hidden rounded-lg transition-[scale] active:scale-95 ${kind === 'hero' ? 'aspect-[2/1]' : 'aspect-square'} ${image === url ? 'ring-2 ring-accent dv:ring-brand' : 'ring-1 ring-line'}`}
              >
                <img src={url} alt="" loading="lazy" onError={hideBroken} className="size-full object-cover" />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-12 w-20 flex-none place-items-center overflow-hidden rounded-lg bg-subtle ring-1 ring-line">
          {image ? <img src={image} alt="" onError={hideBroken} className="size-full object-cover" /> : <span className="text-[11px] text-muted dv:text-xs dv:text-fg-subtle">{t.widgets.decor.default}</span>}
        </span>
        {/* 앱에서 네 버튼(갤러리 · Google 포토 · 위치 조정 · 기본으로)이면 미리 보기 옆에 2×2 로 — 412 폭에서 '기본으로' 하나만 둘째 줄로 내려갔다. 그 밖에는 contents 라 줄이 전과 같다 */}
        <div className={sources?.length === 2 && image ? 'grid min-w-0 flex-1 grid-cols-2 gap-2 [&>button]:justify-center [&>button]:px-2' : 'contents'}>
          {sources ? (
            sources.map((from) => (
              <button key={from} type="button" onClick={() => pickFrom(from)} className={BUTTON}>
                {t.widgets.decor[from]}
              </button>
            ))
          ) : (
            <button type="button" onClick={open} className={BUTTON}>
              {t.widgets.decor.choose}
            </button>
          )}
          {image && (
            <button
              type="button"
              onClick={() => {
                onAdjust()
                decor.startAdjust(kind)
              }}
              className={BUTTON}
            >
              {t.widgets.decor.adjust}
            </button>
          )}
          {image && (
            <button type="button" onClick={() => void pick(null)} className={BUTTON}>
              {t.widgets.decor.reset}
            </button>
          )}
        </div>
        {input}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger dv:mt-1 dv:text-danger-fg">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * 파일 고르기 — 숨긴 input 과 여는 함수, 못 읽거나 저장 못 한 안내. 고른 파일은 decor.set 이 바로 위치 조정을 시작한다(onPicked).
 * 앱에 PhotoPicker 가 있으면 갤러리 · Google 포토(깔려 있을 때만) 두 갈래로 고른다(sources). 웹 브라우저 · 옛 앱은 sources 가 null 이라 input 하나다
 */
function usePicker(kind: DecorKind, decor: Decor, onPicked: () => void) {
  const { t } = useI18n()
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [sources, setSources] = useState<PhotoSource[] | null>(() => (native.hasPhotoPicker() ? ['gallery'] : null))

  // 메뉴를 열 때마다 본다 — 그사이 Google 포토를 깔거나 지웠을 수 있다
  useEffect(() => {
    if (!native.hasPhotoPicker()) return
    native.photoSources().then((s) => s.googlePhotos && setSources(['gallery', 'googlePhotos']), () => undefined)
  }, [])

  const pick = async (file: File | string | null) => {
    setError('')
    try {
      const saved = await decor.set(kind, file)
      if (!saved) setError(t.widgets.decor.notSaved)
      // 고른 파일은 바로 위치 조정으로 — 저장을 못 했으면 안내를 보도록 메뉴는 둔다
      else if (file instanceof File) onPicked()
    } catch {
      setError(t.widgets.decor.unreadable)
    }
  }

  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      hidden
      aria-label={t.widgets.decor[kind]}
      onChange={(e) => {
        const file = e.target.files?.[0]
        // 같은 파일을 다시 골라도 바뀌게
        e.target.value = ''
        if (file) void pick(file)
      }}
    />
  )
  const pickFrom = (from: PhotoSource) => {
    setError('')
    native.pickPhoto(from).then((file) => file && pick(file), () => setError(t.widgets.decor.unreadable))
  }

  return { open: () => ref.current?.click(), input, error, pick, pickFrom, sources }
}

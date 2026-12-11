import { Image } from 'lucide-react'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import type { Decor, DecorKind } from '../hooks/useDecor'
import { usePopover } from '@/shared/hooks'
import { useI18n } from '@/shared/i18n'
import { ImageTooLargeError, inApp, KEYS, native, writePref, type PhotoSource } from '@/shared/lib'
import { DV_BUTTON, DV_SIZE, PopoverPanel } from '@/shared/ui'
import { PRESETS, presetUrl } from '../lib/presets'
import { PhotoSourceModal } from './PhotoSourceModal'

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
  // 고르는 동안 앱이 내려갔다 돌아와 그림을 넣지 못했다(decor.failed) — 이 메뉴를 열어 까닭을 보인다.
  // 같은 칸의 메뉴가 둘(휴대폰 탭 바 · 넓은 화면 편집 독)이라 화면에 보이는 것만 연다
  const [notice, setNotice] = useState('')
  const failed = decor.failed
  useEffect(() => {
    if (failed?.kind !== kind) return
    // 편집이 막 열린 참이라 탭 바가 아직 보이지 않을 수 있다 — 보일 때까지 프레임마다(1초까지) 본다
    let tries = 0
    let id = 0
    const show = () => {
      if (!ref.current?.checkVisibility()) {
        if (++tries < 60) id = requestAnimationFrame(show)
        return
      }
      const f = decor.takeFailed(kind)
      if (!f) return
      setNotice(t.widgets.decor[f.reason])
      if (!open) toggle()
    }
    show()
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- failed 가 바뀔 때만 본다
  }, [failed])

  return (
    // data-open — 열려 있는 동안 위젯 칸을 다른 위젯 위로(styles/widgets/grid.css)
    <div ref={ref} data-open={open || undefined} className="relative">
      {/* 손으로 열 때는 안내 없이 — notice 는 그림을 넣지 못해 이 메뉴가 스스로 열렸을 때만 */}
      <button
        type="button"
        onClick={() => {
          setNotice('')
          toggle()
        }}
        aria-expanded={open}
        className={className}
      >
        <Image className="size-[18px]" aria-hidden="true" />
        <span className="max-sm:sr-only">{t.widgets.decor.button[kind]}</span>
      </button>

      {open && (
        <PopoverPanel label={t.widgets.decor[kind]} onClose={close} className={`w-[min(320px,calc(100vw-24px))] p-4 ${panelClassName}`}>
          <DecorRow kind={kind} decor={decor} notice={notice} onAdjust={close} />
          <p className="mt-3 text-[11px] text-muted dv:text-xs dv:text-fg-subtle">{inApp() ? t.theme.savedOnDevice : t.theme.savedLocally}</p>
        </PopoverPanel>
      )}
    </div>
  )
}

/** 못 불러온 미리 보기는 깨진 그림 아이콘 대신 빈 칸으로 */
const hideBroken = (e: SyntheticEvent<HTMLImageElement>) => void (e.currentTarget.hidden = true)

/** 기본 배경 · 미리보기 · 고르기 · 위치 조정 · 기본으로. 위치 조정을 시작하면 메뉴를 닫는다(onAdjust) — 기본 배경은 눌러 보며 고르게 메뉴를 둔다 */
function DecorRow({ kind, decor, notice, onAdjust }: { kind: DecorKind; decor: Decor; notice: string; onAdjust: () => void }) {
  const { t } = useI18n()
  const { open, input, error, fallback, pick } = usePicker(kind, decor, onAdjust, notice)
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
        <button type="button" onClick={() => void open()} className={BUTTON}>
          {t.widgets.decor.choose}
        </button>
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
        {input}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger dv:mt-1 dv:text-danger-fg">
          {error}
        </p>
      )}
      {fallback && (
        <button type="button" onClick={fallback} className={`mt-2 ${BUTTON}`}>
          {t.widgets.decor.chooseOther}
        </button>
      )}
    </div>
  )
}

/**
 * 파일 고르기 — 숨긴 input 과 여는 함수, 못 읽거나 저장 못 한 안내. 고른 파일은 decor.set 이 바로 위치 조정을 시작한다(onPicked).
 * 앱(1.5.1 부터)은 깔린 갤러리 앱 · Google 포토로 고른다 — 둘이면 어느 앱으로 고를지 시트로 묻고, 하나면 묻지 않고 그 앱을 연다.
 * 둘 다 없거나 웹 브라우저 · 옛 앱(native.photoSources 가 빈 목록)이면 지금처럼 input 하나다. 깔린 앱은 누르는 순간 묻는다(그사이 깔거나 지웠을 수 있다)
 */
function usePicker(kind: DecorKind, decor: Decor, onPicked: () => void, notice: string) {
  const { t } = useI18n()
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(notice)
  const [sources, setSources] = useState<PhotoSource[]>([])
  const [asking, setAsking] = useState(false)
  // 고를 앱이 하나뿐인데 그 앱이 실패했다 — 같은 앱을 다시 열면 또 실패하니 시스템 고르기(input)로 가는 버튼을 안내 곁에 둔다
  // 복원 경로의 '받지 못함'(notice)도 같은 안내라 버튼을 같이 둔다
  const [stuck, setStuck] = useState(notice === t.widgets.decor.notReceived)

  const pick = async (file: File | string | null) => {
    setError('')
    setStuck(false)
    try {
      const saved = await decor.set(kind, file)
      if (!saved) setError(t.widgets.decor.notSaved)
      // 고른 파일은 바로 위치 조정으로 — 저장을 못 했으면 안내를 보도록 메뉴는 둔다
      else if (file instanceof File) onPicked()
    } catch (e) {
      // 큰 사진을 풀 메모리가 없는 것과 형식이 틀린 것은 고칠 길이 달라 안내를 가른다
      setError(e instanceof ImageTooLargeError ? t.widgets.decor.tooLarge : t.widgets.decor.unreadable)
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
  const pickFrom = (from: PhotoSource, all: PhotoSource[]) => {
    setAsking(false)
    setError('')
    setStuck(false)
    writePref(KEYS.decorPicking, kind)
    native
      .pickPhoto(from)
      .then((file) => file && pick(file))
      .catch(() => {
        // 앱이 고른 이미지를 넘기지 못했거나 읽지 못했다 — 같은 앱으로 다시 골라도 또 실패하니 다른 길로 안내한다.
        // 넘겨받은 파일을 그리지 못하면 pick 이 unreadable · tooLarge 를 보인다
        const other = all.find((s) => s !== from)
        setError(other ? t.widgets.decor.notReceivedVia[other] : t.widgets.decor.notReceived)
        setStuck(!other)
      })
      .finally(() => writePref(KEYS.decorPicking, null))
  }
  const open = async () => {
    // 웹 브라우저(iPhone Safari 등)는 누름 안에서 바로 연다 — await 뒤로 밀리면 사용자 활성화가 끊겨 Safari 는 아무것도 열지 않는다
    if (!native.hasPhotoPicker()) return ref.current?.click()
    const list = await native.photoSources().catch((): PhotoSource[] => [])
    setSources(list)
    if (list.length > 1) setAsking(true)
    else if (list.length === 1) pickFrom(list[0], list)
    // 고를 앱이 없는 앱(1.5.0 · Pixel 에 Google 포토도 없을 때) — Android WebView 는 누른 뒤 잠깐 사용자 활성화가 남아 await 뒤에도 input 이 열린다
    else ref.current?.click()
  }

  return {
    open,
    input: (
      <>
        {input}
        {sources.length > 1 && <PhotoSourceModal label={t.widgets.decor[kind]} open={asking} onPick={(from) => pickFrom(from, sources)} onClose={() => setAsking(false)} />}
      </>
    ),
    error,
    /** 시스템 고르기를 여는 버튼의 동작 — 앱이 하나뿐인데 실패했을 때만. 누름 안에서 바로 열어야 input 이 열린다 */
    fallback: stuck ? () => ref.current?.click() : undefined,
    pick,
  }
}

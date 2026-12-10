import { Cloud, Images, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { useI18n } from '@/shared/i18n'
import type { PhotoSource } from '@/shared/lib'
import { DV_MODAL_EYEBROW, DV_MODAL_TITLE, DV_TILE, DV_TILE_ICON, Modal } from '@/shared/ui'

const ICONS: Record<PhotoSource, LucideIcon> = { gallery: Images, googlePhotos: Cloud }

/** '이미지 선택'을 누르면 어느 앱으로 고를지 묻는 시트 — 갤러리 앱 · Google 포토가 둘 다 깔린 앱에서만(DecorMenu). 바로가기의 웹 · 앱 고르기(OpenWithModal)와 같은 모양 */
export function PhotoSourceModal({ label, open, onPick, onClose }: { label: string; open: boolean; onPick: (from: PhotoSource) => void; onClose: () => void }) {
  const { t } = useI18n()
  const titleId = useId()

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} compact>
      <div className="p-6 pr-16 sm:p-8 sm:pr-20">
        <p className={`text-[15px] font-semibold text-accent ${DV_MODAL_EYEBROW}`}>{label}</p>
        <h2 id={titleId} className={`mt-2 text-[22px]/[1.3] font-bold tracking-[-0.025em] ${DV_MODAL_TITLE}`}>
          {t.widgets.decor.choose}
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-2.5 px-6 pb-6 sm:px-8 sm:pb-8 dv:gap-2">
        {(['gallery', 'googlePhotos'] as const).map((from) => {
          const Icon = ICONS[from]
          return (
            <button
              key={from}
              type="button"
              onClick={() => onPick(from)}
              className={`group flex cursor-pointer flex-col items-center gap-3 rounded-2xl bg-subtle px-3 py-5 text-center ring-1 ring-line transition-[background-color,box-shadow,scale] duration-200 hover:bg-raised hover:ring-fg/15 active:scale-[0.98] ${DV_TILE}`}
            >
              <span className={`grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent transition-colors group-hover:bg-accent-fill group-hover:text-white ${DV_TILE_ICON}`}>
                <Icon className="size-6 dv:size-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-[15px] font-bold dv:text-sm dv:font-semibold">{t.widgets.decor[from]}</span>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

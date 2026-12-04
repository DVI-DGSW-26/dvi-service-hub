import { useI18n } from '@/shared/i18n'
import { shortDate } from '@/shared/format'
import { useCreateNotice, useDeleteNotice } from '../api/queries'
import type { Notice } from '@/shared/types'
import { ComposeModal, DV_CHIP, DV_TILE, DV_TONE, DeletableItem, LoadError, TextField, isHttpUrl, useComposeForm } from '@/shared/ui'

/** 서버 한도 (명세 2.2) */
const MAX = { title: 100, summary: 150, body: 5000, url: 500 }

const blank = () => ({ title: '', summary: '', body: '', important: false, url: '' })

interface NoticeComposerProps {
  open: boolean
  onClose: () => void
  /** 이미 올라온 공지 — 왼쪽 목록 */
  items: Notice[]
  /** 목록을 받지 못했을 때의 오류 — 받은 글이 없으면 '등록된 글이 없어요' 대신 이유와 다시 시도를 보인다(경조사 시트와 같다) */
  error?: unknown
}

/** 전사 공지 작성 (notice:write · admin). 날짜는 등록한 날로 붙는다 */
export function NoticeComposer({ open, onClose, items, error: listError }: NoticeComposerProps) {
  const { t, lang } = useI18n()
  const c = t.compose.notice
  const compose = useComposeForm(blank)
  const { form, set, error, shown } = compose
  const create = useCreateNotice()
  const remove = useDeleteNotice()

  const errors = {
    title: form.title.trim() ? undefined : t.compose.required,
    summary: form.summary.trim() ? undefined : t.compose.required,
    body: form.body.trim() ? undefined : t.compose.required,
    url: !form.url.trim() || isHttpUrl(form.url.trim()) ? undefined : t.compose.urlInvalid,
  }
  const err = (key: keyof typeof errors) => shown(errors, key)

  const onSubmit = () =>
    void compose.submit(Object.values(errors).some(Boolean), async () => {
      await create.mutateAsync({
        title: form.title.trim(),
        summary: form.summary.trim(),
        // 본문은 줄바꿈 · 앞뒤 공백을 그대로 저장한다 (명세 2.2)
        body: form.body,
        important: form.important,
        url: form.url.trim() || null,
      })
      onClose()
    })

  return (
    <ComposeModal
      open={open}
      onClose={onClose}
      eyebrow={c.eyebrow}
      title={c.title}
      description={c.description}
      asideTitle={c.list}
      asideHint={c.listHint}
      aside={
        items.length ? (
          <ul className="space-y-0.5">
            {items.map((n) => (
              <DeletableItem key={n.id} title={n.title} onDelete={() => remove.mutateAsync(n.id)}>
                <span className="flex items-center gap-2">
                  {n.important && <span className={`flex-none rounded-md bg-danger-fill px-1.5 py-px text-xs font-bold text-white ${DV_CHIP} ${DV_TONE.danger}`}>{t.home.notice.important}</span>}
                  <span className="min-w-0 truncate text-[15px] font-semibold dv:text-sm">{n.title}</span>
                </span>
                <span className="mt-0.5 block text-[13px] text-muted dv:text-xs">{shortDate(n.date, lang)}</span>
              </DeletableItem>
            ))}
          </ul>
        ) : listError ? (
          <LoadError error={listError} className="px-2 text-sm" />
        ) : (
          <p className="px-2 text-sm text-muted">{c.listEmpty}</p>
        )
      }
      onSubmit={onSubmit}
      submitting={create.isPending}
      error={error}
    >
      <TextField label={c.subject} required error={err('title')} value={form.title} onChange={(v) => set('title', v)} placeholder={c.subjectPlaceholder} max={MAX.title} />
      <TextField label={c.summary} required hint={c.summaryHint} error={err('summary')} value={form.summary} onChange={(v) => set('summary', v)} placeholder={c.summaryPlaceholder} max={MAX.summary} />
      <TextField label={c.body} required error={err('body')} value={form.body} onChange={(v) => set('body', v)} placeholder={c.bodyPlaceholder} max={MAX.body} rows={6} />

      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- 글은 span 두 겹 안(깊이 3)이라 규칙이 못 본다. input 을 감싸 이름은 붙는다 */}
      <label className={`flex cursor-pointer items-start gap-3 rounded-xl bg-subtle p-3.5 ring-1 ring-line transition-colors hover:bg-raised ${DV_TILE} dv:gap-2 dv:p-3`}>
        <input
          type="checkbox"
          checked={form.important}
          onChange={(e) => set('important', e.target.checked)}
          className="mt-0.5 size-5 flex-none cursor-pointer accent-[var(--color-danger-fill)] dv:size-4 dv:accent-[var(--color-brand)]"
        />
        <span>
          <span className="block text-[15px] font-semibold dv:text-sm">{c.important}</span>
          <span className="mt-0.5 block text-[13px] text-muted dv:text-xs">{c.importantHint}</span>
        </span>
      </label>

      <TextField label={c.url} hint={c.urlHint} error={err('url')} type="url" value={form.url} onChange={(v) => set('url', v)} placeholder="https://" max={MAX.url} />
    </ComposeModal>
  )
}

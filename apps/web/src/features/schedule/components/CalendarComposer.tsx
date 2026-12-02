import { useQuery } from '@tanstack/react-query'
import { useI18n } from '@/shared/i18n'
import { addMonths, monthKey, monthOf, toIso } from '@/shared/lib'
import { shortDate } from '@/shared/format'
import { calendarQueries, useCreateCalendarEntry, useDeleteCalendarEntry } from '../api/queries'
import { ENTRY_TONE } from '../lib/constants'
import { entryRangeError, type CalendarMonth } from '../lib/entries'
import type { CalendarEntryKind, CalendarEvent } from '@/shared/types'
import { Badge, DatePicker, Field, Segmented, ComposeModal, DeletableItem, LoadError, TextField, isHttpUrl, useComposeForm } from '@/shared/ui'

const KINDS: CalendarEntryKind[] = ['EVENT', 'CONGRATS', 'CONDOLENCE']
/** 서버 한도 (POST /calendar/manual) */
const MAX = { title: 100, body: 1000, url: 500 }

const blank = () => ({ kind: 'CONGRATS' as CalendarEntryKind, title: '', date: toIso(new Date()), end: '', body: '', url: '' })

interface CalendarComposerProps {
  open: boolean
  onClose: () => void
}

/**
 * 경조사 · 행사 작성 — 허브에 올려 캘린더에 플로우 일정과 함께 보인다. 왼쪽 목록은 이번 달 · 다음 달에 허브로 올린 것(지우기).
 * 끝나는 날을 비우거나 첫날과 같게 두면 하루짜리다
 */
export function CalendarComposer({ open, onClose }: CalendarComposerProps) {
  const { t, f, lang } = useI18n()
  const c = t.compose.calendar
  const compose = useComposeForm(blank)
  const { form, set, error, shown } = compose
  const create = useCreateCalendarEntry()
  const remove = useDeleteCalendarEntry()

  const month = monthOf(new Date())
  // 목록만이 아니라 허브 쪽을 못 받았는지도 본다 — 못 받았는데 '올린 것 없음' 으로 보이면 이미 올린 것을 또 올린다
  const whole = (m: CalendarMonth) => m
  const thisMonth = useQuery({ ...calendarQueries.month(monthKey(month)), select: whole, enabled: open })
  const nextMonth = useQuery({ ...calendarQueries.month(monthKey(addMonths(month, 1))), select: whole, enabled: open })
  // 두 달에 걸친 것은 양쪽에 다 오니 id 로 한 번만
  const items = [...new Map([...(thisMonth.data?.events ?? []), ...(nextMonth.data?.events ?? [])].filter((e) => e.source === 'hub').map((e) => [e.id, e])).values()]
  const hubError = [thisMonth, nextMonth].map((q) => (q.data?.failed?.source === 'hub' ? q.data.failed.error : q.error)).find(Boolean)

  const range = entryRangeError(form.date, form.end)
  const errors: Partial<Record<string, string>> = {
    title: form.title.trim() ? undefined : t.compose.required,
    date: form.date ? undefined : t.compose.required,
    end: range === 'before' ? c.endBefore : range === 'tooLong' ? c.tooLong : undefined,
    url: !form.url.trim() || isHttpUrl(form.url.trim()) ? undefined : t.compose.urlInvalid,
  }
  const err = (key: string) => shown(errors, key)

  const onSubmit = () =>
    void compose.submit(Object.values(errors).some(Boolean), async () => {
      await create.mutateAsync({
        kind: form.kind,
        title: form.title.trim(),
        date: form.date,
        end: form.end && form.end !== form.date ? form.end : null,
        // 줄바꿈 그대로 저장한다
        body: form.body.trim() ? form.body : null,
        url: form.url.trim() || null,
      })
      onClose()
    })

  const period = (e: CalendarEvent) => (e.end ? f(t.calendar.period, { start: shortDate(e.date, lang), end: shortDate(e.end, lang) }) : shortDate(e.date, lang))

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
            {items.map((e) => (
              <DeletableItem key={e.id} title={e.title} onDelete={() => remove.mutateAsync(e.entryId ?? '')}>
                <span className="flex items-start gap-2.5">
                  <Badge tone={ENTRY_TONE[e.kind as CalendarEntryKind]}>{t.calendar.kind[e.kind as CalendarEntryKind]}</Badge>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold break-keep dv:text-sm">{e.title}</span>
                    <span className="mt-0.5 block text-[13px] text-muted dv:text-xs">{period(e)}</span>
                  </span>
                </span>
              </DeletableItem>
            ))}
          </ul>
        ) : hubError ? (
          <LoadError error={hubError} className="px-2 text-sm" />
        ) : (
          <p className="px-2 text-sm text-muted">{c.listEmpty}</p>
        )
      }
      onSubmit={onSubmit}
      submitting={create.isPending}
      error={error}
    >
      <Field label={c.kind} group>
        <Segmented<CalendarEntryKind> label={c.kind} value={form.kind} onChange={(v) => set('kind', v)} options={KINDS.map((k) => ({ value: k, label: t.calendar.kind[k] }))} />
      </Field>

      <TextField label={c.subject} required error={err('title')} value={form.title} onChange={(v) => set('title', v)} placeholder={c.subjectPlaceholder} max={MAX.title} />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-4">
        <Field label={c.date} required error={err('date')} group>
          <DatePicker value={form.date} onChange={(v) => set('date', v)} label={c.date} invalid={!!err('date')} />
        </Field>
        <Field label={c.end} error={err('end')} group>
          <DatePicker value={form.end} onChange={(v) => set('end', v)} label={c.end} invalid={!!err('end')} />
        </Field>
      </div>
      <p className="-mt-2 text-[13px] text-muted dv:text-xs">{c.endHint}</p>

      <TextField label={c.body} error={err('body')} value={form.body} onChange={(v) => set('body', v)} placeholder={c.bodyPlaceholder} max={MAX.body} rows={4} />

      <TextField label={c.url} hint={c.urlHint} error={err('url')} type="url" value={form.url} onChange={(v) => set('url', v)} placeholder="https://" max={MAX.url} />
    </ComposeModal>
  )
}

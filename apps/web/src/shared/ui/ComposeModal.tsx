import { Trash2 } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { useI18n } from '@/shared/i18n'
import { Field, controlClass } from './Field'
import { Modal } from './Modal'
import { DV_BUTTON, DV_SIZE } from './dv'
interface ComposeModalProps {
  open: boolean
  onClose: () => void
  /** 제목 위 작은 글씨 (어느 패널에 올라가는지) */
  eyebrow: string
  title: string
  description: string
  /** 왼쪽 목록 — 이미 올라온 글 */
  asideTitle: string
  /** 목록 제목 아래 한 줄 — 언제 내려가는지 */
  asideHint: string
  aside: ReactNode
  onSubmit: () => void
  submitting: boolean
  /** 등록 대신 다른 글자 (고치기는 '저장') */
  submitLabel?: string
  /** 등록 실패 문구 */
  error?: string
  children: ReactNode
}

/** 지우기를 묻는 중인 글 — 목록의 휴지통을 누르면 모달 아래 버튼 줄이 '취소 · 삭제' 로 바뀐다 */
interface PendingDelete {
  id: string
  title: string
  run: () => Promise<void>
  /** 누른 휴지통 — 묻기를 거두면 초점을 여기로 돌린다 */
  trigger?: HTMLElement
}
// 작성 모달 밖에서는 쓰지 않는다 — 기본값의 ask 는 아무것도 하지 않는다
/** 붙는 순간 한 번 초점 — 함수가 늘 같아 다시 그려도 초점을 빼앗지 않는다 */
const focusOnMount = (el: HTMLElement | null) => el?.focus()
const DeleteContext = createContext<{ pending: PendingDelete | null; deleting: boolean; ask: (p: PendingDelete) => void; cancel: () => void; drop: (id: string) => void }>({
  pending: null,
  deleting: false,
  ask: () => undefined,
  cancel: () => undefined,
  drop: () => undefined,
})

/**
 * 글쓰기 모달 — 오늘의 일정 모달과 같은 틀(위 머리말 · 왼쪽 목록 · 오른쪽 본문)에 본문 자리로 폼을 넣는다.
 * 왼쪽에는 이미 올라온 글을 보여 겹치는 내용을 쓰지 않게 한다. 좁은 화면은 폼이 먼저, 목록은 아래.
 */
export function ComposeModal({ open, onClose, eyebrow, title, description, asideTitle, asideHint, aside, onSubmit, submitting, submitLabel, error, children }: ComposeModalProps) {
  const titleId = useId()
  const { t, f } = useI18n()
  const [pending, setPending] = useState<PendingDelete | null>(null)
  // 지우는 중인 글 · 지우지 못한 글의 id — 요청이 끝났을 때 그사이 묻는 글이 바뀌었으면 그 글을 닫거나 실패로 표시하지 않는다
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [failedId, setFailedId] = useState<string | null>(null)
  const deleting = deletingId !== null
  // 지운 뒤 초점을 둘 곳 — 묻던 줄과 버튼 줄이 사라지므로 목록 제목으로(초점이 body 로 빠지지 않게)
  const listTitleRef = useRef<HTMLHeadingElement>(null)
  // 지우는 동안에는 다른 글을 묻지 않는다 — 요청은 되돌릴 수 없어 묻는 글이 바뀌면 결과가 엉뚱한 줄에 붙는다
  const ask = (p: PendingDelete) => {
    if (deleting) return
    setPending(p)
    setFailedId(null)
  }
  // 묻기를 거둔다(취소 · Esc) — 지우는 중에는 결과를 기다린다. 버튼 줄이 바뀌어 초점이 빠지지 않게 누른 휴지통으로 돌린다
  const cancelAsk = () => {
    if (deleting || !pending) return
    pending.trigger?.focus()
    setPending(null)
  }
  // 묻는 중의 Esc 는 시트를 닫지 않고 묻기만 거둔다 — 적던 글이 사라지지 않게. 시트(dialog)의 Esc 닫기보다 먼저 받아 막는다
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const dialog = formRef.current?.closest('dialog')
    if (!pending || !dialog) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancelAsk()
    }
    dialog.addEventListener('keydown', onKey)
    return () => dialog.removeEventListener('keydown', onKey)
  })
  // 묻던 줄이 목록에서 사라지면(다른 사람이 지운 뒤 다시 받은 경우) 묻기도 거둔다 — 없는 글을 계속 묻지 않게
  const drop = useCallback((id: string) => setPending((p) => (p?.id === id ? null : p)), [])
  // 묻기가 거둬져 버튼 줄이 바뀌었는데 초점이 빠졌으면(줄이 사라진 경우) 목록 제목으로
  useEffect(() => {
    if (!pending && document.activeElement === document.body && formRef.current?.closest('dialog[open]')) listTitleRef.current?.focus()
  }, [pending])
  const submit = (e: SubmitEvent) => {
    e.preventDefault()
    if (!submitting && !pending) onSubmit()
  }
  const remove = async () => {
    if (!pending || deleting) return
    const target = pending
    setDeletingId(target.id)
    setFailedId(null)
    try {
      await target.run()
      setPending((p) => (p?.id === target.id ? null : p))
      listTitleRef.current?.focus()
    } catch {
      setFailedId(target.id)
    } finally {
      setDeletingId(null)
    }
  }
  const BUTTON = 'h-11 cursor-pointer rounded-xl text-[15px] transition-[background-color,opacity,scale] duration-150 active:scale-95'
  const CANCEL = `${BUTTON} px-5 font-semibold ring-1 ring-line hover:bg-subtle ${DV_SIZE.md} ${DV_BUTTON.secondary}`

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} wide className="lg:h-[70dvh]">
      <form ref={formRef} onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-none border-b border-line p-6 pr-16 sm:p-8 sm:pr-20 dv:px-6 dv:py-5 dv:pr-16 dv:sm:px-6 dv:sm:py-5 dv:sm:pr-16">
          <p className="text-[15px] font-semibold text-accent dv:text-xs dv:font-medium dv:text-fg-muted">{eyebrow}</p>
          <h2 id={titleId} className="mt-2 text-[clamp(22px,2.4vw,28px)]/[1.3] font-bold tracking-[-0.025em] dv:mt-1 dv:text-xl dv:font-semibold dv:tracking-normal">
            {title}
          </h2>
          <p className="mt-1.5 text-base text-muted dv:mt-1 dv:text-sm">{description}</p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain @2xl:flex-row @2xl:overflow-hidden">
          <DeleteContext value={{ pending, deleting, ask, cancel: cancelAsk, drop }}>
            <aside className="order-last flex-none border-t border-line p-4 @2xl:order-first @2xl:w-80 @2xl:overflow-y-auto @2xl:overscroll-contain @2xl:border-t-0 @2xl:border-r">
              <h3 ref={listTitleRef} tabIndex={-1} className="px-2 text-sm font-bold outline-none text-muted dv:text-[0.6875rem] dv:font-semibold dv:tracking-wide dv:text-fg-subtle">{asideTitle}</h3>
              <p className="px-2 pt-0.5 pb-2 text-[13px] text-muted dv:text-xs dv:text-fg-subtle">{asideHint}</p>
              {aside}
            </aside>
          </DeleteContext>
          <div className="min-w-0 flex-1 space-y-5 p-6 sm:p-8 @2xl:overflow-y-auto @2xl:overscroll-contain dv:space-y-4 dv:sm:p-6">{children}</div>
        </div>

        {pending ? (
          // 지우기 확인 — 따로 창을 띄우지 않고 같은 자리의 버튼 줄을 바꾼다. 빈 왼쪽에 묻는 글
          <div key="confirm" role="group" aria-label={f(t.compose.deleteNamed, { title: pending.title })} className="flex flex-none items-center justify-end gap-2 border-t border-line px-6 py-4">
            <p role="alert" className="mr-auto min-w-0 text-[15px] font-semibold text-danger dv:text-sm dv:font-medium dv:text-danger-fg">
              {failedId === pending.id ? t.compose.deleteError : t.compose.confirmDelete}
            </p>
            <button type="button" onClick={cancelAsk} aria-disabled={deleting || undefined} className={`flex-none ${CANCEL} aria-disabled:cursor-wait aria-disabled:opacity-60`}>
              {t.compose.cancel}
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              // disabled 이면 누른 버튼에서 초점이 빠져 body 로 간다 — 지우는 동안은 aria-disabled 로 막기만 한다
              aria-disabled={deleting || undefined}
              // 휴지통을 누른 바로 다음 할 일이라 초점을 옮긴다 (autoFocus 는 모달 안에서 먹지 않았다)
              ref={focusOnMount}
              className={`flex-none ${BUTTON} bg-danger-fill px-6 font-bold text-white hover:brightness-110 aria-disabled:cursor-wait aria-disabled:opacity-60 ${DV_SIZE.md} ${DV_BUTTON.danger}`}
            >
              {t.compose.delete}
            </button>
          </div>
        ) : (
          // key — 확인 줄과 같은 div 라 다시 쓰면 초점이 '삭제' 에서 '등록' 으로 그대로 넘어간다(Enter 로 등록될 수 있다)
          <div key="actions" className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">
            {error && (
              <p role="alert" className="mr-auto text-sm font-semibold text-danger dv:text-xs dv:font-medium">
                {error}
              </p>
            )}
            <button type="button" onClick={onClose} className={CANCEL}>
              {t.compose.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`${BUTTON} bg-accent-fill px-6 font-bold text-white shadow-[0_4px_12px_-4px_oklch(0_0_0/0.3)] disabled:cursor-wait disabled:opacity-60 ${DV_SIZE.md} ${DV_BUTTON.primary}`}
            >
              {submitting ? t.compose.submitting : (submitLabel ?? t.compose.submit)}
            </button>
          </div>
        )}
      </form>
    </Modal>
  )
}

/**
 * 왼쪽 목록의 한 줄 + 삭제. 브라우저 확인 창 대신 모달 아래 버튼 줄에서 한 번 더 묻는다 — 잘못 눌러도 바로 지워지지 않게.
 * 묻는 동안 이 줄을 빨간 테두리로 짚어 둔다.
 */
export function DeletableItem({ title, onDelete, children }: { title: string; onDelete: () => Promise<void>; children: ReactNode }) {
  const { t, f } = useI18n()
  const id = useId()
  const { pending, deleting, ask, cancel, drop } = use(DeleteContext)
  const asking = pending?.id === id
  useEffect(() => () => drop(id), [drop, id])

  return (
    <li className={`rounded-xl px-2 py-2 transition-colors dv:rounded-lg ${asking ? 'bg-danger-soft ring-1 ring-danger/40 dv:ring-danger-line' : 'hover:bg-subtle'}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{children}</div>
        <button
          type="button"
          // 눌림(aria-pressed) 버튼이라 한 번 더 누르면 묻기를 거둔다
          onClick={(e) => (asking ? cancel() : ask({ id, title, run: onDelete, trigger: e.currentTarget }))}
          aria-label={f(t.compose.deleteNamed, { title })}
          aria-pressed={asking}
          aria-disabled={deleting || undefined}
          title={t.compose.delete}
          className={`grid size-8 flex-none cursor-pointer place-items-center rounded-lg transition-[background-color,color,scale] duration-150 hover:bg-danger-soft hover:text-danger active:scale-90 dv:size-9 dv:rounded-md dv:hover:bg-danger-soft dv:hover:text-danger-fg aria-disabled:cursor-wait ${asking ? 'text-danger dv:text-danger-fg' : 'text-muted dv:text-fg-muted'}`}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  required?: boolean
  placeholder?: string
  /** 서버 한도 — 넘기면 서버가 400 으로 거절하므로 칸에서 먼저 막는다 */
  max: number
  type?: 'text' | 'url'
  /** 있으면 여러 줄 (본문) */
  rows?: number
}

/** 이름 + 글 칸. 잘못 적은 칸은 빨갛게 */
export function TextField({ label, value, onChange, error, hint, required, placeholder, max, type = 'text', rows }: TextFieldProps) {
  const control = { value, placeholder, maxLength: max, 'aria-invalid': !!error }
  return (
    <Field label={label} required={required} hint={hint} error={error}>
      {rows ? (
        <textarea
          {...control}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          // 끌어서 줄여도 몇 줄은 보이게 (6줄 → 8rem, 4줄 → 6rem)
          style={{ minHeight: `${rows + 2}rem` }}
          className={`${controlClass} resize-y leading-relaxed dv:h-auto dv:py-2`}
        />
      ) : (
        <input {...control} type={type} onChange={(e) => onChange(e.target.value)} className={controlClass} />
      )}
    </Field>
  )
}

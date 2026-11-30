import type { CalendarEntryKind } from '@/shared/types'
import type { BadgeTone } from '@/shared/ui'

/** 경조사 · 행사 종류 배지 색 */
export const ENTRY_TONE: Record<CalendarEntryKind, BadgeTone> = { EVENT: 'accent', CONGRATS: 'ok', CONDOLENCE: 'neutral' }

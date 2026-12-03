import { useI18n } from '@/shared/i18n'

/**
 * 바깥 서버(플로우 · 행사 아카이브)는 제목 없이 줄 수 있다 — 빈 문자열로 온다 (명세 4.1 · 6.1).
 * 화면에 빈 줄이 생기지 않게 '(제목 없음)' 으로.
 */
export function useTitle() {
  const { t } = useI18n()
  return (title: string) => title.trim() || t.common.untitled
}

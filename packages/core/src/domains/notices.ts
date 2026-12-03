// 전사 공지 API (포털 대시보드 명세 v0.5) — 화면은 이 함수를 직접 부르지 않고 noticeQueries 를 쓴다
// 열쇠(queryKey)는 noticeKeys 에 둔다. 글을 쓰거나 지우면 그 열쇠를 무효로 돌려 보던 패널이 다시 받는다.

import { queryOptions } from '@tanstack/react-query'
import { seg, type Http, type Opts } from '../shared/http.ts'
import type { Notice, NoticeInput } from '../shared/types.ts'

export const noticeKeys = { list: ['notices'] as const }

/** 전사 공지 — 최신순. 권한: 조회 employee · 등록 · 삭제 service-hub 의 notice:write 또는 admin */
export const createNoticesApi = (http: Http) => ({
  list: ({ signal }: Opts = {}) => http.get<Notice[]>('/notices', { signal }),
  create: (input: NoticeInput) => http.post<Notice>('/notices', input),
  remove: (id: string) => http.delete(`/notices/${seg(id)}`),
})

export type NoticesApi = ReturnType<typeof createNoticesApi>

export const createNoticeQueries = (api: NoticesApi) => ({
  list: () => queryOptions({ queryKey: noticeKeys.list, queryFn: ({ signal }) => api.list({ signal }) }),
})

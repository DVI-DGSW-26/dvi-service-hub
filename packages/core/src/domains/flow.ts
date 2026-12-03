// 플로우 "대외업무 공유방" 글 — 허브 서버의 기존 API (feat/flow-posts 브랜치에서 옮겼다). 화면은 flowQueries 를 쓴다

import { queryOptions } from '@tanstack/react-query'
import { FLOW_STALE } from '../shared/cache.ts'
import type { Http, Opts } from '../shared/http.ts'

/** 공유방의 글 한 건. 로그인한 본인의 플로우 계정 기준이다 */
export interface FlowPost {
  id: string
  /** post 글 · task 업무 · schedule 일정 · todo 할일 */
  type: 'post' | 'task' | 'schedule' | 'todo' | 'other'
  title: string
  content: string
  author: string
  /** 한국 시각, 예: 2026-05-09T09:30 */
  registeredAt?: string
  commentCount: number
  /** 본인이 읽었는지. 플로우가 알려주지 않은 글에는 없다 */
  read?: boolean
}

export interface FlowPostPage {
  projectTitle?: string
  posts: FlowPost[]
  hasNext: boolean
  nextCursor?: number
}

export const createFlowApi = (http: Http) => ({
  posts: (cursor: number, pageSize: number, { signal }: Opts = {}) => http.get<FlowPostPage>('/flow/posts', { params: { cursor, pageSize }, signal }),
})

export type FlowApi = ReturnType<typeof createFlowApi>

/** 위젯에 받는 글 수 — 큰 칸에 들어가는 만큼. 더 보려면 플로우에서 연다 */
const FLOW_PAGE = 8

export const createFlowQueries = (api: FlowApi) => ({
  posts: () =>
    queryOptions({
      queryKey: ['flow', 'posts'] as const,
      queryFn: ({ signal }) => api.posts(0, FLOW_PAGE, { signal }),
      staleTime: FLOW_STALE,
    }),
})

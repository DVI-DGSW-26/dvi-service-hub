// 사내 주요 소식 API (포털 대시보드 명세 v0.5) — 화면은 이 함수를 직접 부르지 않고 newsQueries 를 쓴다

import { infiniteQueryOptions } from '@tanstack/react-query'
import { FLOW_STALE } from '../shared/cache.ts'
import type { Http, Opts } from '../shared/http.ts'
import type { NewsPage } from '../shared/types.ts'

/** 사내 주요 소식 — 최신순. cursor 는 앞 응답의 nextCursor 를 그대로 */
export const createNewsApi = (http: Http) => ({
  page: ({ limit = 6, cursor }: { limit?: number; cursor?: string } = {}, { signal }: Opts = {}) =>
    http.get<NewsPage>('/news', { params: { limit, cursor }, signal }),
})

export type NewsApi = ReturnType<typeof createNewsApi>

/** 사내 소식 한 쪽 크기 (사내정보 3열 두 줄) */
export const NEWS_PAGE = 6

export const createNewsQueries = (api: NewsApi) => ({
  /**
   * 소식 쪽 넘기기. 홈은 첫 쪽만, 사내정보는 '더 보기'로 다음 쪽을 이어 받는다 — 같은 캐시다.
   * 그림 주소가 30~60분 뒤 만료되므로 오래 두지 않는다(gcTime).
   */
  pages: () =>
    infiniteQueryOptions({
      queryKey: ['news'] as const,
      queryFn: ({ pageParam, signal }) => api.page({ limit: NEWS_PAGE, cursor: pageParam }, { signal }),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor,
      staleTime: FLOW_STALE,
      gcTime: 20 * 60_000,
    }),
})

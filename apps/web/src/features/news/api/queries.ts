// 사내 주요 소식 데이터 훅 — API 함수 · queryOptions 는 @dvi/core 에 있다

import { createNewsApi, createNewsQueries } from '@dvi/core'
import { hubApi } from '@/shared/api'

export { NEWS_PAGE } from '@dvi/core'

export const newsQueries = createNewsQueries(createNewsApi(hubApi))

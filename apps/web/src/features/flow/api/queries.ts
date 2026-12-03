// 플로우 공유방 글 데이터 훅 — API 함수 · queryOptions 는 @dvi/core 에 있다

import { createFlowApi, createFlowQueries } from '@dvi/core'
import { hubApi } from '@/shared/api'

export const flowQueries = createFlowQueries(createFlowApi(hubApi))

/**
 * 그 방을 본인 계정으로 플로우에서 여는 주소. 서버가 플로우의 본인용 로그인 링크로 넘겨 보낸다(302).
 * axios 로 부르지 않고 링크의 href 로 쓴다 — 브라우저가 따라가야 플로우가 열린다.
 * 플로우가 글 단위 링크를 주지 않아 글을 눌러도 방이 열린다.
 */
export const FLOW_OPEN_URL = '/api/hub/flow/open'

// 로그인 사용자 · 계정 설정 데이터 훅 — API 함수 · queryOptions 는 @dvi/core 에 있다.
// 로그인 정보(me)는 웹의 fetchMe(/api/auth/me — 세션이 끝나면 늘리거나 로그인으로 보낸다)를 넣는다.

import { createAccountApi, createAccountQueries } from '@dvi/core'
import { hubApi } from '@/shared/api'
import { fetchMe } from './auth'

export const accountQueries = createAccountQueries(createAccountApi(hubApi), fetchMe)

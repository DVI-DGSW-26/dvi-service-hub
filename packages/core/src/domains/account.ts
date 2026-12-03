// 로그인 사용자 · 계정 설정 — 허브 서버의 /account/* (서버 저장소 docs/account-api.md).
// 로그인 정보(me)는 허브 웹의 /api/auth/me 가 준다 — 세션 · 갱신 방식이 앱마다 달라 부르는 함수(fetchMe)를 앱이 넣는다.

import { queryOptions } from '@tanstack/react-query'
import type { Http, Opts } from '../shared/http.ts'
import type { AccountCredentials, AccountProfile, AccountSession, Me } from '../shared/types.ts'

export const createAccountApi = (http: Http) => ({
  /** 내 부서 — 정할 수 없으면 빈 객체 */
  profile: ({ signal }: Opts = {}) => http.get<AccountProfile>('/account/profile', { signal }),
  /** 내 로그인 수단 (비밀번호 · OTP · 패스키) */
  credentials: ({ signal }: Opts = {}) => http.get<AccountCredentials>('/account/credentials', { signal }),
  /** 로그인한 기기 — 이 기기가 먼저, 그다음 마지막 활동 최신순 */
  sessions: ({ signal }: Opts = {}) => http.get<AccountSession[]>('/account/sessions', { signal }),
})

export type AccountApi = ReturnType<typeof createAccountApi>

/** 로그인 정보를 받는다. 받지 못했으면(로그인으로 보냄 · 연결 끊김) null */
export type FetchMe = (opts: Opts) => Promise<Me | null>

export const accountKeys = {
  me: ['auth', 'me'] as const,
  profile: ['account', 'profile'] as const,
  credentials: ['account', 'credentials'] as const,
  sessions: ['account', 'sessions'] as const,
}

export const createAccountQueries = (api: AccountApi, fetchMe: FetchMe) => ({
  /**
   * 로그인 정보 — 받으면 앱을 여는 동안 한 번.
   * 못 받았으면(null) 다시 보거나 연결이 돌아올 때 또 묻는다 — 이름 · 관리자 버튼이 빠진 채 남지 않게
   */
  me: () =>
    queryOptions({
      queryKey: accountKeys.me,
      queryFn: ({ signal }) => fetchMe({ signal }),
      staleTime: (q) => (q.state.data ? Infinity : 0),
      retry: false,
    }),

  /**
   * 내 부서 (GET /account/profile). 서버가 Keycloak 그룹을 그때그때 읽어, 부서를 옮기면 다음 조회에 바로 바뀐다.
   * 표시용이다 — 권한은 토큰의 역할로 본다
   */
  profile: () =>
    queryOptions({
      queryKey: accountKeys.profile,
      queryFn: ({ signal }) => api.profile({ signal }),
      staleTime: 5 * 60_000,
    }),

  /** 내 로그인 수단 (GET /account/credentials). 못 받아도 변경 · 등록 버튼은 쓸 수 있다 */
  credentials: () =>
    queryOptions({
      queryKey: accountKeys.credentials,
      queryFn: ({ signal }) => api.credentials({ signal }),
    }),

  /** 로그인한 기기 (GET /account/sessions). 설정 화면을 열 때마다 새로 받는다 */
  sessions: () =>
    queryOptions({
      queryKey: accountKeys.sessions,
      queryFn: ({ signal }) => api.sessions({ signal }),
    }),
})

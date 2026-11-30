// 로그인 사용자 · 계정 설정 데이터 훅.

import { queryOptions } from '@tanstack/react-query'
import { accountApi } from './account'
import { fetchMe } from './auth'

export const accountQueries = {
  /**
   * /api/auth/me — 받으면 앱을 여는 동안 한 번. 세션이 끝나면 fetchMe 가 로그인으로 보낸다.
   * 연결이 끊겨 못 받았으면(null) 다시 보거나 연결이 돌아올 때 또 묻는다 — 이름 · 관리자 버튼이 빠진 채 남지 않게
   */
  me: () =>
    queryOptions({
      queryKey: ['auth', 'me'],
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
      queryKey: ['account', 'profile'],
      queryFn: ({ signal }) => accountApi.profile({ signal }),
      staleTime: 5 * 60_000,
    }),

  /** 내 로그인 수단 (GET /account/credentials). 못 받아도 변경 · 등록 버튼은 쓸 수 있다 */
  credentials: () =>
    queryOptions({
      queryKey: ['account', 'credentials'],
      queryFn: ({ signal }) => accountApi.credentials({ signal }),
    }),

  /** 로그인한 기기 (GET /account/sessions). 설정 화면을 열 때마다 새로 받는다 */
  sessions: () =>
    queryOptions({
      queryKey: ['account', 'sessions'],
      queryFn: ({ signal }) => accountApi.sessions({ signal }),
    }),
}

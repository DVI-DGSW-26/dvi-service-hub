// 설정 화면의 계정 정보 — 허브 서버의 /account/* (서버 저장소 docs/account-api.md).

import type { AccountCredentials, AccountProfile, AccountSession } from '@/shared/types'
import { hubApi } from '@/shared/api'

interface Opts { signal?: AbortSignal }

export const accountApi = {
  /** 내 부서 — 정할 수 없으면 빈 객체 */
  profile: ({ signal }: Opts = {}) => hubApi.get<AccountProfile>('/account/profile', { signal }),
  /** 내 로그인 수단 (비밀번호 · OTP · 패스키) */
  credentials: ({ signal }: Opts = {}) => hubApi.get<AccountCredentials>('/account/credentials', { signal }),
  /** 로그인한 기기 — 이 기기가 먼저, 그다음 마지막 활동 최신순 */
  sessions: ({ signal }: Opts = {}) => hubApi.get<AccountSession[]>('/account/sessions', { signal }),
}

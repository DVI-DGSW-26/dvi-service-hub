import { useQuery } from '@tanstack/react-query'
import { preferenceQueries } from '../api/queries'

/** 허브 서버가 주는 쓰기 권한 이름 (GET /me 의 permissions) */
export type HubPermission = 'notice:write' | 'maintenance:write' | 'calendar:write'

/**
 * 쓰기 버튼을 보여 줄지 — 허브 서버의 GET /me permissions 를 그대로 따른다. 등록 · 삭제 API 가 허락하는 사람과 늘 같다
 * (service-hub 롤 · admin · 임시 관리자 HUB_ADMIN_EMAILS). 받기 전이나 못 받았으면 숨긴다. 막는 건 서버가 한다
 */
export function useCanWrite(permission: HubPermission) {
  return useQuery(preferenceQueries.me()).data?.permissions?.includes(permission) ?? false
}

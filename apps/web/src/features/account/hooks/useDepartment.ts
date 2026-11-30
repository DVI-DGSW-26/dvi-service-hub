import { useQuery } from '@tanstack/react-query'
import { accountQueries } from '../api/queries'

/**
 * 내 부서 이름 — 허브 서버(GET /account/profile). 설정 화면 · 사용자 메뉴가 같은 요청 하나를 나눠 쓴다.
 * department 는 서버가 부서를 정하지 못했거나(빈 객체) 못 받았으면 없다 — 둘은 failed 로 가른다
 */
export function useDepartment() {
  const { data, isPending, isError } = useQuery(accountQueries.profile())
  // 빈 글자로 와도 없는 것으로 본다
  const department = data?.department?.trim() ? data.department : undefined
  return { department, loading: isPending, failed: isError }
}

// 허브 서버의 기존 API — 서비스 목록 · 최근 사용 · 서비스 관리. 플로우 글은 flow.ts
// feat/flow-posts 브랜치의 src/api.ts(fetch)를 옮긴 것이다. 경로 · 모양은 그대로다.
// 서버가 목록을 주지 못하면 웹은 내장 목록(apps/web/src/features/systems/lib/services.ts)으로 돌아간다.

import { queryOptions } from '@tanstack/react-query'
import { ApiError } from '../shared/errors.ts'
import { seg, type Http, type Opts } from '../shared/http.ts'

export type Category = '업무' | '인사' | '정보' | '사내문화'

/** 로그인 방식. SSO 전환이 끝난 서비스는 'sso'로 바꾼다. */
export type AuthMode = 'sso' | 'separate' | 'none'

/**
 * 이 링크를 누구에게 보여줄 것인가.
 * 부서 이름으로 판단하지 않는다 — 부서가 늘 때마다 허브를 고치게 된다.
 * 토큰에 실려온 역할로만 판단한다.
 *
 *   public    로그인과 무관하게 항상 (회사 홈페이지)
 *   any       항상 표시 — 개별 로그인이라 접근 판단을 그쪽이 한다
 *   employee  realm 역할 employee — 부서가 배정된 재직자 전부
 *   client    해당 서비스의 client 역할이 있어야 보인다
 *
 * 링크를 숨기는 것은 안내이고 차단이 아니다. 실제 차단은 각 서비스가 한다.
 */
export type Access =
  | { type: 'public' }
  | { type: 'any' }
  | { type: 'employee' }
  | { type: 'client'; client: string; role: string }

export interface ServiceLink {
  label: string
  url: string
}

export interface Service {
  id: string
  name: string
  description: string
  category: Category
  /** 첫 번째 링크가 카드의 기본 이동 대상 */
  links: ServiceLink[]
  auth: AuthMode
  access: Access
  /** public/logos 아래 파일 경로. 없으면 emoji를 표시 */
  logo?: string
  emoji: string
  /** 아직 개발 중인 서비스. 카드에 로그인 방식 대신 '개발 중'을 표시한다 */
  inDevelopment?: boolean
  /**
   * 이 서비스 화면에 붙는 "서비스 이동" 버튼(switcher.js)의 자리.
   * 서비스의 버튼 · 탭바를 가리면 여기서 고친다 — 그 서비스 코드를 다시 고치지 않아도 된다(새 switcher 태그는 달아야 한다).
   *   position  왼쪽(기본) / 오른쪽 아래
   *   offset    화면 아래에서 버튼까지 px (기본 20). 하단 탭바가 있으면 그 높이 + 20
   */
  switcher?: { position?: 'left' | 'right'; offset?: number }
}

/**
 * 서버 응답을 Service[] 로 확인한다. 모양이 어긋난 항목은 버린다 —
 * 화면이 links[0] 을 바로 읽기 때문에, 잘못된 항목 하나가 전체를 깨뜨리면 안 된다.
 * 쓸 수 있는 항목이 하나도 없으면 null.
 */
function parseServices(data: unknown): Service[] | null {
  if (!Array.isArray(data)) return null
  const out = data.filter(isService)
  return out.length > 0 ? out : null
}

const AUTH: AuthMode[] = ['sso', 'separate', 'none']

function isService(x: unknown): x is Service {
  if (typeof x !== 'object' || x === null) return false
  const s = x as Record<string, unknown>
  const access = s.access as Record<string, unknown> | null | undefined
  return (
    typeof s.id === 'string' &&
    typeof s.name === 'string' &&
    typeof s.description === 'string' &&
    typeof s.category === 'string' &&
    typeof s.emoji === 'string' &&
    Array.isArray(s.links) &&
    s.links.length > 0 &&
    s.links.every(isLink) &&
    typeof access === 'object' &&
    access !== null &&
    (access.type === 'public' ||
      access.type === 'any' ||
      access.type === 'employee' ||
      (access.type === 'client' && typeof access.client === 'string' && typeof access.role === 'string')) &&
    AUTH.includes(s.auth as AuthMode)
  )
}

function isLink(x: unknown): x is ServiceLink {
  if (typeof x !== 'object' || x === null) return false
  const l = x as Record<string, unknown>
  if (typeof l.label !== 'string' || typeof l.url !== 'string') return false
  try {
    const protocol = new URL(l.url).protocol
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

/** 서비스 목록. 서버가 응답하지 않거나 모양이 어긋나면 예외 — 호출부가 내장 목록(services.ts)으로 돌아간다 */

export interface HubMe {
  /** "서비스 관리" 버튼을 보여줄지. 실제 차단은 서버가 한다 */
  admin: boolean
  /** 쓰기 권한 — notice:write · maintenance:write · calendar:write. 모르는 값은 무시한다. 이 칸이 없는 서버(배포 전 · 되돌린 판)도 있다 */
  permissions?: string[]
  recent: string[]
}


/** 관리 화면이 다루는 서비스 — 숨김 여부가 붙는다 */
export interface AdminService extends Service {
  enabled: boolean
}

/** 등록 · 수정 요청 본문. id 는 등록할 때만 쓰인다 */
export type ServiceInput = Omit<AdminService, 'logo' | 'switcher'> & {
  logo: string | null
  switcher: { position: 'left' | 'right' | null; offset: number | null } | null
}

export const createServicesApi = (http: Http) => ({
  /** 서비스 목록. 서버가 응답하지 않거나 모양이 어긋나면 예외 — 호출부가 내장 목록으로 돌아간다 */
  list: async ({ signal }: Opts = {}): Promise<Service[]> => {
    const list = parseServices(await http.get<unknown>('/services', { signal }))
    if (!list) throw new ApiError(500, 'UNKNOWN', '서비스 목록을 읽지 못했습니다.') // 모양이 틀린 응답 — 다시 받아도 같으니 재시도(502) 대상이 아니다
    return list
  },
  /** 최근 사용 · 관리 버튼 여부 */
  me: ({ signal }: Opts = {}) => http.get<HubMe>('/me', { signal }),
  markRecent: (serviceId: string) => http.post(`/me/recent/${seg(serviceId)}`),
  /** 서비스 관리 (서버가 admin 만 들인다) */
  admin: {
    list: ({ signal }: Opts = {}) => http.get<AdminService[]>('/admin/services', { signal }),
    create: (input: ServiceInput) => http.post<AdminService>('/admin/services', input),
    update: (serviceId: string, input: ServiceInput) => http.put<AdminService>(`/admin/services/${seg(serviceId)}`, input),
    remove: (serviceId: string) => http.delete(`/admin/services/${seg(serviceId)}`),
    reorder: (ids: string[]) => http.post('/admin/services/reorder', { ids }),
  },
})

export type ServicesApi = ReturnType<typeof createServicesApi>

// 관리 목록 열쇠가 ['services'] 로 시작해서 관리 화면에서 고치면 홈 · 업무시스템 목록도 함께 다시 받는다
export const serviceKeys = { list: ['services'] as const, admin: ['services', 'admin'] as const, me: ['hub', 'me'] as const }

export const createServiceQueries = (api: ServicesApi) => ({
  /** 서버의 서비스 목록 (GET /services). 실패하면 호출부가 내장 목록으로 돌아간다 */
  list: () =>
    queryOptions({
      queryKey: serviceKeys.list,
      queryFn: ({ signal }) => api.list({ signal }),
      staleTime: 5 * 60_000,
    }),

  /** 서비스 관리 목록 — 숨긴 것까지. admin 만 받는다 */
  admin: () =>
    queryOptions({
      queryKey: serviceKeys.admin,
      queryFn: ({ signal }) => api.admin.list({ signal }),
    }),

  /** 최근 사용 · 관리 버튼 여부 (GET /me) */
  me: () =>
    queryOptions({
      queryKey: serviceKeys.me,
      queryFn: ({ signal }) => api.me({ signal }),
      staleTime: 5 * 60_000,
    }),
})

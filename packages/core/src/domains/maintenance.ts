// 시스템 점검 API (포털 대시보드 명세 v0.5) — 화면은 이 함수를 직접 부르지 않고 maintenanceQueries 를 쓴다
// 열쇠(queryKey)는 maintenanceKeys 에 둔다. 글을 쓰거나 지우면 그 열쇠를 무효로 돌려 보던 패널이 다시 받는다.

import { queryOptions } from '@tanstack/react-query'
import { seg, type Http, type Opts } from '../shared/http.ts'
import type { Maintenance, MaintenanceInput } from '../shared/types.ts'

export const maintenanceKeys = { list: ['maintenance'] as const }

/** 시스템 점검 · 안내 — 점검 당일까지, 날짜 · 시작 시각 오름차순. 등록 · 삭제는 maintenance:write 또는 admin */
export const createMaintenanceApi = (http: Http) => ({
  list: ({ signal }: Opts = {}) => http.get<Maintenance[]>('/maintenance', { signal }),
  create: (input: MaintenanceInput) => http.post<Maintenance>('/maintenance', input),
  remove: (id: string) => http.delete(`/maintenance/${seg(id)}`),
})

export type MaintenanceApi = ReturnType<typeof createMaintenanceApi>

export const createMaintenanceQueries = (api: MaintenanceApi) => ({
  list: () => queryOptions({ queryKey: maintenanceKeys.list, queryFn: ({ signal }) => api.list({ signal }) }),
})

// 허브 서버의 기존 API 훅 — API 함수 · 열쇠(queryKey) · queryOptions 는 @dvi/core 에 있다.

import { createServiceQueries, createServicesApi, serviceKeys, type HubMe, type ServiceInput } from '@dvi/core'
import { hubApi, queryClient, useWrite } from '@/shared/api'

const servicesApi = createServicesApi(hubApi)
const queries = createServiceQueries(servicesApi)
const preferenceKey = serviceKeys.me

export const serviceQueries = { list: queries.list, admin: queries.admin }

export const preferenceQueries = { me: queries.me }

/** 최근 사용에 보여줄 수 — 서버가 정하는 수와 다르면 다음에 받을 때 서버 값으로 맞춰진다 */
const RECENT_MAX = 4

/**
 * 서비스 링크를 눌렀다 — 최근 사용 맨 앞으로. 카드 · 줄 · 아이콘이 훅 없이 부르도록 캐시를 바로 고친다.
 * 서버에 닿지 못한 사람(내 정보를 못 받음)은 기록하지 않는다. 실패해도 이동은 막지 않는다
 */
export function markUsed(id: string) {
  const me = queryClient.getQueryData<HubMe>(preferenceKey)
  if (!me) return
  queryClient.setQueryData<HubMe>(preferenceKey, { ...me, recent: [id, ...me.recent.filter((x) => x !== id)].slice(0, RECENT_MAX) })
  servicesApi.markRecent(id).catch(() => queryClient.invalidateQueries({ queryKey: preferenceKey }))
}

export const useCreateService =() => useWrite((input: ServiceInput) => servicesApi.admin.create(input), serviceKeys.list)
export const useUpdateService = () => useWrite(({ id, input }: { id: string; input: ServiceInput }) => servicesApi.admin.update(id, input), serviceKeys.list)
export const useDeleteService = () => useWrite((id: string) => servicesApi.admin.remove(id), serviceKeys.list)
export const useReorderServices = () => useWrite((ids: string[]) => servicesApi.admin.reorder(ids), serviceKeys.list)

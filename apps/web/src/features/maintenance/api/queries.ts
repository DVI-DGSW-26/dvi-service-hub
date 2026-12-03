// 시스템 점검 데이터 훅
// API 함수 · 열쇠(queryKey) · queryOptions 는 @dvi/core 에 있다. 여기서는 웹의 http(hubApi)를 넣고 쓰기 훅을 붙인다.

import { createMaintenanceApi, createMaintenanceQueries, maintenanceKeys } from '@dvi/core'
import type { MaintenanceInput } from '@/shared/types'
import { alreadyGone, hubApi, useWrite } from '@/shared/api'

const maintenanceApi = createMaintenanceApi(hubApi)

export const maintenanceQueries = createMaintenanceQueries(maintenanceApi)

export const useCreateMaintenance = () => useWrite((input: MaintenanceInput) => maintenanceApi.create(input), maintenanceKeys.list)
export const useDeleteMaintenance = () => useWrite((id: string) => maintenanceApi.remove(id).catch(alreadyGone), maintenanceKeys.list)

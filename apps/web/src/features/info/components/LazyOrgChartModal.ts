import { lazyPreload } from '@/shared/lib'

/** 조직도 창 — 바로가기 패널이 쓴다. 첫 화면 번들에서 빼고 App 이 한가할 때 미리 받는다 */
export const LazyOrgChartModal = lazyPreload(() => import('./OrgChartModal').then((m) => ({ default: m.OrgChartModal })))

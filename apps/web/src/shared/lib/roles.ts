import type { Me } from '@/shared/types'

export const hasNoDepartment = (me: Me | null) => me !== null && !me.realm.includes('employee')

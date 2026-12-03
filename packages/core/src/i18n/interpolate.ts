import type { Vars } from './types.ts'

const PLACEHOLDER = /\{(\w+)\}/g

/** '{name} 님' + { name: '지현' } → '지현 님'. 값이 없는 자리는 그대로 둔다 — 빠진 걸 화면에서 알아볼 수 있게 */
export function interpolate(template: string, vars?: Vars) {
  if (!vars) return template
  return template.replace(PLACEHOLDER, (whole, key: string) => (key in vars ? String(vars[key]) : whole))
}

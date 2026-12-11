/** 긴 변이 max 이하가 되게 줄인 크기 — 작으면 그대로 */
export function fitSize(width: number, height: number, max: number) {
  const k = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

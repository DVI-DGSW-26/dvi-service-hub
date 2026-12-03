import type { DecorKind } from '../hooks/useDecor'

/**
 * 기본 배경 — public/decor 의 {kind}-{id}.svg. 배경은 정사각형(어느 쪽으로 잘려도 빛이 가운데), 인사 카드는 빛 · 물결이 오른쪽(왼쪽은 글자).
 * 배경 그림은 직접 만든 그라데이션 · 곡선(겹친 물결 띠)이다
 */
const COMMON = ['dawn', 'ocean', 'forest', 'aurora', 'sunset', 'lavender', 'sand', 'mint', 'night', 'blossom'] as const
/** 배경만 — 색이 넓게 바뀌어 유리 면 뒤 흐림에 색이 비친다 */
const GLASS = ['prism', 'lagoon', 'iris', 'ember', 'graphite'] as const
export type PresetId = (typeof COMMON)[number] | (typeof GLASS)[number]

export const PRESETS: Record<DecorKind, readonly PresetId[]> = { wallpaper: [...COMMON, ...GLASS], hero: COMMON }

export const presetUrl = (kind: DecorKind, id: PresetId) => `/decor/${kind}-${id}.svg`

/** 저장해 둔 그림 — 지금 목록에 없는 기본 배경 주소(지운 id)면 null(기본 배경 없음)로. 고른 파일(data URL)은 그대로 */
export function knownImage(kind: DecorKind, url: string | null) {
  if (!url?.startsWith('/decor/')) return url
  return PRESETS[kind].some((id) => presetUrl(kind, id) === url) ? url : null
}

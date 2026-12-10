// 이 브라우저의 localStorage 에 저장하는 설정 — 키 이름 · 읽기 · 쓰기

/** 이 브라우저에 저장하는 키 전부 — 이름이 겹치면 서로 덮어쓰므로 여기서만 정한다. mode 는 index.html 인라인 스크립트도 읽는다 */
export const KEYS = {
  mode: 'theme',
  accent: 'portal-accent',
  /** 화면 디자인(클래식 · 디비전) — shared/lib/design.ts. index.html 인라인 스크립트도 읽는다 */
  design: 'portal-design',
  glass: 'portal-glass',
  /** 유리 면 뒤가 비치는 정도(설정 › 상세, 0~100) — features/theme/lib/theme.ts. 예전 'clear' · 'solid' 도 읽는다 */
  glassTint: 'portal-glass-tint',
  /** 디비전 카드가 배경을 비치는 정도(설정 › 상세, 0~100) */
  cardSee: 'portal-card-see',
  motion: 'portal-motion',
  lang: 'portal-lang',
  sidebar: 'portal-sidebar',
  systemsView: 'portal-systems-view',
  widgets: 'portal-widgets-v2',
  /** 좁은 화면 배치(쌓는 순서 · 위젯별 크기) — 넓은 화면 칸 배치와 따로 */
  widgetsStack: 'portal-widgets-stack',
  /** 12 × 6 칸(또는 그 전 줄 비율)으로 저장하던 홈 배치 — 읽어서 옮기기만 한다 */
  widgetsOld: 'portal-widgets',
  header: 'portal-header',
  /** 홈 꾸미기 그림(data URL) — decor/hooks/useDecor.ts */
  wallpaper: 'portal-wallpaper',
  wallpaperPos: 'portal-wallpaper-pos',
  /** 홈 배경 선명도(설정 › 상세, 0~100) — 기본(50)이면 적지 않는다 */
  wallVeil: 'portal-wallpaper-veil',
  /** 홈 밖 화면에도 배경을 깔지(설정 › 상세) — 'off' 일 때만 적는다 */
  wallpaperPages: 'portal-wallpaper-pages',
  heroImage: 'portal-hero-image',
  heroPos: 'portal-hero-pos',
  /** 앱에서 꾸미기 그림을 고르는 중인 칸(wallpaper · hero) — 고르는 동안 앱이 내려갔다 돌아오면 어느 칸인지 알려고(decor) */
  decorPicking: 'portal-decor-picking',
  apiLog: 'portal-api-log',
  /** 빠른 바로가기를 웹 · 앱 중 어디로 열지 '다시 묻지 않기'로 정한 답 — quick-links/lib/openApp.ts */
  openWith: 'portal-open-with',
  /** 인사 문구를 고르는 데 쓰는 마지막 방문 · 받아 둔 날씨 — hero/lib/greetingContext.ts */
  greetVisit: 'portal-greet-visit',
  greetWeather: 'portal-greet-weather',
} as const

export function readPref(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

/** 저장해 둔 JSON — 없거나 깨졌으면 null */
export function readPrefJson(key: string): unknown {
  try {
    return JSON.parse(readPref(key) ?? 'null')
  } catch {
    return null
  }
}

export function writePref(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* 저장 공간을 못 쓰면 그냥 넘어간다 */ }
}

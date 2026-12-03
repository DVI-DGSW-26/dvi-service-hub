// 웹 클래식의 색 토큰 — apps/web/src/app/styles/theme.css · home.css · overlay.css 의 값을 글자 그대로 옮겼다(theme.test.ts 가 맞는지 본다).
// 강조색은 기본(파랑 --accent-h 262) 고정. React Native 는 oklch 를 모르니 아래 css() 가 sRGB 로 바꾼다.
// React Native 없이 값만 다룬다 — node --test 가 직접 읽는다.

const ACCENT = { h: '262', c: '0.2' }

/** oklch(L C H [/ A]) 한 개 → rgba(). 범위 밖은 자른다(Chrome 도 자른다) */
function oklch(l: number, c: number, h: number, a = 1) {
  const rad = (h * Math.PI) / 180
  const A = c * Math.cos(rad)
  const B = c * Math.sin(rad)
  const L_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const M_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const S_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3
  const lin = [
    4.0767416621 * L_ - 3.3077115913 * M_ + 0.2309699292 * S_,
    -1.2684380046 * L_ + 2.6097574011 * M_ - 0.3413193965 * S_,
    -0.0041960863 * L_ - 0.7034186147 * M_ + 1.707614701 * S_,
  ]
  const [r, g, b] = lin.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.abs(x) ** (1 / 2.4) - 0.055
    return Math.round(Math.min(1, Math.max(0, v)) * 255)
  })
  return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`
}

/** CSS 값 안의 var(--accent-*) · calc(a * b) · oklch() 를 React Native 가 읽는 값으로 */
export function css(value: string) {
  return value
    .replaceAll('var(--accent-h)', ACCENT.h)
    .replaceAll('var(--accent-c)', ACCENT.c)
    .replace(/calc\(([\d.]+) \* ([\d.]+)\)/g, (_, a: string, b: string) => String(Number(a) * Number(b)))
    .replace(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/g, (_, l: string, c: string, h: string, a?: string) =>
      oklch(Number(l), Number(c), Number(h), a === undefined ? 1 : Number(a)),
    )
}

/** 웹 CSS 그대로의 값 — 이름은 CSS 변수 이름(앞의 --color- · -- 를 뗀 것) */
export const RAW = {
  light: {
    bg: 'oklch(0.968 0.004 var(--accent-h))',
    fg: 'oklch(0.23 0.01 var(--accent-h))',
    muted: 'oklch(0.5 0.012 var(--accent-h))',
    line: 'oklch(0.3 0.01 var(--accent-h) / 0.1)',
    subtle: 'oklch(0.3 0.01 var(--accent-h) / 0.04)',
    surface: 'oklch(1 0 0 / 0.75)',
    accent: 'oklch(0.49 var(--accent-c) var(--accent-h))',
    'accent-fill': 'oklch(0.53 var(--accent-c) var(--accent-h))',
    'accent-soft': 'oklch(0.58 var(--accent-c) var(--accent-h) / 0.12)',
    live: 'oklch(0.49 0.14 155)',
    'live-soft': 'oklch(0.6 0.14 155 / 0.14)',
    'live-fill': 'oklch(0.52 0.14 155)',
    'danger-fill': 'oklch(0.55 0.21 25)',
    'glass-bg': 'oklch(1 0 0 / 0.72)',
    'glass-bg-strong': 'oklch(1 0 0 / 0.86)',
    'glass-border': 'oklch(0.3 0.01 var(--accent-h) / 0.08)',
    'glass-highlight': 'oklch(1 0 0 / 0.9)',
    'glass-sheen': '0.55',
    'glass-rim': '0.9',
    'glass-shadow': '0 1px 2px oklch(0 0 0 / 0.04), 0 10px 30px -14px oklch(0 0 0 / 0.14)',
  },
  dark: {
    bg: 'oklch(0.16 0.008 var(--accent-h))',
    fg: 'oklch(0.97 0.003 var(--accent-h))',
    muted: 'oklch(0.76 0.01 var(--accent-h))',
    line: 'oklch(1 0 0 / 0.09)',
    subtle: 'oklch(1 0 0 / 0.05)',
    surface: 'oklch(0.24 0.008 var(--accent-h) / 0.8)',
    accent: 'oklch(0.76 calc(var(--accent-c) * 0.85) var(--accent-h))',
    'accent-fill': 'oklch(0.53 var(--accent-c) var(--accent-h))',
    'accent-soft': 'oklch(0.7 var(--accent-c) var(--accent-h) / 0.18)',
    live: 'oklch(0.78 0.14 155)',
    'live-soft': 'oklch(0.7 0.14 155 / 0.16)',
    // 다크에서 다시 정하지 않는 값은 라이트 그대로
    'live-fill': 'oklch(0.52 0.14 155)',
    'danger-fill': 'oklch(0.55 0.21 25)',
    'glass-bg': 'oklch(1 0 0 / 0.055)',
    'glass-bg-strong': 'oklch(0.23 0.008 var(--accent-h) / 0.92)',
    'glass-border': 'oklch(1 0 0 / 0.1)',
    'glass-highlight': 'oklch(1 0 0 / 0.16)',
    'glass-sheen': '0.09',
    'glass-rim': '0.32',
    'glass-shadow': '0 16px 44px -18px oklch(0 0 0 / 0.65)',
  },
}

/** 인사 카드(home.css 의 .hero · .hero-glass) · 모달 막(overlay.css) */
export const RAW_HOME = {
  light: {
    hero: 'linear-gradient(90deg, oklch(0.94 0.035 var(--accent-h)) 0%, oklch(0.975 0.014 var(--accent-h)) 45%, oklch(0.99 0.006 var(--accent-h)) 100%)',
    'hero-glass-bg': 'oklch(1 0 0 / 0.62)',
    'hero-glass-border': 'oklch(1 0 0 / 0.8)',
    'hero-glass-shadow': 'inset 0 1px 0 oklch(1 0 0 / 0.9), 0 4px 14px -8px oklch(0 0 0 / 0.15)',
  },
  dark: {
    hero: 'linear-gradient(90deg, oklch(0.27 0.05 var(--accent-h)) 0%, oklch(0.22 0.025 var(--accent-h)) 50%, oklch(0.2 0.012 var(--accent-h)) 100%)',
    'hero-glass-bg': 'oklch(1 0 0 / 0.08)',
    'hero-glass-border': 'oklch(1 0 0 / 0.12)',
    'hero-glass-shadow': 'inset 0 1px 0 oklch(1 0 0 / 0.14)',
  },
  backdrop: 'oklch(0.15 0.01 var(--accent-h) / 0.42)',
}

const rgba = (c: string) => (/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c) ?? []).slice(1).map((v, i) => (i === 3 ? Number(v ?? 1) : Number(v)))
/** 반투명 top 을 불투명 bottom 위에 겹친 색 */
export function over(top: string, bottom: string) {
  const [r, g, b, a] = rgba(top)
  const [R, G, B] = rgba(bottom)
  const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a))
  return `rgb(${mix(r, R)}, ${mix(g, G)}, ${mix(b, B)})`
}

const build = (mode: 'light' | 'dark') => {
  const c = Object.fromEntries(Object.entries({ ...RAW[mode], ...RAW_HOME[mode] }).map(([k, v]) => [k, css(v)])) as Record<
    keyof (typeof RAW)['light'] | keyof (typeof RAW_HOME)['light'],
    string
  >
  return {
    ...c,
    dark: mode === 'dark',
    backdrop: css(RAW_HOME.backdrop),
    /** 유리 패널(.glass) 그림자 — 위쪽 하이라이트 + 그림자 */
    glassShadow: `inset 0 1px 0 0 ${c['glass-highlight']}, ${c['glass-shadow']}`,
    /** .glass::before 비스듬한 광택 */
    sheen: `linear-gradient(140deg, rgba(255, 255, 255, ${c['glass-sheen']}) 0%, transparent 38%)`,
    rim: Number(c['glass-rim']),
    /**
     * 모달 시트 바탕 — 웹은 반투명 유리(glass-bg-strong) 뒤를 36px 흐린다. 앱은 흐림이 없어 뒤 글자가 비치므로,
     * 흐린 뒤 화면의 평균(바탕 위 어두운 막) 위에 유리를 얹은 색으로 불투명하게 칠한다
     */
    sheet: over(c['glass-bg-strong'], over(css(RAW_HOME.backdrop), c.bg)),
  }
}

export const THEMES = { light: build('light'), dark: build('dark') }
export type Theme = (typeof THEMES)['light']

/** Tailwind 의 text-fg/80 · ring-fg/20 처럼 색에 투명도를 곱한다 */
export function alpha(color: string, a: number) {
  const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(color)
  if (!m) return color
  return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4] ?? 1) * a})`
}

/**
 * Pretendard 의 line-height: normal — Chrome 은 ascent(0.952em) · descent(0.241em)를 따로 반올림해 더한다.
 * 웹의 text-sm · text-base 처럼 줄 높이를 정하지 않은 글자가 이 높이다
 */
export const normal = (size: number) => Math.round(size * 0.952) + Math.round(size * 0.241)

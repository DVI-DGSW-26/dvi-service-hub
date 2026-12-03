// theme.ts 의 값이 웹 CSS 와 글자 그대로 같은가 — 웹 색을 바꾸면 여기서 걸린다. pnpm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { RAW, RAW_HOME, THEMES, css, normal, over } from './theme.ts'

const styles = new URL('../../web/src/app/styles/', import.meta.url)
const read = (f: string) => readFileSync(new URL(f, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
/** selector 바로 뒤 { … } 안의 선언 — 이름 → 값(줄바꿈 · 겹친 공백은 하나로) */
function block(text: string, selector: string) {
  const at = text.indexOf(`${selector} {`)
  assert.ok(at >= 0, `${selector} 가 없다`)
  const body = text.slice(at + selector.length + 2, text.indexOf('}', at))
  const decls = new Map<string, string>()
  for (const m of body.matchAll(/([\w-]+):\s*([^;]+);/g)) decls.set(m[1], m[2].replace(/\s+/g, ' ').trim())
  return decls
}

test('색 토큰이 theme.css 와 같다', () => {
  const theme = read('theme.css')
  const base = new Map([...block(theme, '@theme'), ...block(theme, ':root')])
  const dark = block(theme, ":root[data-theme='dark']")
  const light = (k: string) => base.get(`--color-${k}`) ?? base.get(`--${k}`)
  for (const [k, v] of Object.entries(RAW.light)) assert.equal(v, light(k), k)
  for (const [k, v] of Object.entries(RAW.dark)) assert.equal(v, dark.get(`--color-${k}`) ?? dark.get(`--${k}`) ?? light(k), `dark ${k}`)
})

test('인사 카드 · 모달 막이 home.css · overlay.css 와 같다', () => {
  const home = read('home.css')
  const glass = block(home, '.hero-glass')
  const darkGlass = block(home, ":root[data-theme='dark'] .hero-glass")
  assert.equal(RAW_HOME.light.hero, block(home, '.hero').get('background'))
  assert.equal(RAW_HOME.dark.hero, block(home, ":root[data-theme='dark'] .hero").get('background'))
  assert.deepEqual(
    [RAW_HOME.light['hero-glass-bg'], `1px solid ${RAW_HOME.light['hero-glass-border']}`, RAW_HOME.light['hero-glass-shadow']],
    [glass.get('background'), glass.get('border'), glass.get('box-shadow')],
  )
  assert.deepEqual(
    [RAW_HOME.dark['hero-glass-bg'], RAW_HOME.dark['hero-glass-border'], RAW_HOME.dark['hero-glass-shadow']],
    [darkGlass.get('background'), darkGlass.get('border-color'), darkGlass.get('box-shadow')],
  )
  assert.equal(RAW_HOME.backdrop, block(read('overlay.css'), '.modal::backdrop').get('background'))
})

test('oklch → sRGB', () => {
  assert.equal(css('oklch(1 0 0)'), 'rgb(255, 255, 255)')
  assert.equal(css('oklch(0 0 0 / 0.5)'), 'rgba(0, 0, 0, 0.5)')
  // 기본 강조색(글자용) — Chrome 이 그리는 값과 같다
  assert.equal(THEMES.light.accent, css('oklch(0.49 0.2 262)'))
  assert.equal(css('oklch(0.49 calc(0.2 * 0.85) 262)'), css('oklch(0.49 0.17 262)'))
  assert.equal(over('rgba(255, 255, 255, 0.5)', 'rgb(0, 0, 0)'), 'rgb(128, 128, 128)')
})

test('line-height: normal 은 웹에서 잰 높이와 같다', () => {
  assert.deepEqual([12, 13, 14, 15, 16, 17, 18, 25].map(normal), [14, 15, 16, 18, 19, 20, 21, 30])
})

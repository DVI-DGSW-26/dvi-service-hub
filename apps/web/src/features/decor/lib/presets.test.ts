// lib/presets.ts 의 저장해 둔 배경 확인 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { knownImage, PRESETS, presetUrl, type DecorKind } from './presets.ts'

// middleware 는 불러오려면 .js → .ts 경로 고리가 필요하다(lib/appLink.test.ts) — 여기서는 matcher 글자만 읽는다
const source = readFileSync(new URL('../../../../middleware.ts', import.meta.url), 'utf8')
const matcher = (/matcher: \['(.+)'\]/.exec(source)?.[1] ?? '').replaceAll('\\\\', '\\')

test('지금 목록에 있는 기본 배경 · 고른 파일 · 없음은 그대로', () => {
  assert.equal(knownImage('wallpaper', '/decor/wallpaper-ocean.svg'), '/decor/wallpaper-ocean.svg')
  assert.equal(knownImage('wallpaper', '/decor/wallpaper-prism.svg'), '/decor/wallpaper-prism.svg')
  assert.equal(knownImage('hero', 'data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA')
  assert.equal(knownImage('hero', null), null)
})

test('지운 기본 배경 · 배경 전용 id 를 인사 카드에 쓴 주소는 기본으로', () => {
  assert.equal(knownImage('wallpaper', '/decor/wallpaper-gone.svg'), null)
  assert.equal(knownImage('hero', '/decor/hero-prism.svg'), null)
})

test('기본 배경은 모두 public/decor 에 있고, 세션이 끝나도 로그인 검사(middleware) 없이 열린다', () => {
  assert.ok(matcher)
  const checked = new RegExp(`^${matcher}$`)
  for (const kind of Object.keys(PRESETS) as DecorKind[]) {
    for (const id of PRESETS[kind]) {
      const url = presetUrl(kind, id)
      assert.ok(existsSync(new URL(`../../../../public${url}`, import.meta.url)), url)
      assert.equal(checked.test(url), false, url)
    }
  }
})

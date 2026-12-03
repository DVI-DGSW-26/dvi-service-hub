// lib/presets.ts 의 저장해 둔 배경 확인 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { knownImage } from './presets.ts'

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

// lib/veil.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { veilFloor } from './veil.ts'

const px = (...c: [number, number, number][]) => c.flatMap((v) => [...v, 255])

test('veilFloor — 바탕에 놓인 흐린 글자가 5.5:1 을 넘는 가장 옅은 덮개', () => {
  const dark = { bg: [21, 23, 28], text: [196, 199, 206] }
  const light = { bg: [244, 245, 247], text: [80, 84, 92] }
  // 글자색은 홈 밖 흐린 글자(styles/home.css 의 --color-muted-wall) 쯤. 다크 · 어두운 그림, 라이트 · 밝은 그림은 덮개가 없어도 된다(배경 선명도대로)
  assert.equal(veilFloor(px([30, 30, 40], [50, 40, 60]), dark.bg, dark.text), 0)
  assert.equal(veilFloor(px([250, 248, 245]), light.bg, light.text), 0)
  // 다크 · 밝은 그림은 진하게 — 가장 밝은 칸이 정한다
  const sand = veilFloor(px([235, 225, 210]), dark.bg, dark.text)
  const white = veilFloor(px([235, 225, 210], [255, 255, 255]), dark.bg, dark.text)
  assert.ok(sand > 0.6 && sand < white && white < 1, `${sand} ${white}`)
  // 라이트 · 어두운 그림도
  assert.ok(veilFloor(px([20, 20, 40]), light.bg, light.text) > 0.2)
  // 글자가 바탕과도 대비가 모자라면 끝까지 덮는다(1)
  assert.equal(veilFloor(px([60, 60, 70]), dark.bg, [40, 42, 48]), 1)
})

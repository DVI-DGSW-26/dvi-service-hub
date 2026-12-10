// lib/glass.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setGlassAttr } from './glass.ts'

test('setGlassAttr — data-glass 를 바로 바꾸고, data-glass-switch 는 두 프레임 뒤에 걷는다', () => {
  const root = { dataset: {} as Record<string, string | undefined> }
  const frames: (() => void)[] = []
  const raf = (cb: () => void) => frames.push(cb)

  setGlassAttr(root, false, raf)
  assert.equal(root.dataset.glass, 'off')
  assert.equal(root.dataset.glassSwitch, '')
  frames.shift()!()
  assert.equal(root.dataset.glassSwitch, '', '한 프레임 뒤에는 아직 — 그 프레임의 스타일 계산이 전환 없이 끝나야 한다')
  frames.shift()!()
  assert.equal('glassSwitch' in root.dataset, false)

  // 연달아 눌러도 마지막 값이 남는다
  setGlassAttr(root, true, raf)
  setGlassAttr(root, false, raf)
  assert.equal(root.dataset.glass, 'off')
})

// lib/glass.ts — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setGlassAttr } from './glass.ts'

test('setGlassAttr — 스타일을 계산시킬 때(getBoundingClientRect)는 새 값에 data-glass-switch 가 달려 있고, 돌아오면 걷혀 있다', () => {
  const seen: string[] = []
  const root = {
    dataset: {} as Record<string, string | undefined>,
    getBoundingClientRect() {
      seen.push(`${root.dataset.glass} ${'glassSwitch' in root.dataset}`)
    },
  }
  setGlassAttr(root, false)
  setGlassAttr(root, true)
  assert.deepEqual(seen, ['off true', 'on true'])
  assert.equal(root.dataset.glass, 'on')
  assert.equal('glassSwitch' in root.dataset, false)
})

// lib/historyKey.ts — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { historyKey } from './historyKey.ts'

const press = (code: string, mods: { ctrl?: boolean; meta?: boolean; shift?: boolean } = {}) =>
  historyKey({ code, ctrlKey: !!mods.ctrl, metaKey: !!mods.meta, shiftKey: !!mods.shift })

test('historyKey — 한글 입력 상태(key ㅋ · ㅛ)여도 자판 위치로 되돌리기 · 다시 하기', () => {
  // key 는 보지 않는다 — 한글 상태의 Ctrl + Z 는 { key: 'ㅋ', code: 'KeyZ' }
  const hangul = { key: 'ㅋ', code: 'KeyZ', ctrlKey: true, metaKey: false, shiftKey: false }
  assert.equal(historyKey(hangul), 'undo')
  const hangulY = { ...hangul, key: 'ㅛ', code: 'KeyY' }
  assert.equal(historyKey(hangulY), 'redo')
  assert.equal(press('KeyZ', { ctrl: true }), 'undo')
  assert.equal(press('KeyZ', { meta: true }), 'undo')
  assert.equal(press('KeyZ', { ctrl: true, shift: true }), 'redo')
  assert.equal(press('KeyY', { ctrl: true }), 'redo')
  // Ctrl · ⌘ 없이, 다른 키는 아니다
  assert.equal(press('KeyZ'), null)
  assert.equal(press('KeyX', { ctrl: true }), null)
})

// 홈 편집 되돌리기 · 다시 하기 단축키 — React 없이 값만 본다(node --test 가 직접 읽는다)

/**
 * Ctrl(⌘) + Z 는 되돌리기, Ctrl + Shift + Z · Ctrl + Y 는 다시 하기, 아니면 null.
 * 글자(key)가 아니라 자판 위치(code)로 본다 — 한글 입력 상태에서는 key 가 'ㅋ' · 'ㅛ' 로 온다
 */
export function historyKey(e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; code: string }): 'undo' | 'redo' | null {
  if (!e.ctrlKey && !e.metaKey) return null
  if (e.code === 'KeyZ') return e.shiftKey ? 'redo' : 'undo'
  return e.code === 'KeyY' ? 'redo' : null
}

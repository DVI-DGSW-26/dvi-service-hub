// 시각 칸에 숫자를 적는 동안 ':' 를 넣는다 — 2222 → 22:22. React 없이 값만 다룬다(node --test 가 직접 읽는다)

/**
 * 숫자만(또는 넣어 둔 ':' 하나와) 적었으면 끝 두 자리를 분으로 떼어 'H:mm' · 'HH:mm' 으로. 숫자는 넷까지만 받는다.
 * 사람이 직접 적은 ':'(9: · 9:3)와 '오후 3' 같은 글은 그대로 둔다 — 분이 두 자리를 넘을 때만 다시 나눈다
 */
export function typedTime(text: string): string {
  const m = /^(\d*):?(\d*)$/.exec(text)
  if (!m || (text.includes(':') && m[2].length <= 2)) return text
  const d = (m[1] + m[2]).slice(0, 4)
  return d.length < 3 ? d : `${d.slice(0, -2)}:${d.slice(-2)}`
}

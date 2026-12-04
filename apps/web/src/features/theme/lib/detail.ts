/**
 * 상세 설정은 바뀐 모습이 보이게 늘 홈 위에서 연다. 홈이 아닌 곳(설정 화면, 다른 화면의 테마 메뉴)은 이 신호를 보내고,
 * 상단 바의 테마 메뉴가 받아 홈으로 옮겨 상세 보기로 연다(ThemeMenu). 받아 처리했으면 true — 테마 메뉴를 상단 바에서 숨긴 넓은 화면은 false
 */
const EVENT = 'portal:theme-detail'

export function openDetailOverHome() {
  const e = new Event(EVENT, { cancelable: true })
  dispatchEvent(e)
  return e.defaultPrevented
}

export function onDetailRequest(fn: () => void) {
  const on = (e: Event) => {
    e.preventDefault()
    fn()
  }
  addEventListener(EVENT, on)
  return () => removeEventListener(EVENT, on)
}

/** 지금 홈인지 — 홈 주소는 useHashRoute 가 늘 '/' 로 고쳐 써서 해시가 비어 있다 */
export const atHome = () => !location.hash.replace(/^#\/?/, '')

import type { QuickLink } from '@/shared/types'
import { KEYS, readPrefJson, writePref } from '@/shared/lib'

/** 앱이 열렸다고 보기까지 기다리는 시간. 앱 전환 · '앱 열기' 확인 창은 보통 이 안에 뜬다 */
const WAIT_MS = 1200
/** 여는 중 표시를 거두기까지 가장 오래 기다리는 시간 — 앱 · 새 탭으로 넘어가면 그 전에 거둔다 */
const SHOW_MS = 3000

/** 화면이 가려지면(앱으로 넘어감 · 새 탭 · 열기 확인 창) true, ms 안에 그대로면 false */
function untilLeft(ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (left: boolean) => {
      window.clearTimeout(timer)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      resolve(left)
    }
    const onLeave = () => done(true)
    const onVisibility = () => document.hidden && onLeave()
    const timer = window.setTimeout(() => done(false), ms)
    window.addEventListener('blur', onLeave)
    document.addEventListener('visibilitychange', onVisibility)
  })
}

const ua = navigator.userAgent
const isAndroid = /Android/i.test(ua)
const isIOS = /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)

/** 이 기기에서 쓸 앱 주소. iPhone 은 앱 주소를 몰라 없다 — 모르는 스킴을 부르면 Safari 가 오류 창을 띄운다 */
export const appUrlOf = (q: QuickLink) => (isIOS ? undefined : isAndroid ? q.app?.android : q.app?.pc)

/**
 * 앱이 깔려 있으면 앱으로, 없으면 웹으로 연다.
 * Android intent:// 는 앱이 없을 때 브라우저가 알아서 웹 주소(S.browser_fallback_url)로 가니 보내기만 한다.
 * PC 스킴은 브라우저가 앱이 열렸는지 알려 주지 않는다. 앱 주소로 보낸 뒤 화면이 가려지면(앱으로 넘어감 · 열기 확인 창)
 * 앱이 받은 것으로 보고, 잠시 지나도 그대로면 웹 주소를 새 탭에 연다.
 * 누른 지 몇 초 안이라 새 탭이 팝업 차단에 걸리지 않는다.
 * 앱 · 웹으로 넘어갔거나 더 기다려도 소용없으면 끝난다 — 그동안 화면이 여는 중을 보인다.
 */
export async function openApp(appUrl: string, webUrl: string) {
  const left = untilLeft(appUrl.startsWith('intent:') ? SHOW_MS : WAIT_MS)
  window.location.href = appUrl
  if (appUrl.startsWith('intent:') || (await left)) return
  window.open(webUrl, '_blank', 'noreferrer')
  await untilLeft(SHOW_MS - WAIT_MS)
}

export type OpenWith = 'web' | 'app'

/** 웹은 새 탭, 앱은 openApp — 이 기기에 앱 주소가 없으면 웹. 넘어갔거나 기다림이 끝나면 끝난다 */
export async function openLink(q: QuickLink, how: OpenWith) {
  const appUrl = appUrlOf(q)
  if (how === 'app' && appUrl) return openApp(appUrl, q.url)
  const left = untilLeft(SHOW_MS)
  window.open(q.url, '_blank', 'noreferrer')
  await left
}

/** '다시 묻지 않기'로 정한 답 — { 바로가기 id: 'web' | 'app' } */
function saved(): Record<string, unknown> {
  const v = readPrefJson(KEYS.openWith)
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
}

export function savedChoice(id: string): OpenWith | undefined {
  const v = saved()[id]
  return v === 'web' || v === 'app' ? v : undefined
}

/** how 가 없으면 그 답을 지워 다시 묻는다(설정의 '물어보기') — JSON 은 undefined 값을 빼고 쓴다 */
export const saveChoice = (id: string, how?: OpenWith) => writePref(KEYS.openWith, JSON.stringify({ ...saved(), [id]: how }))

// 허브 로그인 유지 — 세션 갱신(/api/auth/refresh)과 통합 로그인으로 보내기.
//
// hub_session 은 10분이면 끝나고 /api/auth/refresh 가 refresh token 으로 늘린다 (api/auth/refresh.ts).
// refresh token 은 한 번만 쓸 수 있어 두 요청이 같이 갱신하면 하나가 실패한다. 그래서
//   - 이 탭 안에서는 진행 중인 갱신 하나를 모두 같이 기다리고
//   - 탭끼리는 Web Locks 로 차례를 세운다. 기다리는 동안 앞 탭이 이미 늘렸으면(저장해 둔 만료 시각이 바뀜) 다시 하지 않는다
//
// 갱신이 거절되면 버튼 없이 바로 통합 로그인으로 보낸다. SSO 가 살아 있으면 화면 없이 돌아온다.
// 다녀온 지 1분 안에 또 보내게 되면 반복으로 보고 멈춘 뒤 안내한다.

import { apiLog, newId } from './logger'

/** 세션 만료 시각(초) — 탭끼리 나눠 보려고 localStorage 에 둔다 */
const EXP_KEY = 'hub:session-exp'
/** 마지막으로 로그인에 보낸 시각 (sessionStorage) */
const LOGIN_KEY = 'hub:login-redirect'
/** 로그인에 보낸 뒤 이 안에 또 보내게 되면 반복으로 보고 멈춘다 */
const LOGIN_LOOP_MS = 60_000
/** 끝나기 이만큼(초) 전부터 미리 늘린다 */
const RENEW_BEFORE_S = 120

/**
 *   renewed  늘렸다(다른 탭이 늘린 것 포함) — 같은 요청을 다시 보내면 된다
 *   expired  거절됐다 — 통합 로그인으로 보내야 한다
 *   failed   통합 로그인 서버에 닿지 못했다 · 함수가 없다(로컬 vite) — 세션은 그대로 두고 오류만 보인다
 */
export type Renewal = 'renewed' | 'expired' | 'failed'

function readExp(): number {
  try {
    return Number(localStorage.getItem(EXP_KEY)) || 0
  } catch {
    return 0
  }
}

/** 받은 세션 만료 시각을 적어 둔다 (/api/auth/me · /api/auth/refresh 응답) */
export function noteSessionExp(exp: number | undefined) {
  if (!exp) return
  try {
    localStorage.setItem(EXP_KEY, String(exp))
  } catch {
    // 저장소를 못 쓰면 미리 늘리지 못할 뿐 — 401 에서 늘린다
  }
  refreshShell()
}

/**
 * 세션이 살아 있는 지금, 서비스 워커(public/sw.js)가 새 배포의 화면을 받아 두게 한다.
 * 서비스 워커는 화면을 열 때 서버에 index.html 을 묻는데, 세션(10분)이 끝난 채 열면 302 만 받는다. 허브는(특히 앱은) 대개 그렇게 열려
 * 알려 주지 않으면 받아 둔 화면이 몇 배포씩 뒤처진다. 서비스 워커가 없으면(개발 서버 · 지원하지 않는 브라우저) 아무 일도 없다
 */
function refreshShell() {
  try {
    ;(navigator as Partial<Navigator>).serviceWorker?.controller?.postMessage('revalidate')
  } catch {
    // 못 알려도 화면은 그대로 돈다 — 다음에 세션이 살아 있는 채 열릴 때 받아 둔다
  }
}

async function callRefresh(): Promise<Renewal> {
  const id = newId()
  let res: Response
  try {
    res = await fetch('/api/auth/refresh', { method: 'POST', headers: { Accept: 'application/json', 'X-Request-Id': id } })
  } catch {
    apiLog.hint(`세션 갱신 실패 from=network #${id} — /api/auth/refresh 에 닿지 못했습니다`)
    return 'failed'
  }
  // #id 로 Vercel Logs 를 찾으면 이유(refresh.rejected · refresh.missing 줄의 rid)가 나온다. Vercel 이 직접 낸 오류면 x-vercel-error 가 붙는다
  const vercelError = res.headers.get('x-vercel-error')
  const where = `from=${vercelError ? `vercel(${vercelError})` : 'hub-web'} #${id} vercel=${res.headers.get('x-vercel-id') ?? '-'}`
  if (res.status === 401) {
    signedOut = ((await res.json().catch(() => null)) as { reason?: string } | null)?.reason === 'signed_out'
    apiLog.hint(`세션 갱신 거절(401) ${where} — ${signedOut ? '다른 탭에서 로그아웃했습니다. 로그인 안내로 갑니다' : '통합 로그인으로 보냅니다'}`)
    return 'expired'
  }
  // 로컬 vite 에는 함수가 없어 index.html 이 온다
  if (!res.ok || !String(res.headers.get('content-type')).includes('application/json')) {
    apiLog.hint(`세션 갱신 실패(${res.status}) ${where} — 세션은 그대로 두고 요청만 실패로 둡니다`)
    return 'failed'
  }
  const body = (await res.json().catch(() => null)) as { exp?: number } | null
  noteSessionExp(body?.exp)
  return 'renewed'
}

let inflight: Promise<Renewal> | null = null

/** 세션을 한 번 늘린다. 이 탭에서 이미 늘리는 중이면 그 결과를 같이 기다린다 */
export function renewSession(): Promise<Renewal> {
  if (inflight) return inflight
  const seen = readExp()
  const run = (): Promise<Renewal> => (readExp() !== seen ? Promise.resolve('renewed') : callRefresh())
  // Web Locks 가 없는 브라우저는 탭끼리 줄을 세우지 못한다 — 겹치면 한쪽이 로그인을 한 번 다녀온다
  const locks = (navigator as Partial<Navigator>).locks
  inflight = (locks ? locks.request('hub:session-renew', run) : run()).finally(() => {
    inflight = null
  })
  return inflight
}

/** 화면을 여는 동안 세션이 끝나기 전에 늘린다. 숨긴 탭은 쉬고, 다시 보일 때 확인한다 */
export function keepSessionAlive() {
  const check = () => {
    if (document.visibilityState !== 'visible') return
    const exp = readExp()
    if (!exp || exp - Date.now() / 1000 > RENEW_BEFORE_S) return
    void renewSession().then((r) => {
      if (r === 'expired') toLogin()
    })
  }
  setInterval(check, 30_000)
  document.addEventListener('visibilitychange', check)
}

let leaving = false
/** 마지막 갱신이 '이 브라우저에서 로그아웃했다'(401 reason signed_out)로 거절됐다 */
let signedOut = false

/**
 * 허브 로그인으로 보낸다. 돌아오면 지금 보던 화면(주소 · 쿼리 · 해시)으로.
 * 다른 탭에서 로그아웃했으면 통합 로그인 대신 로그아웃한 탭과 같은 '로그인이 필요해요' 안내로 간다. / 가 아니라 로그아웃 이동으로 보낸다 —
 * 서비스 워커(public/sw.js)에 메인 화면이 남아 있으면(로그아웃 두 이동 사이에 다른 탭이 / 를 열어 다시 받아 둔 것) / 는 그 화면을 다시 내줘
 * 401 → / 를 끝없이 되풀이했다. 로그아웃 이동은 서비스 워커가 남은 화면을 지우고, 서버는 refresh token 이 없어 Keycloak 을 부르지 않고(sso none) 안내로 보낸다
 */
export function toLogin() {
  // 패널마다 401 이 오므로 한 번만
  if (leaving) return
  leaving = true
  if (signedOut) {
    window.location.replace('/api/auth/logout')
    return
  }
  try {
    if (Date.now() - Number(sessionStorage.getItem(LOGIN_KEY) ?? 0) < LOGIN_LOOP_MS) {
      showLoginStuck()
      return
    }
    sessionStorage.setItem(LOGIN_KEY, String(Date.now()))
  } catch {
    // 저장소를 못 쓰면(시크릿 모드 등) 반복을 막지 못하지만 보낸다
  }
  window.location.href = loginUrl()
}

const loginUrl = () => '/api/auth/login?next=' + encodeURIComponent(location.pathname + location.search + location.hash)

/**
 * 로그인을 다녀왔는데 또 세션이 거절됐다 — 끝없이 오가지 않게 멈추고 알린다. 버튼은 사람이 눌러 다시 시도한다.
 * 저절로 사라지지 않고 X 로 닫을 때까지 떠 있다. 화면(React) 밖에서 부르므로 DOM 으로 그리고, 모양은 허브의 유리 · 테마 색을 쓴다.
 * 좁은 화면에서는 탭 바 위(WidgetGallery 의 막대와 같은 높이), 넓은 화면에서는 오른쪽 아래
 */
function showLoginStuck() {
  if (document.getElementById('login-stuck')) return
  const en = document.documentElement.lang.startsWith('en')
  const box = document.createElement('div')
  box.id = 'login-stuck'
  box.setAttribute('role', 'alert')
  box.className =
    'glass-strong animate-materialize fixed inset-x-3 bottom-[calc(5.25rem+var(--safe-bottom))] z-50 flex items-center gap-3 rounded-2xl py-2.5 pr-1.5 pl-3 text-fg ' +
    'lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[22rem]'
  box.innerHTML =
    '<span class="grid size-8 flex-none place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg></span>' +
    '<div class="min-w-0 flex-1 leading-snug"><p class="text-sm font-semibold"></p><p class="text-[13px] text-muted"></p></div>' +
    '<a class="flex h-8 flex-none items-center rounded-lg bg-accent-fill px-3 text-[13px] font-semibold text-white transition-[scale] active:scale-95"></a>' +
    '<button type="button" class="grid size-8 flex-none cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-fg">' +
    '<svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'
  const [title, detail] = box.querySelectorAll('p')
  title.textContent = en ? "You've been signed out" : '로그인이 끊겼어요'
  detail.textContent = en ? 'Please sign in again.' : '다시 로그인해 주세요.'
  const [link] = box.querySelectorAll('a')
  link.href = loginUrl()
  link.textContent = en ? 'Sign in' : '로그인'
  const [close] = box.querySelectorAll('button')
  close.setAttribute('aria-label', en ? 'Close' : '닫기')
  close.addEventListener('click', () => box.remove())
  document.body.append(box)
}

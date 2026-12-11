/**
 * 앱 껍데기 캐시 — 홈 화면 아이콘으로 열 때 서버(미들웨어의 로그인 검사)를 기다리지 않고 바로 뜬다.
 *
 * 받아 두는 것은 index.html 과 /assets/*(이름에 해시가 붙어 바뀌지 않는다), 허브 로고(LOGO)뿐이다. API 응답은 손대지 않는다.
 * 로그인이 풀렸으면 껍데기는 뜨지만 첫 API 가 401 이라 화면(src/shared/api)이 세션을 늘리거나 로그인으로 보낸다.
 * 새로 배포하면 그다음 실행부터 새 화면이 뜬다(이번 실행은 받아 둔 것으로 뜨고 뒤에서 새것을 받는다).
 *
 * ── 지키는 것: 받아 둔 index.html 은 그것이 부르는 파일이 모두 받아져 있을 때만 내준다 ──────────
 * 배포하면 서버에서 지난 /assets 파일이 사라진다(404). index.html 이 바로 부르는 파일(진입 script · modulepreload ·
 * stylesheet) 중 하나라도 404 면 아무것도 그리지 못한다(흰 화면). 세션(10분)이 끝난 채 열면 서버가 index.html 대신
 * 302 를 줘서 받아 둔 것을 바꾸지도 못하니, 강력 새로고침 전에는 매번 같은 흰 화면이었다. 그래서
 *   - 새 index.html 은 그것이 부르는 파일을 먼저 다 받은 뒤에야 받아 둔 것과 바꾼다 (store) — 새 배포 뒤 오프라인으로 열어도 뜬다
 *   - 내주기 전에 그 파일이 모두 있는지 본다. 하나라도 없으면 서버로 보낸다 (page)
 *   - 서버에도 닿지 못하면 브라우저 기본 오류 화면 대신 허브의 안내를 보인다 (failed)
 *   - 파일은 index.html 판마다 따로 모아, 지난 판을 비울 때 지금 판의 것을 건드리지 않는다 (ASSETS + 판 이름)
 * 지연 로딩 파일(index.html 이 바로 부르지 않는 것)은 열 때 받아 그 판 자리에 넣는다. 서버에 없으면 src/app/main.tsx 의
 * vite:preloadError 가 캐시를 비우고 새로 고친다. 첫 화면 파일 실패는 index.html 의 인라인 스크립트가 맡는다.
 *
 * 테스트: src/app/sw.test.ts (가짜 캐시 · 가짜 서버 위에서 이 파일을 그대로 돌린다)
 */
const SHELL = 'shell-v2'
const ASSETS = 'assets-v2:'
/** 받아 둔 index.html 이 아직 없을 때(설치 뒤 처음 열 때) 화면이 불러간 파일 자리 — store 가 판 자리로 옮긴다 */
const PENDING = ASSETS + 'pending'
/** 2026-12 까지 쓰던 이름 — index.html 과 파일이 따로 놀아 흰 화면이 났다. 새 판이 켜질 때 지운다 */
const LEGACY = ['shell', 'assets']
/** 허브 로고 — 머리말 · 로고 화면(#boot) · 안내가 부른다. 이름에 해시가 없어 /assets 와 따로 받아 둔다 */
const LOGO = '/favicon.svg'
/**
 * 로그아웃 표시 — SHELL 안의 빈 응답. 있으면 / 는 받아 둔 화면 대신 서버(middleware 의 안내)로 간다.
 * 로그아웃 뒤에도 받아 둔 화면이 남는 틈(지운 뒤 늦게 받아 둔 것)이 있으면 안내 전에 메인 화면이 0.1~0.8초 보였다.
 * 로그인한 화면이 세션을 받고 알리는 revalidate 가 서버에서 허브 화면을 받으면 지운다. 서비스 워커가 다시 켜져도 남도록 캐시에 둔다
 */
const SIGNED_OUT = '/signed-out'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(activate()))

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  // /api/auth(로그인 · 로그아웃) 같은 이동은 그대로 서버로. 로그아웃의 두 이동(logout → refresh?logout=1)만 받아 둔 화면을 버린다
  if (req.mode === 'navigate' && url.pathname === '/') e.respondWith(page(e))
  else if (req.mode === 'navigate' && (url.pathname === '/api/auth/logout' || (url.pathname === '/api/auth/refresh' && url.searchParams.get('logout') === '1'))) e.respondWith(signOut(req))
  else if (url.pathname.startsWith('/assets/')) e.respondWith(asset(req))
  else if (url.pathname === LOGO) e.respondWith(logo(req))
})

// 화면이 세션을 받거나 늘린 뒤 보낸다(src/shared/api/session.ts) — 그때는 서버가 302 대신 index.html 을 준다.
// 페이지 이동이 아니라 fetch 라 세션이 없으면 middleware 가 401 을 주고, store 가 받아 두지 않는다
self.addEventListener('message', (e) => {
  if (e.data !== 'revalidate') return
  const job = async () => {
    const res = await fetch('/', { headers: { Accept: 'text/html' } })
    // 받아 두기가 실패해도 세션이 있으면 표시는 지운다 — 남으면 다음 revalidate 까지 / 가 서버로 가 오프라인에서 허브가 안 뜬다
    if (res.ok) await (await caches.open(SHELL)).delete(SIGNED_OUT)
    await store(res)
  }
  e.waitUntil(serial(job).catch(() => undefined))
})

// 열린 화면은 다시 열지 않는다 — 쓰던 글이 사라진다. 옛 판으로 떠 있는 화면은 지연 로딩이 서버에 없으면 main.tsx 가 새로 고친다
async function activate() {
  await self.clients.claim()
  await Promise.all(LEGACY.map((name) => caches.delete(name)))
}

/** 받아 두기 · 비우기는 한 번에 하나씩 — 비우는 중에 받아 두면 방금 받은 것을 지운다 */
let queue = Promise.resolve()
function serial(job) {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

/** index.html 이 바로 부르는 /assets 파일 (진입 script · modulepreload · stylesheet) */
function filesOf(html) {
  return [...new Set(Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]))]
}

/** 판 이름 — 파일 이름에 해시가 있어 배포마다 달라진다 */
function versionOf(files) {
  let h = 5381
  for (const ch of files.join('|')) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0
  return h.toString(36)
}

/** 받아 둔 index.html 과 그 판. 허브 화면이 아니면(부르는 파일이 없다) 없는 것으로 본다 */
async function saved() {
  const res = await caches.match('/', { cacheName: SHELL })
  if (!res) return null
  const files = filesOf(await res.clone().text())
  return files.length ? { res, files, version: versionOf(files) } : null
}

/** 그 판의 파일이 모두 받아져 있다 */
async function complete(shell) {
  const cache = await caches.open(ASSETS + shell.version)
  const hits = await Promise.all(shell.files.map((f) => cache.match(f)))
  return hits.every(Boolean)
}

async function page(e) {
  const shell = (await caches.match(SIGNED_OUT, { cacheName: SHELL })) ? null : await saved()
  if (shell && (await complete(shell))) {
    // 지난 판을 먼저 비우고 새 배포를 본다 — 순서가 바뀌면 방금 받아 둔 다음 판을 비운다.
    // 세션이 끝났으면 302(opaqueredirect)가 와서 store 가 받아 두지 않는다
    e.waitUntil(serial(() => sweep(shell.version).then(() => fetch(e.request)).then(store)).catch(() => undefined))
    return shell.res
  }
  // 받아 둔 것이 없거나 파일이 빠졌다 — 서버로. 세션이 끝났으면 302 가 와서 브라우저가 갱신(/api/auth/refresh)을 다녀온다
  let res
  try {
    res = await fetch(e.request)
  } catch {
    // 오프라인 · 서버에 닿지 못함 — 브라우저 기본 오류 화면 대신 허브의 안내를 보인다
    return failed(e.request)
  }
  const copy = res.clone()
  e.waitUntil(serial(() => store(copy)).catch(() => undefined))
  return res
}

/**
 * 로그아웃 — 서버로 보내고 받아 둔 index.html 을 버린다. 남기면 로그아웃 뒤 돌아온 / 에 로그인 없이 허브 화면을 내주고,
 * 다음에 열 때도 그렇다. 버리면 / 는 서버로 가서 middleware 의 '로그인이 필요해요' 안내가 뜬다.
 * 응답을 받은 뒤에 버린다 — 쿠키가 로그아웃 표시로 바뀌는 것은 refresh?logout=1 의 응답이라, 그 전에 버리면 그 사이 다른 탭의 알림(revalidate)이
 * 아직 살아 있는 쿠키로 다시 받아 둔다. 그 뒤의 받아 두기는 로그아웃 표시라 401 · 안내 화면을 받아 넣지 않는다.
 * 받아 두는 중인 일(page 의 store)이 버린 뒤에 다시 넣지 않게 같은 줄에 세운다. 로그인하면 다시 받아 둔다(store). 파일(/assets)은 남긴다
 */
async function signOut(req) {
  const res = await fetch(req).catch(() => failed(req))
  const forget = async () => {
    const cache = await caches.open(SHELL)
    await cache.put(SIGNED_OUT, new Response(''))
    await cache.delete('/')
  }
  await serial(forget).catch(() => undefined)
  // 열려 있던 다른 창(탭)도 바로 안내로 — 두지 않으면 다음 401 까지(길게는 세션 10분) 메인 화면과 데이터가 남는다.
  // 쓰던 글은 사라지지만 로그아웃은 확인 창(LogoutConfirm)을 거쳐 사람이 고른 일이다. 보낸 창도 같이 / 로 가 안내를 받는다
  // shortcut: 서비스 워커가 없는 브라우저(개발 서버 · 지원 안 함)의 다른 탭은 다음 401 에 따라온다, 그런 사용자가 생기면 BroadcastChannel 을 더한다
  if (new URL(req.url).searchParams.get('logout') === '1') {
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate('/').catch(() => undefined)
  }
  return res
}

/**
 * 화면을 띄울 수 없을 때의 안내 — 모양 · 문구는 index.html 의 안내(showFailed)와 같다. 받아 두지 않는다.
 * 서비스 워커는 허브가 고른 언어 · 테마(localStorage)를 읽지 못해 브라우저 언어(Accept-Language) · 시스템 테마를 따른다.
 * 상태 표시줄도 시스템 테마의 바탕색으로 — 브라우저는 theme-color, 앱(apps/mobile)은 Capacitor 통로로 칠한다(index.html 과 같다).
 * 로고는 서버에 닿지 못해도 보이게 글에 넣었다(public/favicon.svg 와 같다)
 */
function failed(req) {
  const en = /^en\b/i.test(req.headers.get('accept-language') ?? '')
  const [title, detail, button] = en
    ? ["Couldn't load the page", 'Check your connection and try again.<br>If it keeps failing, try again in a moment.', 'Try again']
    : ['화면을 불러오지 못했어요', '연결을 확인하고 다시 시도해 주세요.<br>계속 안 되면 잠시 뒤에 열어 주세요.', '다시 시도']
  const html = `<!doctype html><html lang="${en ? 'en' : 'ko'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="light dark"><title>DVI Portal</title>
<meta name="theme-color" content="#f3f4f7" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0d0e12" media="(prefers-color-scheme: dark)">
<script>(function () { var d = matchMedia('(prefers-color-scheme: dark)').matches, cap = window.Capacitor
  if (cap) cap.nativePromise('SystemBars', 'setStyle', { style: d ? 'DARK' : 'LIGHT' })
    .finally(function () { return cap.nativePromise('HubTheme', 'setBackground', { color: d ? '#0d0e12' : '#f3f4f7' }) }).catch(function () {}) })()</script>
<style>
body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; background: #f3f4f7; color: #2a2b30;
  font: 15px/1.6 'Pretendard Variable', Pretendard, system-ui, -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif; text-align: center; word-break: keep-all }
@media (prefers-color-scheme: dark) { body { background: #0d0e12; color: #f5f5f7 } }
div { display: grid; justify-items: center; max-width: 22rem }
span { display: grid; place-items: center; width: 64px; height: 64px; margin-bottom: 24px; border-radius: 18px; background: #fff; box-shadow: 0 2px 8px rgb(0 0 0 / .12), 0 0 0 1px rgb(0 0 0 / .05) }
h1 { margin: 0 0 8px; font-size: 20px; font-weight: 700 }
p { margin: 0 0 28px; opacity: .7 }
button { min-height: 48px; padding: 0 28px; border: 0; border-radius: 14px; background: #2f5bff; color: #fff; font: inherit; font-weight: 600; cursor: pointer }
button:focus-visible { outline: 2px solid #2f5bff; outline-offset: 3px }
</style></head><body><div role="alert"><span><svg viewBox="0 0 100 100" width="46" height="46" aria-hidden="true">
<g transform="translate(17,17) scale(.66)"><path id="m" d="M28,5.10 A50,50 0 0 1 84.5,86.19 L84.5,65.94 A38,38 0 0 0 40,13.34 L40,49.8 A10,10 0 0 0 50,59.8 L55.8,59.8 L55.8,71.8 L50,71.8 A22,22 0 0 1 28,49.8 Z" fill="#2F5BFF"/><use href="#m" transform="rotate(180 50 50)"/></g>
<circle cx="50" cy="50" r="47" fill="none" stroke="#8EA5FF" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 5.2"/><circle cx="83.23" cy="16.77" r="6.5" fill="#fff"/><circle cx="83.23" cy="16.77" r="4" fill="#2F5BFF"/></svg></span>
<h1>${title}</h1><p>${detail}</p><button type="button" onclick="location.reload()">${button}</button></div></body></html>`
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
}

/** 서버에서 받은 index.html 을 다음 실행을 위해 넣어 둔다. 부르는 파일을 하나라도 못 받으면 던지고 받아 둔 판을 그대로 둔다 */
async function store(res) {
  if (!res.ok || res.type !== 'basic') return
  if (!(res.headers.get('content-type') ?? '').includes('text/html')) return
  const files = filesOf(await res.clone().text())
  // 허브 화면이 아니다(점검 안내 · 통신망 안내 화면 등) — 받아 두면 다음부터 그 화면만 뜬다
  if (!files.length) return
  const cache = await caches.open(ASSETS + versionOf(files))
  await Promise.all(
    files.map(async (f) => {
      if (await cache.match(f)) return
      // 화면이 방금 불러 다른 판 자리(또는 처음 열 때의 pending)에 들어간 것이 있으면 옮긴다
      const file = (await caches.match(f)) ?? (await download(f))
      if (!file.ok) throw new Error(`${f} ${file.status}`)
      await cache.put(f, file)
    }),
  )
  await (await caches.open(SHELL)).put('/', res)
  // 처음 열 때 화면이 불러 둔 파일(지연 로딩 화면까지)도 이 판 것이다. pending 에 두면 다음 실행의 sweep 이 지워,
  // 설치 뒤 세 번째 실행이 오프라인이면 그 화면을 못 열었다. index.html 을 넣은 뒤에 옮긴다 — 그 뒤로는 asset 이 판 자리에 넣는다
  if (!(await caches.has(PENDING))) return
  const pending = await caches.open(PENDING)
  for (const req of await pending.keys()) {
    if (!(await cache.match(req))) await cache.put(req, await pending.match(req))
  }
  await caches.delete(PENDING)
}

/** 지금 내주는 판 말고는 비운다 */
async function sweep(keep) {
  for (const name of await caches.keys()) {
    if (name.startsWith(ASSETS) && name !== ASSETS + keep) await caches.delete(name)
  }
}

/** 같은 파일을 화면과 store 가 같이 부르면 한 번만 받는다 */
const downloading = new Map()
function download(url) {
  let pending = downloading.get(url)
  if (!pending) {
    pending = fetch(url).finally(() => downloading.delete(url))
    downloading.set(url, pending)
  }
  return pending.then((res) => res.clone())
}

/** 로고는 바뀔 수 있어 서버 것을 먼저 쓰고 받아 둔다. 서버에 닿지 못하면 받아 둔 것을 내준다(오프라인에서 깨진 이미지 대신) */
async function logo(req) {
  try {
    const res = await fetch(req)
    if (res.ok) await (await caches.open(SHELL)).put(LOGO, res.clone())
    return res
  } catch {
    return (await caches.match(LOGO, { cacheName: SHELL })) ?? Response.error()
  }
}

async function asset(req) {
  // 어느 판 자리에 있든 찾는다 — 화면은 받아 둔 판으로 떠 있고, 뒤에서는 다음 판을 받아 두는 중일 수 있다
  const hit = await caches.match(req.url)
  if (hit) return hit
  const res = await download(req.url)
  if (res.ok) {
    // 처음 열 때는 아직 받아 둔 index.html 이 없다 — store 가 자기 판 자리로 옮겨 간다
    const shell = await saved()
    await (await caches.open(shell ? ASSETS + shell.version : PENDING)).put(req.url, res.clone())
  }
  return res
}

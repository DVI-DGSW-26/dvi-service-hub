/**
 * 앱 껍데기 캐시 — 홈 화면 아이콘으로 열 때 서버(미들웨어의 로그인 검사)를 기다리지 않고 바로 뜬다.
 *
 * 받아 두는 것은 index.html 과 /assets/*(이름에 해시가 붙어 바뀌지 않는다)뿐이다. API 응답은 손대지 않는다.
 * 로그인이 풀렸으면 껍데기는 뜨지만 첫 API 가 401 이라 화면(src/shared/api)이 세션을 늘리거나 로그인으로 보낸다.
 * 새로 배포하면 그다음 실행부터 새 화면이 뜬다(이번 실행은 받아 둔 것으로 뜨고 뒤에서 새것을 받는다).
 *
 * ── 지키는 것: 받아 둔 index.html 은 그것이 부르는 파일이 모두 받아져 있을 때만 내준다 ──────────────
 * 배포하면 서버에서 지난 /assets 파일이 사라진다(404). index.html 만 받아 두고 파일은 뜰 때 받으면,
 * 그 사이에 한 번 더 배포됐을 때 받아 둔 index.html 이 없는 파일을 불러 흰 화면이 된다. 세션(10분)이 끝난 채 열면
 * 서버가 index.html 대신 302 를 줘서 새것으로 바꾸지도 못하니, 강력 새로고침(서비스 워커를 건너뛴다) 전에는 풀리지 않았다.
 * 그래서
 *   - 새 index.html 은 그것이 부르는 파일을 먼저 다 받은 뒤에야 받아 둔 것과 바꾼다 (store)
 *   - 내주기 전에 그 파일들이 정말 있는지 본다. 하나라도 없으면 서버로 보낸다 (page)
 *   - 파일은 index.html 판마다 따로 모아, 지난 판을 비울 때 지금 판의 것을 건드리지 않는다 (ASSETS + id)
 *   - 세션이 끝난 채 열어도 화면이 세션을 늘린 뒤 알려 주면 새 배포를 받아 둔다 (message)
 */
const SHELL = 'shell-v2'
const ASSETS = 'assets-v2:'
/** 2026-12 까지의 방식이 쓰던 이름 — index.html 과 파일이 따로 놀아 흰 화면이 났다 */
const LEGACY = ['shell', 'assets']

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(activate()))

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  // /api/auth(로그인 · 로그아웃) 같은 이동은 그대로 서버로
  if (req.mode === 'navigate' && url.pathname === '/') e.respondWith(page(e))
  else if (url.pathname.startsWith('/assets/')) e.respondWith(asset(req))
})

// 화면이 세션을 늘린 뒤 보낸다(src/shared/api/session.ts) — 그때는 서버가 index.html 을 준다
self.addEventListener('message', (e) => {
  if (e.data === 'revalidate') e.waitUntil(serial(() => revalidate()).catch(() => {}))
})

async function activate() {
  await self.clients.claim()
  const removed = await Promise.all(LEGACY.map((name) => caches.delete(name)))
  if (!removed.some(Boolean)) return
  // 예전 방식으로 받아 둔 화면이 지금 흰 화면으로 떠 있을 수 있다 — 서버에서 다시 받게 한 번 다시 연다
  for (const c of await self.clients.matchAll({ type: 'window' })) void c.navigate(c.url).catch(() => {})
}

/** 받아 두기 · 비우기는 한 번에 하나씩 — 비우는 중에 받아 두면 방금 받은 것을 지운다 */
let queue = Promise.resolve()
function serial(job) {
  const run = queue.then(job, job)
  queue = run.catch(() => {})
  return run
}

/** index.html 이 부르는 /assets 파일 (script · stylesheet · modulepreload) */
function entryUrls(html) {
  return [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))]
}

/** 파일 목록으로 만든 판 이름 — 배포마다 해시가 바뀌어 달라진다 */
function idOf(urls) {
  let h = 5381
  for (const ch of urls.join('|')) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0
  return h.toString(36)
}

async function readShell() {
  const res = await caches.match('/', { cacheName: SHELL })
  if (!res) return null
  const html = await res.clone().text()
  const urls = entryUrls(html)
  return urls.length ? { res, html, urls, id: idOf(urls) } : null
}

/** 받아 둔 index.html 이 부르는 파일이 모두 받아져 있다 */
async function bootable(shell) {
  const cache = await caches.open(ASSETS + shell.id)
  const hits = await Promise.all(shell.urls.map((u) => cache.match(u)))
  return hits.every(Boolean)
}

async function page(e) {
  const shell = await readShell()
  if (shell && (await bootable(shell))) {
    // 지난 판을 먼저 비우고 나서 새 배포를 본다 — 순서가 바뀌면 방금 받아 둔 다음 판을 비운다
    e.waitUntil(serial(() => sweep(shell.id).then(() => revalidate(e.request))).catch(() => {}))
    return shell.res
  }
  // 받아 둔 것이 없거나 파일이 빠졌다 — 서버로. 세션이 끝났으면 302 가 와서 브라우저가 갱신(/api/auth/refresh)을 다녀온다
  const res = await fetch(e.request)
  const copy = res.clone()
  e.waitUntil(serial(() => store(copy)).catch(() => {}))
  return res
}

/**
 * 서버에서 index.html 을 받아 다음 실행을 위해 넣어 둔다.
 * 페이지 이동 요청을 그대로 다시 보내면 세션이 끝났을 때 302(opaqueredirect)가 온다 — store 가 받아 두지 않는다.
 * 요청 없이 부르면(message) fetch 라서 그때는 401 이 온다
 */
async function revalidate(req) {
  await store(await fetch(req ?? '/', req ? undefined : { headers: { Accept: 'text/html' } }))
}

async function store(res) {
  if (!res.ok || res.type !== 'basic') return
  if (!(res.headers.get('content-type') ?? '').includes('text/html')) return
  const html = await res.clone().text()
  const urls = entryUrls(html)
  // 허브 화면이 아니다(점검 안내 · 통신망의 안내 화면 등) — 받아 두면 다음부터 그 화면만 뜬다
  if (!urls.length) return
  const old = await readShell()
  const shell = { html, urls, id: idOf(urls) }
  if (old?.html === html && (await bootable(shell))) return

  // 파일을 먼저 다 받는다. 하나라도 못 받으면 여기서 던져 index.html 을 바꾸지 않는다 — 받아 둔 판이 그대로 남는다
  const cache = await caches.open(ASSETS + shell.id)
  await Promise.all(
    urls.map(async (u) => {
      if (await cache.match(u)) return
      // 화면이 방금 불러 다른 판 자리에 들어간 것이 있으면 그대로 옮긴다
      const file = (await caches.match(u)) ?? (await download(u))
      if (!file.ok) throw new Error(`${u} ${file.status}`)
      await cache.put(u, file)
    }),
  )
  await (await caches.open(SHELL)).put('/', res)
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

async function asset(req) {
  // 어느 판 자리에 있든 찾는다 — 화면은 받아 둔 판으로 떠 있고, 뒤에서는 다음 판을 받아 두는 중일 수 있다
  const hit = await caches.match(req.url)
  if (hit) return hit
  const res = await download(req.url)
  if (res.ok) {
    // 처음 열 때는 아직 받아 둔 index.html 이 없다 — store 가 자기 판 자리로 옮겨 간다
    const shell = await readShell()
    const cache = await caches.open(ASSETS + (shell?.id ?? 'pending'))
    await cache.put(req.url, res.clone())
  }
  return res
}

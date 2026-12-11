// public/sw.js 의 앱 껍데기 캐시 — pnpm test
//
// sw.js 를 고치지 않고 그대로 가짜 캐시 · 가짜 서버(배포본 · 세션 · 연결) 위에서 돌린다. 받아 둔 index.html 이
// 서버에 없는 파일을 불러 흰 화면이 되는 일이 없는지, 새 배포 뒤 오프라인으로 열어도 뜨는지 본다.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

const SOURCE = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')
const ORIGIN = 'https://hub.test'

interface Server {
  /** 지금 배포본 — 그 배포의 파일만 서버에 있다 */
  deploy: string
  session: boolean
  online: boolean
  /** 이 파일은 받지 못한다 */
  broken?: string
  /** 허브 대신 다른 HTML 이 200 으로 온다(통신망 안내 화면 등) */
  captive?: boolean
  /** 로그아웃했다 — 페이지 이동은 middleware 의 로그인 안내(200, 허브 화면이 아니다)를 받는다 */
  signedOut?: boolean
}

const files = (d: string) => [`/assets/index-${d}.js`, `/assets/vendor-${d}.js`, `/assets/styles-${d}.css`]
/** index.html 이 부르지 않는 지연 로딩 화면 */
const lazy = (d: string) => `/assets/page-${d}.js`
const htmlOf = (d: string) =>
  `<!doctype html><head><script type="module" crossorigin src="${files(d)[0]}"></script>` +
  `<link rel="modulepreload" crossorigin href="${files(d)[1]}"><link rel="stylesheet" crossorigin href="${files(d)[2]}"></head>` +
  '<body><div id="root"></div></body>'

/** 브라우저처럼 type 을 정하고, 복사해도 따라가게 한다 (Node 의 Response 는 늘 'default') */
function typed(res: Response, type: string): Response {
  const clone = res.clone.bind(res)
  Object.defineProperties(res, { type: { value: type }, clone: { value: () => typed(clone(), type) } })
  return res
}

/** Cache Storage 흉내 — 응답은 넣을 때 글로 받아 두고 꺼낼 때마다 새로 만든다 */
interface Stored {
  body: string
  status: number
  headers: [string, string][]
}

function fakeCaches() {
  const stores = new Map<string, Map<string, Stored>>()
  const key = (k: string | { url: string }) => new URL(typeof k === 'string' ? k : k.url, ORIGIN).pathname
  const open = (name: string) => {
    const store = stores.get(name) ?? new Map<string, Stored>()
    stores.set(name, store)
    return {
      match: (k: string | { url: string }) => {
        const hit = store.get(key(k))
        return Promise.resolve(hit && typed(new Response(hit.body, hit), 'basic'))
      },
      put: async (k: string | { url: string }, res: Response) => {
        store.set(key(k), { body: await res.text(), status: res.status, headers: [...res.headers] })
      },
      keys: () => Promise.resolve([...store.keys()].map((path) => ({ url: ORIGIN + path }))),
      delete: (k: string | { url: string }) => Promise.resolve(store.delete(key(k))),
    }
  }
  return {
    stores,
    open: (name: string) => Promise.resolve(open(name)),
    keys: () => Promise.resolve([...stores.keys()]),
    has: (name: string) => Promise.resolve(stores.has(name)),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
    match: async (k: string, opts?: { cacheName?: string }) => {
      for (const name of opts?.cacheName ? [opts.cacheName] : [...stores.keys()]) {
        if (!stores.has(name)) continue
        const hit = await open(name).match(k)
        if (hit) return hit
      }
      return undefined
    },
  }
}

/** 운영의 Vercel 흉내 — middleware 의 세션 검사(페이지 이동은 302), 지난 배포 파일은 404 */
function fakeFetch(server: Server) {
  return (input: string | { url: string; mode?: string }) => {
    if (!server.online) return Promise.reject(new TypeError('Failed to fetch'))
    const where = new URL(typeof input === 'string' ? input : input.url, ORIGIN)
    const path = where.pathname
    const navigate = typeof input !== 'string' && input.mode === 'navigate'
    // 로그아웃 — /api/auth/logout 은 쿠키를 그대로 두고 302(갱신 경로로), 거기서 쿠키를 로그아웃 표시로 바꾸고 302(/ 로)
    if (path === '/api/auth/logout') return Promise.resolve(typed(new Response(null, { status: 200 }), 'opaqueredirect'))
    if (path === '/api/auth/refresh' && where.searchParams.get('logout') === '1') {
      Object.assign(server, { session: false, signedOut: true })
      return Promise.resolve(typed(new Response(null, { status: 200 }), 'opaqueredirect'))
    }
    if (path === '/' && server.signedOut && navigate) {
      return Promise.resolve(typed(new Response('<html>로그인이 필요해요</html>', { headers: { 'content-type': 'text/html; charset=utf-8' } }), 'basic'))
    }
    if (path === '/') {
      // 세션이 없으면 페이지 이동은 302(갱신으로), fetch 는 401
      if (!server.session && navigate) return Promise.resolve(typed(new Response(null, { status: 200 }), 'opaqueredirect'))
      if (!server.session) return Promise.resolve(typed(new Response('{}', { status: 401 }), 'basic'))
      const body = server.captive ? '<html>와이파이 로그인</html>' : htmlOf(server.deploy)
      return Promise.resolve(typed(new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } }), 'basic'))
    }
    const ok = [...files(server.deploy), lazy(server.deploy), '/favicon.svg'].includes(path) && path !== server.broken
    return Promise.resolve(typed(new Response(ok ? `file ${path}` : 'not found', { status: ok ? 200 : 404 }), 'basic'))
  }
}

type Handler = (e: unknown) => void

/** sw.js 를 새 서비스 워커로 켠다. caches 는 기기에 남는 것이라 넘겨받아 이어 쓸 수 있다 */
async function start(server: Server, caches = fakeCaches()) {
  const on = new Map<string, Handler>()
  /** 열린 창(탭) — 서비스 워커가 다른 곳으로 보낸 주소를 적는다 */
  const windows = [{ sent: [] as string[] }, { sent: [] as string[] }]
  const self = {
    addEventListener: (type: string, fn: Handler) => on.set(type, fn),
    skipWaiting: () => Promise.resolve(),
    clients: {
      claim: () => Promise.resolve(),
      matchAll: () => Promise.resolve(windows.map((w) => ({ navigate: (url: string) => (w.sent.push(url), Promise.resolve()) }))),
    },
  }
  vm.runInNewContext(SOURCE, { self, caches, fetch: fakeFetch(server), location: { origin: ORIGIN }, URL, Response })
  await dispatch(on, 'activate', {})

  /** 요청 하나를 서비스 워커에 보내고, 뒤에서 하는 일(waitUntil)까지 기다린다 */
  async function request(url: string, mode = 'cors', lang = 'ko-KR,ko;q=0.9') {
    let response: Promise<Response> | undefined
    const res = await dispatch(on, 'fetch', {
      request: { url: ORIGIN + url, method: 'GET', mode, headers: new Headers({ 'Accept-Language': lang }) },
      respondWith: (p: Promise<Response>) => (response = p),
    }).then(() => response)
    return res
  }

  /** 홈 화면 아이콘으로 연다 — 받은 index.html 이 부르는 파일을 다 받으면 화면이 뜬다 */
  async function open() {
    const res = await request('/', 'navigate').catch(() => null)
    // notice: 서비스 워커가 만든 안내(503), error: 브라우저 기본 오류 화면
    if (res?.type !== 'basic') return { shown: false, why: res?.status === 503 ? 'notice' : res ? '302' : 'error' }
    const html = await res.text()
    const wanted = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
    const got = await Promise.all(wanted.map((u) => request(u).then((r) => r?.ok, () => false)))
    return { shown: got.every(Boolean), why: got.every(Boolean) ? '' : 'white', deploy: /index-(\w+)\.js/.exec(html)?.[1] }
  }

  /** 화면이 보내는 알림(postMessage) */
  const message = (data: unknown) => dispatch(on, 'message', { data })

  return { caches, request, open, message, windows }
}

/** 이벤트 하나를 부르고 waitUntil 로 넘긴 일이 모두 끝날 때까지 기다린다(일 안에서 또 넘길 수 있다) */
async function dispatch(on: Map<string, Handler>, type: string, init: object) {
  const waits: Promise<unknown>[] = []
  let responded: Promise<unknown> | undefined
  const e = {
    ...init,
    waitUntil: (p: Promise<unknown>) => waits.push(p),
    respondWith: (p: Promise<unknown>) => {
      responded = p
      ;(init as { respondWith?: (p: Promise<unknown>) => void }).respondWith?.(p)
    },
  }
  on.get(type)?.(e)
  await responded?.catch(() => undefined)
  // 기다리는 동안 늘어난 것까지 — 배열 반복은 길이를 매번 다시 본다
  for (const w of waits) await w.catch(() => undefined)
}

test('운영에서 난 흰 화면 — 배포가 두 번 지나고 세션이 끝난 채 열어도 받아 둔 화면이 다 뜬다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'a' })
  server.deploy = 'b'
  server.session = false
  assert.equal((await sw.open()).shown, true)
  server.deploy = 'c'
  const third = await sw.open()
  assert.equal(third.shown, true)
  assert.equal(third.deploy, 'a') // 302 라 새 배포를 못 받았을 뿐, 흰 화면은 아니다
})

test('받아 둔 화면의 파일이 하나라도 빠져 있으면 내주지 않고 서버로 보낸다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  // 진입 JS 는 있고 modulepreload 하나만 빠졌다(받다가 앱을 닫음 등)
  for (const store of sw.caches.stores.values()) store.delete('/assets/vendor-a.js')
  server.deploy = 'b'
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'b' })
})

test('새 배포를 받은 뒤 오프라인으로 열어도 새 화면이 다 뜬다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.deploy = 'b'
  assert.equal((await sw.open()).deploy, 'a') // 이번 실행은 받아 둔 것, 뒤에서 b 를 파일까지 받아 둔다
  server.online = false
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'b' })
})

test('새 배포의 파일을 다 받지 못하면 받아 둔 index.html 을 바꾸지 않는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.deploy = 'b'
  server.broken = '/assets/vendor-b.js'
  await sw.open()
  server.online = false
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'a' })
})

test('지난 판의 파일은 다음에 열 때 비우고, 지금 판의 것은 남긴다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.deploy = 'b'
  await sw.open()
  await sw.open()
  const left = [...sw.caches.stores].filter(([name]) => name.startsWith('assets-v2:')).flatMap(([, store]) => [...store.keys()])
  assert.deepEqual(left.sort(), files('b').sort())
})

test('허브 화면이 아닌 200 응답은 받아 두지 않는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.captive = true
  await sw.open()
  server.captive = false
  server.online = false
  assert.equal((await sw.open()).deploy, 'a')
})

test('예전 이름의 캐시는 새 서비스 워커가 켜질 때 지운다', async () => {
  const caches = fakeCaches()
  await (await caches.open('shell')).put('/', new Response(htmlOf('old')))
  await (await caches.open('assets')).put('/assets/index-old.js', new Response('x'))
  await start({ deploy: 'a', session: true, online: true }, caches)
  assert.deepEqual([...caches.stores.keys()], [])
})

test('세션이 늘 끝난 채 열어도, 화면이 세션을 받은 뒤 알리면 새 배포를 받아 둔다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.deploy = 'b'
  server.session = false
  assert.equal((await sw.open()).deploy, 'a') // 302 라 받지 못한다
  await sw.message('revalidate') // 세션이 없을 때 알려도(401) 받아 두지 않는다
  server.online = false
  assert.equal((await sw.open()).deploy, 'a')
  server.online = true
  server.session = true // 화면이 세션을 늘렸다
  await sw.message('revalidate')
  server.online = false
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'b' })
})

test('받아 둔 완전한 화면 없이 서버에 닿지 못하면 브라우저 오류 화면 대신 안내를 주고, 받아 두지 않는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: false }
  const sw = await start(server)
  assert.deepEqual(await sw.open(), { shown: false, why: 'notice' })
  const res = (await sw.request('/', 'navigate'))!
  assert.equal(res.status, 503)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const html = await res.text()
  assert.match(html, /<html lang="ko">/)
  assert.match(html, /화면을 불러오지 못했어요/)
  assert.ok(html.includes('onclick="location.reload()"'))
  assert.match(html, /prefers-color-scheme: dark/)
  assert.match(await (await sw.request('/', 'navigate', 'en-US,en;q=0.9'))!.text(), /Couldn't load the page/)
  assert.deepEqual([...sw.caches.stores.keys()], [])

  // 받아 둔 판의 파일이 빠진 채 오프라인 — 안내를 주고, 받아 둔 index.html 은 그대로 둔다
  server.online = true
  await sw.open()
  for (const store of sw.caches.stores.values()) store.delete('/assets/vendor-a.js')
  server.online = false
  assert.deepEqual(await sw.open(), { shown: false, why: 'notice' })
  assert.ok(sw.caches.stores.get('shell-v2')?.has('/'))
})

test('설치 뒤 처음 열 때 불러 둔 지연 로딩 화면도 남아, 세 번째 실행이 오프라인이어도 열린다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  // 처음 열 때는 화면 이동을 맡지 않는다(아직 서비스 워커가 없었다) — clients.claim 뒤 화면이 부르는 파일만 지나간다
  for (const f of [...files('a'), lazy('a')]) await sw.request(f)
  await sw.open() // 두 번째: index.html 을 받아 둔다
  server.online = false
  assert.equal((await sw.open()).shown, true) // 세 번째: 지난 판을 비운 뒤
  assert.equal((await sw.request(lazy('a')))?.ok, true)
  assert.equal(sw.caches.stores.has('assets-v2:pending'), false)
})

test('허브 로고는 서버 것을 쓰고 받아 두어, 오프라인으로 열어도 머리말 로고가 깨지지 않는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  assert.equal(await (await sw.request('/favicon.svg'))?.text(), 'file /favicon.svg')
  server.online = false
  const res = await sw.request('/favicon.svg')
  assert.ok(res?.ok)
  assert.equal(await res.text(), 'file /favicon.svg')
})

test('로그아웃하면 받아 둔 화면을 버려, 돌아온 / 와 다음 실행은 허브 화면 대신 서버의 로그인 안내를 받는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  assert.equal((await sw.open()).shown, true)
  assert.equal((await sw.request('/api/auth/logout', 'navigate'))?.type, 'opaqueredirect') // 서버로 보냈다
  assert.equal((await sw.request('/api/auth/refresh?logout=1', 'navigate'))?.type, 'opaqueredirect')
  for (let i = 0; i < 2; i++) {
    const res = await sw.request('/', 'navigate')
    assert.equal(await res?.text(), '<html>로그인이 필요해요</html>')
  }
  // 파일은 남는다. 다시 로그인하면 index.html 을 받아 두어, 세션이 끝난 채 열어도 받아 둔 화면이 뜬다
  assert.ok(await sw.caches.match(files('a')[0]))
  Object.assign(server, { session: true, signedOut: false })
  assert.equal((await sw.open()).shown, true)
  await sw.message('revalidate') // 로그인한 화면이 세션을 받고 알린다 — 그때부터 받아 둔 화면을 다시 쓴다
  server.session = false
  assert.deepEqual(await sw.open(), { shown: true, why: '', deploy: 'a' })
})

test('로그아웃 중 서버에 닿지 못하면 브라우저 오류 화면 대신 안내를 주고, 받아 둔 화면은 그래도 버린다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  server.online = false
  assert.equal((await sw.request('/api/auth/logout', 'navigate'))?.status, 503)
  assert.equal(await sw.caches.match('/', { cacheName: 'shell-v2' }), undefined)
})

test('로그아웃 이동 사이에 다른 탭이 화면을 다시 받아 두어도, 쿠키가 로그아웃 표시로 바뀐 뒤 다시 버린다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  await sw.request('/api/auth/logout', 'navigate')
  // 아직 쿠키가 살아 있는 사이 — 다른 탭이 세션을 늘리고 알린다(revalidate)
  await sw.message('revalidate')
  assert.ok(await sw.caches.match('/', { cacheName: 'shell-v2' }))
  await sw.request('/api/auth/refresh?logout=1', 'navigate')
  assert.equal(await sw.caches.match('/', { cacheName: 'shell-v2' }), undefined)
  assert.equal(await (await sw.request('/', 'navigate'))?.text(), '<html>로그인이 필요해요</html>')
  // 그 뒤의 알림은 쿠키가 로그아웃 표시라 401 — 받아 두지 않는다
  await sw.message('revalidate')
  assert.equal(await sw.caches.match('/', { cacheName: 'shell-v2' }), undefined)
})

test('로그아웃 표시가 된 뒤에도 메인 화면이 남아 있으면 / 는 그것을 내주지만, 화면이 보내는 로그아웃 이동이 지워 다음 / 부터 안내가 뜬다 — 401 → / 되풀이가 끝난다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  // 로그아웃 두 이동 사이에 다른 탭이 / 를 열어 다시 받아 둔 채 쿠키가 로그아웃 표시가 됐다
  Object.assign(server, { session: false, signedOut: true })
  assert.equal((await sw.open()).shown, true) // 남은 메인 화면 — API 는 401 signed_out 이라 화면(session.ts 의 toLogin)이 로그아웃 이동을 보낸다
  await sw.request('/api/auth/logout', 'navigate')
  await sw.request('/api/auth/refresh?logout=1', 'navigate')
  for (let i = 0; i < 2; i++) assert.equal(await (await sw.request('/', 'navigate'))?.text(), '<html>로그인이 필요해요</html>')
})


test('로그아웃하면 열려 있던 다른 창도 / 로 보내 안내를 받게 한다 — 다음 401 까지 메인 화면이 남지 않는다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  await sw.request('/api/auth/logout', 'navigate')
  assert.deepEqual(sw.windows.map((w) => w.sent), [[], []]) // 쿠키가 아직 살아 있는 첫 이동에서는 보내지 않는다
  await sw.request('/api/auth/refresh?logout=1', 'navigate')
  assert.deepEqual(sw.windows.map((w) => w.sent), [['/'], ['/']])
  assert.equal(await (await sw.request('/', 'navigate'))?.text(), '<html>로그인이 필요해요</html>')
})

test('로그아웃을 본 뒤에는 받아 둔 화면이 늦게 다시 들어와도 / 에 내주지 않고, 다시 로그인한 화면이 알린 뒤에야 쓴다', async () => {
  const server: Server = { deploy: 'a', session: true, online: true }
  const sw = await start(server)
  await sw.open()
  await sw.request('/api/auth/logout', 'navigate')
  await sw.request('/api/auth/refresh?logout=1', 'navigate')
  // 지운 뒤 늦게 받아 둔 메인 화면(로그아웃 전에 받은 응답)이 다시 들어왔다
  await (await sw.caches.open('shell-v2')).put('/', new Response(htmlOf('a'), { headers: { 'content-type': 'text/html' } }))
  for (let i = 0; i < 2; i++) assert.equal(await (await sw.request('/', 'navigate'))?.text(), '<html>로그인이 필요해요</html>')
  // 서비스 워커가 다시 켜져도 그대로
  const again = await start(server, sw.caches)
  assert.equal(await (await again.request('/', 'navigate'))?.text(), '<html>로그인이 필요해요</html>')
  // 다시 로그인 — 처음 / 는 서버에서 받고, 화면이 알린 뒤로는 받아 둔 화면이 바로 뜬다
  Object.assign(server, { session: true, signedOut: false })
  assert.equal((await again.open()).shown, true)
  await again.message('revalidate')
  server.online = false
  assert.deepEqual(await again.open(), { shown: true, why: '', deploy: 'a' })
})

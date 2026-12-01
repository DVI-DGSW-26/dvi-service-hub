// public/sw.js 의 앱 껍데기 캐시 — pnpm test
//
// 서비스 워커를 가짜 캐시 · 가짜 서버(배포본 · 세션) 위에서 돌려, 받아 둔 index.html 이 서버에 없는 파일을 부르는 일이
// 없는지 본다. 그 일이 생기면 흰 화면이고, 강력 새로고침 전에는 풀리지 않는다(2026-12 운영에서 난 일).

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
  /** 이 파일은 받지 못한다(연결 끊김) */
  broken?: string
  /** 허브 대신 다른 HTML 이 200 으로 온다(통신망의 안내 화면 등) */
  captive?: boolean
  requests: string[]
}

const entry = (deploy: string) => [`/assets/index-${deploy}.js`, `/assets/vendor-${deploy}.js`, `/assets/styles-${deploy}.css`]
const lazy = (deploy: string) => `/assets/page-${deploy}.js`
const htmlOf = (deploy: string) =>
  `<!doctype html><head><meta name="x-deploy" content="${deploy}">` +
  `<script type="module" crossorigin src="${entry(deploy)[0]}"></script>` +
  `<link rel="modulepreload" crossorigin href="${entry(deploy)[1]}">` +
  `<link rel="stylesheet" crossorigin href="${entry(deploy)[2]}"></head><body><div id="root"></div></body>`

/** Cache Storage 흉내 — 응답은 넣을 때 복사해 두고 꺼낼 때마다 새로 만든다 */
function fakeCaches() {
  interface Stored {
    body: string
    init: ResponseInit
  }
  const stores = new Map<string, Map<string, Stored>>()
  const key = (k: string | Request) => new URL(typeof k === 'string' ? k : k.url, ORIGIN).pathname
  const revive = (hit: Stored | undefined) => (hit ? new Response(hit.body, hit.init) : undefined)
  const open = (name: string) => {
    const store = stores.get(name) ?? new Map<string, Stored>()
    stores.set(name, store)
    return {
      match: (k: string | Request) => Promise.resolve(revive(store.get(key(k)))),
      put: async (k: string | Request, res: Response) => {
        store.set(key(k), { body: await res.text(), init: { status: res.status, headers: [...res.headers] } })
      },
    }
  }
  return {
    stores,
    open: (name: string) => Promise.resolve(open(name)),
    keys: () => Promise.resolve([...stores.keys()]),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
    match: (k: string | Request, opts?: { cacheName?: string }) => {
      const names = opts?.cacheName ? [opts.cacheName] : [...stores.keys()]
      for (const name of names) {
        const hit = stores.get(name)?.get(key(k))
        if (hit) return Promise.resolve(revive(hit))
      }
      return Promise.resolve(undefined)
    },
  }
}

/** Node 의 Response 는 type 이 늘 'default' 다 — 브라우저처럼 정해 주고, 복사해도 따라가게 한다 */
function typed(res: Response, type: string, ok = res.ok): Response {
  const clone = res.clone.bind(res)
  Object.defineProperties(res, { type: { value: type }, ok: { value: ok }, clone: { value: () => typed(clone(), type, ok) } })
  return res
}

/** 운영의 Vercel 흉내 — middleware 의 세션 검사, 지난 배포 파일은 404 */
function fakeFetch(server: Server) {
  return (input: string | { url: string; mode?: string }) => {
    const path = new URL(typeof input === 'string' ? input : input.url, ORIGIN).pathname
    const navigate = typeof input !== 'string' && input.mode === 'navigate'
    server.requests.push(path)
    if (path === server.broken) return Promise.reject(new TypeError('Failed to fetch'))
    if (path.startsWith('/assets/')) {
      const there = [...entry(server.deploy), lazy(server.deploy)].includes(path)
      return Promise.resolve(new Response(there ? `// ${path}` : 'NOT_FOUND', { status: there ? 200 : 404 }))
    }
    if (!server.session) {
      // 페이지 이동은 302(서비스 워커에는 opaqueredirect 로 보인다), fetch 는 401
      if (!navigate) return Promise.resolve(new Response('{"code":"UNAUTHORIZED"}', { status: 401, headers: { 'content-type': 'application/json' } }))
      return Promise.resolve(typed(new Response(null, { status: 200 }), 'opaqueredirect', false))
    }
    const html = server.captive ? '<html><body>network sign-in</body></html>' : htmlOf(server.deploy)
    return Promise.resolve(typed(new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }), 'basic'))
  }
}

function boot(server: Server, caches = fakeCaches()) {
  const handlers: Record<string, (e: never) => void> = {}
  const navigated: string[] = []
  const self = {
    addEventListener: (type: string, fn: (e: never) => void) => void (handlers[type] = fn),
    skipWaiting: () => undefined,
    clients: {
      claim: () => Promise.resolve(),
      matchAll: () => Promise.resolve([{ url: `${ORIGIN}/`, navigate: (url: string) => Promise.resolve(void navigated.push(url)) }]),
    },
  }
  vm.runInNewContext(SOURCE, { self, caches, fetch: fakeFetch(server), location: { origin: ORIGIN }, URL, Response, Promise, Map, Set, Error })

  /** 이벤트 하나를 보내고, 응답과 뒤에서 하는 일(waitUntil)이 모두 끝나기를 기다린다 */
  async function dispatch(type: string, init: object) {
    const waits: Promise<unknown>[] = []
    let responded: Promise<Response> | undefined
    const event = { ...init, waitUntil: (p: Promise<unknown>) => void waits.push(p), respondWith: (p: Promise<Response>) => void (responded = p) }
    handlers[type](event as never)
    const res = responded ? await responded : undefined
    await Promise.all(waits)
    return res
  }

  return {
    caches,
    navigated,
    activate: () => dispatch('activate', {}),
    /** 세션이 살아 있다고 화면이 알려 준다 */
    revalidate: () => dispatch('message', { data: 'revalidate' }),
    asset: (path: string) => dispatch('fetch', { request: { method: 'GET', url: ORIGIN + path, mode: 'cors' } }),
    /**
     * 허브를 연다 — 받은 화면이 부르는 파일까지 받아 본다.
     * shown: 뜬 화면의 배포본(서버가 로그인 갱신으로 보냈으면 'redirect'), white: 그 화면의 파일을 못 받아 흰 화면
     */
    async open() {
      const res = await dispatch('fetch', { request: { method: 'GET', url: `${ORIGIN}/`, mode: 'navigate' } })
      assert.ok(res)
      if (res.type === 'opaqueredirect') return { shown: 'redirect', white: false }
      const shown = /x-deploy" content="(\w+)"/.exec(await res.text())?.[1] ?? '?'
      const files = await Promise.all(entry(shown).map((path) => this.asset(path)))
      return { shown, white: files.some((file) => !file?.ok) }
    },
  }
}

test('운영에서 난 흰 화면 — 배포가 두 번 지나고 세션이 끝난 채 열어도 받아 둔 화면이 뜬다', async () => {
  const server: Server = { deploy: 'D1', session: true, requests: [] }
  const sw = boot(server)

  assert.deepEqual(await sw.open(), { shown: 'D1', white: false }) // 받아 둔 것이 없어 서버에서
  assert.deepEqual(await sw.open(), { shown: 'D1', white: false }) // 받아 둔 것으로

  server.deploy = 'D2'
  assert.deepEqual(await sw.open(), { shown: 'D1', white: false }) // 이번은 받아 둔 D1, 뒤에서 D2 를 받아 둔다

  server.deploy = 'D3'
  server.session = false
  // 예전에는 여기서 D2 의 index.html 만 남고 파일은 비워져, 서버(D3)에 없는 D2 파일을 불러 흰 화면이었다
  assert.deepEqual(await sw.open(), { shown: 'D2', white: false })
  assert.deepEqual(await sw.open(), { shown: 'D2', white: false }) // 세션이 끝나 새것을 못 받아도 그대로 뜬다

  // 화면이 세션을 늘리고 알려 주면 그때 D3 를 받아 둔다 — 다음에 열면 D3
  server.session = true
  await sw.revalidate()
  server.session = false
  assert.deepEqual(await sw.open(), { shown: 'D3', white: false })
})

test('받아 둔 화면의 파일이 빠져 있으면 내주지 않고 서버로 보낸다', async () => {
  const server: Server = { deploy: 'D1', session: true, requests: [] }
  const sw = boot(server)
  await sw.open()
  await sw.open()

  // 브라우저가 파일 캐시만 지웠거나, 예전 방식이 남긴 것처럼 index.html 만 있는 상태
  for (const name of [...sw.caches.stores.keys()]) if (name.startsWith('assets-v2:')) sw.caches.stores.delete(name)
  server.deploy = 'D2'
  server.session = false
  assert.deepEqual(await sw.open(), { shown: 'redirect', white: false }) // 흰 화면 대신 로그인 갱신으로

  server.session = true
  assert.deepEqual(await sw.open(), { shown: 'D2', white: false })
})

test('새 배포의 파일을 다 받지 못하면 index.html 을 바꾸지 않는다', async () => {
  const server: Server = { deploy: 'D1', session: true, requests: [] }
  const sw = boot(server)
  await sw.open()
  await sw.open()

  server.deploy = 'D2'
  server.broken = entry('D2')[1]
  await sw.open() // 뒤에서 D2 를 받다가 파일 하나를 놓친다
  server.broken = undefined
  server.deploy = 'D3'
  server.session = false
  assert.deepEqual(await sw.open(), { shown: 'D1', white: false }) // 반쯤 받은 D2 가 아니라 온전한 D1
})

test('지난 배포의 파일은 다음에 열 때 비운다 — 지금 뜬 화면의 것은 남긴다', async () => {
  const server: Server = { deploy: 'D1', session: true, requests: [] }
  const sw = boot(server)
  await sw.open()
  await sw.open()
  await sw.asset(lazy('D1')) // 나중에 받는 화면 파일도 같은 판에 들어간다
  const assetCaches = () => [...sw.caches.stores.keys()].filter((name) => name.startsWith('assets-v2:'))
  assert.equal(assetCaches().length, 1)

  server.deploy = 'D2'
  await sw.open() // D1 으로 뜨고 D2 를 받아 둔다 — 둘 다 있어야 한다
  assert.equal(assetCaches().length, 2)
  server.requests.length = 0
  assert.equal((await sw.asset(lazy('D1')))?.ok, true) // 떠 있는 D1 화면이 받아 둔 파일을 부른다
  assert.deepEqual(server.requests, []) // 서버(D2)에는 없는 파일이다 — 받아 둔 것으로 준다

  await sw.open() // D2 로 뜬다 — D1 의 것은 비운다
  assert.equal(assetCaches().length, 1)
})

test('허브 화면이 아닌 응답은 받아 두지 않는다', async () => {
  const server: Server = { deploy: 'D1', session: true, requests: [] }
  const sw = boot(server)
  await sw.open()
  await sw.open()

  // 200 이지만 허브 파일을 부르지 않는 HTML — 받아 두면 다음부터 그 화면만 뜨고, 강력 새로고침 전에는 풀리지 않는다
  server.captive = true
  assert.deepEqual(await sw.open(), { shown: 'D1', white: false }) // 뒤에서 받은 것은 버린다
  server.captive = false
  assert.deepEqual(await sw.open(), { shown: 'D1', white: false })
})

test('예전 방식이 남긴 캐시는 새 판이 켜질 때 지우고, 열려 있는 화면을 서버에서 다시 받게 한다', async () => {
  const caches = fakeCaches()
  await (await caches.open('shell')).put('/', new Response(htmlOf('OLD'), { headers: { 'content-type': 'text/html' } }))
  await (await caches.open('assets')).put(entry('OLD')[0], new Response('//'))
  const sw = boot({ deploy: 'D1', session: false, requests: [] }, caches)

  await sw.activate()
  assert.deepEqual([...caches.stores.keys()], [])
  assert.deepEqual(sw.navigated, [`${ORIGIN}/`])
  assert.deepEqual(await sw.open(), { shown: 'redirect', white: false })

  // 지울 것이 없으면(처음 설치 · 이미 옮긴 기기) 열려 있는 화면을 건드리지 않는다
  sw.navigated.length = 0
  await sw.activate()
  assert.deepEqual(sw.navigated, [])
})

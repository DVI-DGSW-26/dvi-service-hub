// lib/native.ts 의 사진 고르는 앱 가리기 · 고른 이미지 읽기 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { native } from './native.ts'

const g = globalThis as unknown as { Capacitor?: unknown; fetch: typeof fetch }

/** 앱이 페이지에 넣는 Capacitor 통로를 흉내 낸다 — answer 는 플러그인이 돌려줄 값 */
function app(plugins: string[], answer: object = {}) {
  const calls: unknown[] = []
  g.Capacitor = {
    PluginHeaders: plugins.map((name) => ({ name })),
    nativePromise: (plugin: string, method: string, options?: object) => (calls.push([plugin, method, options]), Promise.resolve(answer)),
    convertFileSrc: (path: string) => path.replace('content:/', 'https://hub.test/_capacitor_content_'),
  }
  return calls
}

/** fetch 를 잠시 바꿔 돌린다 */
async function withFetch(fake: (url: string) => Response, run: () => Promise<void>) {
  const real = g.fetch
  g.fetch = ((url: string) => Promise.resolve(fake(url))) as unknown as typeof fetch
  try {
    await run()
  } finally {
    g.fetch = real
  }
}

test('고를 앱 목록 — 웹 브라우저 · 1.4.0 · 1.5.0 은 빈 목록(input 하나)', async () => {
  g.Capacitor = undefined
  assert.deepEqual(await native.photoSources(), [])
  app(['App', 'Haptics'])
  assert.deepEqual(await native.photoSources(), [])
  // 1.5.0 은 gallery 를 모른다
  app(['PhotoPicker'], { googlePhotos: true })
  assert.deepEqual(await native.photoSources(), [])
  app(['PhotoPicker'], { gallery: true, googlePhotos: true })
  assert.deepEqual(await native.photoSources(), ['gallery', 'googlePhotos'])
  app(['PhotoPicker'], { gallery: false, googlePhotos: true })
  assert.deepEqual(await native.photoSources(), ['googlePhotos'])
  app(['PhotoPicker'], { gallery: true, googlePhotos: false })
  assert.deepEqual(await native.photoSources(), ['gallery'])
  app(['PhotoPicker'], { gallery: false, googlePhotos: false })
  assert.deepEqual(await native.photoSources(), [])
})

test('닫으면 null, 고르면 허브 주소로 바꿔 읽은 File', async () => {
  app(['PhotoPicker'])
  assert.equal(await native.pickPhoto('gallery'), null)

  const calls = app(['PhotoPicker'], { uri: 'content://media/picker/1' })
  let asked = ''
  await withFetch(
    (url) => ((asked = url), new Response(new Blob(['x'], { type: 'image/jpeg' }))),
    async () => {
      const file = await native.pickPhoto('googlePhotos')
      assert.deepEqual(calls, [['PhotoPicker', 'pick', { from: 'googlePhotos' }]])
      assert.equal(asked, 'https://hub.test/_capacitor_content_/media/picker/1')
      assert.ok(file instanceof File)
      assert.equal(file.type, 'image/jpeg')
    },
  )
})

test('읽지 못하면 거절한다', async () => {
  app(['PhotoPicker'], { uri: 'content://media/picker/2' })
  await withFetch(
    () => new Response('', { status: 404 }),
    () => assert.rejects(native.pickPhoto('gallery')),
  )
})

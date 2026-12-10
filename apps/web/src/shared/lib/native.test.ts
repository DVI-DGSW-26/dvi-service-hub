// lib/native.ts 의 사진 고르기 플러그인 가리기 · 고른 이미지 읽기 — pnpm test

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { native } from './native.ts'

const g = globalThis as unknown as { Capacitor?: unknown; fetch: typeof fetch }

/** 앱이 페이지에 넣는 Capacitor 통로를 흉내 낸다 — pick 은 PhotoPicker.pick 이 돌려줄 값 */
function app(plugins: string[], pick: { uri?: string } = {}) {
  const calls: unknown[] = []
  g.Capacitor = {
    PluginHeaders: plugins.map((name) => ({ name })),
    nativePromise: (plugin: string, method: string, options?: object) => (calls.push([plugin, method, options]), Promise.resolve(pick)),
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

test('웹 브라우저 · PhotoPicker 가 없는 옛 앱에서는 두 갈래를 쓰지 않는다', () => {
  g.Capacitor = undefined
  assert.equal(native.hasPhotoPicker(), false)
  app(['App', 'Haptics'])
  assert.equal(native.hasPhotoPicker(), false)
  app(['App', 'PhotoPicker'])
  assert.equal(native.hasPhotoPicker(), true)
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

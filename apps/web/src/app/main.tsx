import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './ErrorScreen'
import { hubReachable } from './hubReachable'
import { I18nProvider, ko } from '@/shared/i18n'
import { applySavedPrefs } from '@/features/theme'
import { keepSessionAlive, queryClient } from '@/shared/api'
import { preloadFonts } from '@/shared/lib'
import './styles.css'

// 개발 서버에서만 — 캐시 · 요청 상태를 화면 구석의 꽃 단추로 들여다본다. 운영 빌드에는 들어가지 않는다
const QueryDevtools = import.meta.env.DEV
  ? lazy(() => import('@tanstack/react-query-devtools').then((m) => ({ default: m.ReactQueryDevtools })))
  : null

// 옛 운영 주소(Vercel 기본 주소)에서 sw.js 가 받아 둔 화면으로 뜬 것 — 회사 도메인으로 옮긴다. 서버로 오는 이동은 middleware.ts 가 옮긴다
if (location.hostname === 'dvi-service-hub.vercel.app') {
  location.replace('https://service-hub.dvi-ind.com' + location.pathname + location.search + location.hash)
}

// 뒤로 가기가 bfcache(멈춰 둔 화면)에서 되살린 것 — 그사이 로그아웃했으면 로그인 없이 메인 화면이 다시 보인다. 새로 불러 서버(middleware)를 거친다.
// 로그인 중이면 받아 둔 화면(sw.js)으로 바로 다시 뜬다. bfcache 가 없는 브라우저 · 화면에서 늘 하던 것과 같다
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})

applySavedPrefs()

// 시트 · 모달 글자의 글꼴 조각을 한가할 때 미리 받는다 — 처음 여는 시트가 올라오는 도중 줄 높이가 바뀌어 들썩이지 않게(shared/lib/lazy.ts)
preloadFonts(JSON.stringify(ko))

// 앱 껍데기 캐시(public/sw.js) — 배포본에서만. 개발 서버는 /assets 가 없고 고친 것이 바로 보여야 한다
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')

// 로그인 세션(10분)을 끝나기 전에 늘린다 — 배포본에서만. 목업 · 개발 서버에는 로그인 함수가 없다
if (import.meta.env.PROD && !import.meta.env.VITE_MOCK) keepSessionAlive()

// 새 배포 뒤 첫 실행은 받아 둔 옛 껍데기로 떠서, 아직 안 연 지연 로딩 화면(지난 해시 파일)이 서버에 없어 못 연다 — 한 번 새로 고친다.
// sw.js 가 새 index.html 을 아직 못 받았을 수 있어, 받아 둔 것을 비우고 서버 것으로 뜨게 한다. 10초 안에 또 나면 그냥 둔다(계속 새로 고치지 않게).
// 첫 화면 파일(index.html 이 바로 부르는 것)을 못 받은 경우는 이 코드가 뜨기 전이라 index.html 의 인라인 스크립트가 맡는다 — reloadedAt 을 같이 쓴다
window.addEventListener('vite:preloadError', (e) => {
  // 오프라인이라 못 받은 것 — 파일이 서버에 없는 게 아니다. 비우고 새로 고치면 받아 둔 화면까지 잃어 아무것도 못 띄운다
  if (!navigator.onLine) return
  try {
    if (Date.now() - Number(sessionStorage.getItem('reloadedAt') ?? 0) < 10_000) return
    sessionStorage.setItem('reloadedAt', String(Date.now()))
  } catch {
    return
  }
  e.preventDefault()
  // onLine 이어도 서버에 닿지 못할 수 있다 — 그때 비우면 받아 둔 화면까지 잃는다. 닿을 때만 비우고 새로 고친다.
  // 닿지 못하면 그대로 두어 그 화면만 오류 안내(ErrorBoundary)로 끝나고 받아 둔 것은 남는다
  void hubReachable().then(async (ok) => {
    if (!ok) return
    // 이 주소의 캐시는 public/sw.js 가 만든 것뿐이다 — 판마다 이름이 달라 모두 비운다
    if ('caches' in window) await caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n)))).catch(() => undefined)
    location.reload()
  })
})

// pnpm dev:mock · Vercel preview — 서버 없이 가짜 API 로 연다. production 빌드에서는 VITE_MOCK 이 false 라 이 import 가 통째로 빠진다
async function prepare() {
  if (!import.meta.env.VITE_MOCK) return
  const [{ installMockApi }, { mockWidgets }, { WIDGETS }] = await Promise.all([
    import('@/mocks/server'),
    import('@/mocks/widgets'),
    import('@/features/home'),
  ])
  installMockApi()
  WIDGETS.push(...mockWidgets)
}

void prepare().then(render)

function render() {
  const root = document.getElementById('root')
  if (!root) throw new Error('#root 가 없습니다')
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <I18nProvider>
            <App />
          </I18nProvider>
          {QueryDevtools && (
            <Suspense>
              <QueryDevtools buttonPosition="bottom-left" />
            </Suspense>
          )}
        </QueryClientProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}

import type { CapacitorConfig } from '@capacitor/cli'

// 앱은 배포된 허브를 그대로 띄우는 껍데기다 — 로그인 쿠키 · /api/auth · /api/hub 가 Vercel 주소에서만 돌아서
// 웹 빌드를 앱에 넣지 않는다. 웹을 배포하면 앱도 바로 바뀐다.
const config: CapacitorConfig = {
  appId: 'com.dviind.servicehub',
  appName: 'DVI 서비스 허브',
  webDir: 'www',
  server: {
    url: 'https://service-hub.dvi-ind.com',
    // 로그인은 Custom Tab(AppLogin)에서 한다. 통합 로그인 주소(api.dvi-ind.com/dauth/)는 AppLogin 이 가로채지 않은 이동이 앱 안에 머물게 둔다 —
    // 다른 주소(다른 서비스 링크, 같은 호스트의 Debrief 포함)는 AppLogin 이 그 앱 · Custom Tab 으로 연다
    allowNavigation: ['api.dvi-ind.com'],
    // 허브를 열지 못하면(오프라인 · 화면 주소의 4xx · 5xx) WebView 기본 오류 대신 www/index.html — 다시 시도 버튼이 있다
    errorPath: 'index.html',
  },
  android: {
    // 허브는 Tailwind 4(oklch · @layer 등, Chrome 111+)라 그 아래 WebView 에서는 화면이 깨진다. 기본값 60 대신 111 —
    // 낮으면 Capacitor 가 허브 대신 errorPath(www/index.html)를 띄운다. 그 화면 색은 hex 라 낮은 WebView 에서도 보인다
    minWebViewVersion: 111,
  },
  plugins: {
    // 허브가 첫 화면을 그리면 웹(useAppStart)이 내린다 — 그 전에 빈 WebView 가 보이지 않게.
    // 웹이 못 부르는 경우(통합 로그인 화면 · 연결 실패)를 위해 이만큼(ms) 지나면 저절로 내린다
    SplashScreen: { launchAutoHide: true, launchShowDuration: 2000 },
    // 바 뒤로 그리기 · 바 높이 넘기기는 앱의 EdgeToEdge 가 한다 — Capacitor 는 WebView 140 아래에서 창에 여백을 주는데 그 여백이 사라져 상단 바가 상태 표시줄과 겹쳤다
    SystemBars: { insetsHandling: 'disable' },
  },
}

export default config

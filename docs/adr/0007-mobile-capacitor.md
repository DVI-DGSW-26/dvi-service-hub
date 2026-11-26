# ADR 0007. 휴대폰 앱은 배포된 허브를 띄우는 Capacitor 껍데기로 — apps/mobile

- 상태: 채택 (Android 만, iOS 는 나중에)
- 날짜: 2026-11-20
- 관련: ADR 0006(Expo — 이 결정으로 대체), ADR 0003(모노레포)

## 맥락

앱으로 깔리기만 하면 된다(PWA 는 아님). RN 으로 화면을 다시 만들면 웹과 앱 두 벌을 맞춰야 하고, ADR 0006 은 앱이 웹과 다른 UI 가
되어 지웠다. 웹은 이미 좁은 화면 레이아웃 · safe-area 를 갖췄다.

## 결정

- **Capacitor 8** 로 `apps/mobile` 을 만들고, `server.url` 로 **배포된 허브(`https://service-hub.dvi-ind.com`)를 그대로 띄운다**.
  웹 빌드를 앱에 넣지 않는다 — 로그인 쿠키 · `/api/auth` Edge 함수 · `/api/hub` rewrite 가 Vercel 주소에서만 돈다.
  `www/` 는 Capacitor 가 요구하는 자리일 뿐이다.
- 로그인은 **Custom Tab(Chrome)** 에서 한다(2026-11-26, `AppLogin`). Google 은 WebView 의 Google 로그인을 막는다(앱에서 `400 invalid_request`) —
  서버 설정으로 풀 수 없다. 앱은 `/api/auth/login` 으로 가는 이동을 가로채 `?app=<challenge>` 를 붙여 Custom Tab 으로 열고, callback 은 쿠키를
  Chrome 에 심지 않고 암호화한 60초짜리 티켓으로 `com.dviind.servicehub://auth` 에 넘긴다. 앱은 티켓과 verifier 를 WebView 로 `/api/auth/app` 에
  POST 해 쿠키를 받는다(`lib/session.ts` 의 `sealTicket`). 앱 주소는 다른 앱도 가로챌 수 있어 verifier(앱만 안다)가 있어야 열린다.
  통합 로그인 세션이 Chrome 에 있어 계정 콘솔(`api.dvi-ind.com/.../account`)도 Custom Tab 으로 연다. Keycloak 설정은 바꾸지 않았다.
- `allowNavigation` 에는 `api.dvi-ind.com` 만 둔다 — 로그아웃(end_session, `id_token_hint`)을 앱 안에서 마친다. 나머지 주소는 시스템 브라우저로 열린다.
- 로그인 창을 닫고 돌아오면 허브 화면이 없을 때 앱의 `www/index.html#login`(로그인 안내)을 띄운다. 가로챈 이동을 Capacitor 가 오류로 보고
  오류 화면을 늦게 띄우므로 `AppLogin` 이 화면이 뜰 때마다 보고 덮는다.
- 상태 표시줄 · 아래 내비 바: 앱은 화면을 바 뒤까지 채우고(웹 `viewport-fit=cover`), 바 바탕에는 웹 배경이 비친다. 아이콘 색은 휴대폰 설정을
  따르므로 웹 `usePortalTheme` 이 테마가 바뀔 때마다 Capacitor 8 코어 `SystemBars.setStyle` 을 부른다. 웹에 `@capacitor/core` 를 넣지 않고
  앱이 페이지에 넣어 주는 `window.Capacitor.nativePromise` 로 부른다(웹 브라우저에서는 없어서 그냥 지나간다).
  WebView 140 아래에서는 Capacitor 가 바 뒤로 그리지 않고 창에 여백을 줘서 바 바탕이 창 색(휴대폰 설정)이 된다 — 그래서 웹이 앱의
  `HubTheme` 플러그인(`setBackground`)도 불러 창 색을 테마 색으로 칠한다. `SystemBars.setStyle` 이 부를 때마다(화면 설정이 바뀔 때도)
  창 색을 기본값으로 되돌리므로, 웹은 아이콘 색을 먼저 바꾸고 바탕을 칠하며, 플러그인은 화면 설정이 바뀌면 마지막 색을 다시 칠한다.
  2026-11-25 에뮬레이터(WebView 133)에서 새로고침 · 앱 다시 열기 · 휴대폰 다크 모드 바꾸기 모두 확인했다.
- WebView 는 쿠키를 늦게 디스크에 쓴다. 업데이트 · 시스템이 앱을 닫으면 방금 갱신한 refresh token 대신 이미 쓴 것이 남아 Keycloak 이 재사용으로
  보고 세션을 끊는다(2026-11-26 1.2.0 설치 직후 `Maximum allowed refresh token reuse exceeded`). `MainActivity.onPause` 와 업데이트 직전에 `flush` 한다.
- 네이티브 코드는 `MainActivity` 가 WebView 설정을 하나씩 부르기만 하고, 설정마다 자기 파일에 둔다(`AppLogin` · `HubThemePlugin` · `IntentLinks`).
- Android 뒤로 가기는 `@capacitor/app` 기본 동작(웹 기록 뒤로, 처음이면 앱 닫기) — 웹 코드는 손대지 않는다.
- Gradle 래퍼는 9.1 — Capacitor 템플릿의 8.14 는 JDK 25(지금 Android Studio 의 JBR)에서 돌지 않는다.

## 결과

- 웹을 배포하면 앱도 바로 바뀐다. 앱을 다시 내보내는 건 껍데기(설정 · 아이콘 · 플러그인)를 바꿀 때뿐이다.
- 앱 의존성을 바꾸면 `pnpm-lock.yaml` 이 바뀌어 Vercel `ignoreCommand` 가 웹도 다시 배포한다(해는 없다).
- 2026-11-20 확인: Keycloak 에 `https://dvi-service-hub.vercel.app/api/auth/callback` 을 등록한 뒤 앱 안에서 로그인 화면이 뜬다.
- Google 로 로그인: WebView 안에서는 Google 이 막았다(`400 invalid_request`) — 그래서 Custom Tab 으로 옮겼다(위 결정).
  Custom Tab 에서는 패스키 · 보안 키도 Chrome 이 처리해, WebView WebAuthn 설정(`Passkeys`)과 Google 버튼 자동 누르기 막기(`SkipAutoGoogle`)는 지웠다.
  `assetlinks.json` 요청도 필요 없다.

## 아직 안 한 것

- iOS(Mac · Xcode 필요, 사내 배포는 Apple Business Manager Custom App), 앱 아이콘 · 스플래시, 서명 · 배포 트랙.
- 앱 id 는 `com.dviind.servicehub`(회사 도메인을 뒤집은 것, Android 는 `-` 를 못 쓴다). 스토어에 올린 뒤에는 못 바꾼다.

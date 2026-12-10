# ADR 0008. 앱의 로그인은 WebView 가 아니라 Custom Tab 에서 하고, 쿠키는 티켓으로 넘긴다

- 상태: 채택
- 날짜: 2026-11-26
- 관련: ADR 0007(Capacitor 껍데기), `apps/mobile/.../AppLogin.java`, `apps/web/api/auth/*`, `apps/web/lib/session.ts`

## 맥락

앱(ADR 0007)은 배포된 허브를 WebView 로 띄운다. 처음에는 로그인도 그 WebView 안에서 했는데, 통합 로그인(Keycloak)의 'Google 로 로그인'을
누르면 Google 이 `400 invalid_request` 로 막았다.

이것은 버그가 아니라 Google 의 정책이다. Google OAuth 2.0 정책의 'Use secure browsers' 항목은 개발자가 제어하는 내장 브라우저(embedded
user-agent)로 인증 요청을 보내지 못하게 한다. 앱의 WebView 가 바로 그 내장 브라우저라서 Keycloak · Vercel 설정으로는 풀 수 없다.
Android 문서도 외부 로그인("Sign in with…")에는 Custom Tabs 를 쓰라고 한다.

문제는 허브가 WebView 안에서 돌고, 로그인 쿠키(`hub_session` 등)도 WebView 에 있어야 한다는 점이다. Custom Tab 은 Chrome 이라 쿠키 저장소가
WebView 와 다르다. Custom Tab 에서 로그인을 마치면 쿠키가 Chrome 에만 생기고 앱은 여전히 로그인되지 않는다.

## 결정

로그인만 Custom Tab 에서 하고, 끝난 로그인의 쿠키를 암호화한 짧은 티켓에 담아 앱으로 돌려보낸다. 앱은 그 티켓을 WebView 로 서버에 내서
WebView 가 쿠키를 받는다.

1. 허브가 로그인이 필요해 WebView 를 `/api/auth/login` 으로 보내면, `AppLogin` 이 그 이동을 가로챈다. 무작위 verifier 를 만들어 앱 안에만
   두고, 그 SHA-256 값(challenge)을 `?app=<challenge>` 로 붙여 Custom Tab 으로 연다.
2. `/api/auth/login` 은 평소처럼 Keycloak 로그인을 시작하고, challenge 를 서명한 임시 쿠키(`PendingLogin.app`)에 같이 담는다.
3. `/api/auth/callback` 은 challenge 가 있으면 Chrome 에 쿠키를 심지 않는다. 대신 쿠키 · 돌아갈 주소 · challenge 를 AES-GCM 으로 암호화한
   60초짜리 티켓(`sealTicket`)을 만들어 `com.dviind.servicehub://auth?ticket=` 으로 보낸다. Android 가 이 주소를 앱에 넘긴다.
4. `AppLogin` 은 티켓과 1번의 verifier 를 WebView 로 `/api/auth/app` 에 POST 한다. 서버는 verifier 의 SHA-256 이 티켓 속 challenge 와 같고
   만료 전일 때만(`openTicket`) WebView 에 쿠키를 심고 돌아갈 주소로 보낸다.

앱 주소(`com.dviind.servicehub://`)는 다른 앱도 같은 이름으로 가로챌 수 있다. 그래서 티켓만으로는 열리지 않게 하고, 로그인을 시작한 앱만 아는
verifier 를 함께 내야 열리게 했다(PKCE 와 같은 방식).

함께 정한 것:

- 계정 콘솔(`api.dvi-ind.com/.../account`, 설정의 로그인 수단)도 Custom Tab 으로 연다. 통합 로그인 세션이 Chrome 에 있기 때문이다.
- 로그아웃(end_session)은 WebView 안에서 마친다. 그래서 `allowNavigation` 에 `api.dvi-ind.com` 을 둔다(ADR 0007). 2026-12-02 에 바꿨다(아래 고침 2).
- 로그인 창을 닫고 돌아왔는데 허브 화면이 없으면 앱의 `www/index.html#login`(로그인 안내)을 띄운다.
- 기본 브라우저가 Custom Tab 을 지원하지 않으면 그 브라우저 전체 화면으로 열린다. 시스템 브라우저도 Google 정책이 허용하는 곳이라 로그인은 된다.
  브라우저가 아예 없으면 로그인할 수 없어 안내 화면만 띄운다.
- Keycloak 설정은 바꾸지 않았다. 등록된 redirect URI 는 웹과 같은 `/api/auth/callback` 이다.

## 검토한 대안

- **WebView 의 User-Agent 를 바꿔 Chrome 인 척하기**: 정책 위반이고, Google 이 다른 신호로도 내장 브라우저를 알아낸다. 언제 다시 막힐지 모른다.
- **네이티브 Google 로그인(Credential Manager · Google Sign-In SDK)**: Google 계정만 된다. 허브 로그인은 Keycloak 을 거치고 비밀번호 · 패스키 ·
  Google 등 여러 수단이 있어서, Keycloak 토큰 교환을 새로 설계해야 한다.
- **커스텀 주소 대신 App Links(`https://` 주소로 앱 열기)**: 다른 앱이 가로챌 수 없지만, `assetlinks.json` 과 도메인 검증이 필요하다. verifier 로
  가로채기를 막을 수 있어 커스텀 주소로 충분하다.
- **TWA(Trusted Web Activity)로 앱 전체를 Chrome 에서 띄우기**: 로그인 문제가 아예 없지만, 앱이 웹에 접근할 수 없어 시스템 바 색 · 앱 업데이트 같은
  네이티브 기능을 잃는다(ADR 0007).

## 결과

- 앱에서 Google 로그인이 된다. 패스키 · 보안 키도 Chrome 이 처리해서, WebView 용 WebAuthn 설정과 Google 버튼 자동 누르기 막기는 지웠다.
- 티켓은 서버에 저장하지 않는다. 그래서 60초 안에는 같은 티켓을 다시 낼 수 있지만, verifier 가 앱 안에만 있어 남이 쓰지는 못한다(`lib/session.ts` 의 shortcut 주석).
- 이 흐름은 로컬에서 끝까지 확인할 수 없다. `/api/auth/*` 는 Vercel Edge 함수라 `pnpm dev` 에서 돌지 않고, Keycloak 에는 운영 · Vercel 주소의
  callback 만 등록되어 있다. 로컬 앱 확인은 목업(`pnpm run:mock`)으로 화면만 보고, 로그인은 배포한 뒤 실기기 · 에뮬레이터에서 확인한다.
- 서버 쪽 티켓 검사는 `lib/appTicket.test.ts` 가 확인한다.

## 근거

- Google OAuth 2.0 Policies, Use secure browsers: https://developers.google.com/identity/protocols/oauth2/policies
- Google OAuth 2.0 for Mobile & Desktop Apps, `disallowed_useragent`: https://developers.google.com/identity/protocols/oauth2/native-app
- Android, Build web apps (WebView · Custom Tabs): https://developer.android.com/develop/ui/views/layout/webapps

## 고침 (2026-12-02): 티켓은 App Link 로 돌려보낸다

'verifier 가 있어 앱 주소로 충분하다'는 판단은 틀렸다. verifier 는 남의 티켓을 가로챈 앱을 막지만, 다른 앱이 스스로 로그인을 시작하는 경우는 막지 못한다.
`com.dviind.servicehub://auth` 를 건 다른 앱이 자기 challenge 로 `/api/auth/login?app=` 을 Custom Tab 에서 열면, Chrome 에 통합 로그인 세션이 있는
사람은 화면 없이 로그인이 끝나고 티켓이 그 앱으로 간다. 그 앱은 자기 verifier 를 알아 티켓을 열 수 있다.

그래서 새 앱은 `?link=1` 을 붙여 로그인을 시작하고, callback 은 티켓을 `https://service-hub.dvi-ind.com/api/auth/return?ticket=`(App Link)으로 보낸다.

- 앱의 이 주소 intent-filter 는 `autoVerify` 다. Android 는 `/.well-known/assetlinks.json` 에 적힌 서명(배포 키 `~/.dvi-keys/dvi-service-hub.jks` 의
  SHA-256)과 앱의 서명이 같을 때만 이 주소를 앱에 넘긴다. 다른 앱은 이 주소를 받을 수 없다. middleware 는 이 파일을 로그인 없이 내준다.
- Chrome 이 앱을 열지 않으면(화면 없이 이어진 리다이렉트, 앱이 아직 확인 전) 그 주소가 Custom Tab 에 뜬다. `api/auth/return.ts` 가 '앱으로 돌아가기'
  버튼을 보이고, 버튼은 `intent:` 주소라 이 패키지에만 간다. 앱이 없으면 앱 받기(`/app/`)로 간다.
- 디버그 서명 앱은 확인을 통과하지 못해 늘 이 버튼 화면을 거친다.

### 옛 길(앱 주소)을 막았다 (2026-12-09)

앱 주소로 티켓을 받는 배포판은 없었다. 1.2.0 에는 Custom Tab 로그인이 없고, 그것이 처음 들어간 1.3.0 부터 앱이 `link=1` 을 붙인다.
그래서 서버에서 `APP_RETURN` 을 지우고 `link` 없는 앱 로그인은 `/api/auth/login` 에서 오류 화면으로 막는다. callback 은 앱 로그인이면 늘 App Link 로 보낸다.
앱의 옛 intent-filter 와 `AppLogin` 의 앱 주소 분기는 다음 앱 릴리스에서 빠진다.

## 고침 2 (2026-12-02): 로그아웃도 Custom Tab 에서 한다

로그아웃을 WebView 안에서 마치면 허브 쿠키만 지워진다. 통합 로그인 세션(Keycloak 쿠키)은 로그인을 한 Chrome(Custom Tab)에 남아,
다음 로그인 버튼에서 화면 없이 다시 로그인된다. 같은 휴대폰을 다른 사람에게 넘기면 그 사람이 앞사람으로 들어간다.

- 앱(AppLogin)은 `/api/auth/logout` 이 보낸 end_session 이동을 가로채 WebView 쿠키를 모두 지우고 로그인 안내를 띄운 뒤,
  같은 주소에 `state=app-logout` 을 붙여 Custom Tab 에서 연다. id_token_hint 가 실려 있어 Keycloak 은 묻지 않고 Chrome 의 세션을 끝낸다.
- Keycloak 은 등록된 돌아갈 주소(허브의 `/`, 정확히 같아야 해서 쿼리를 붙일 수 없다)에 state 만 붙여 보낸다.
  middleware 는 `/?state=app-logout` 을 로그인 검사 전에 `/api/auth/return?logout=1`(App Link)로 보낸다. 로그인 검사로 가면 다시 로그인되기 때문이다.
- App Link 가 앱을 열지 못하면 `api/auth/return.ts` 가 '로그아웃했어요' 와 '앱으로 돌아가기' 버튼을 보인다. 닫아도 앱은 이미 로그인 안내 화면이다.
- 웹 브라우저의 로그아웃은 그대로다. 웹은 state 를 붙이지 않는다.
- `allowNavigation` 의 `api.dvi-ind.com` 은 이번에는 남긴다. 로그인 · 로그아웃 · 계정 콘솔은 AppLogin 이 먼저 가로채 쓰이지 않지만, 지우는 것은 다른 이동을 따로 확인한 뒤에 한다.

## 고침 3 (2026-12-10): 로그아웃은 서버에서 끝내고, 앱은 Custom Tab 을 열지 않는다

고침 2 뒤에도 앱에서 로그아웃하면 Custom Tab(Chrome)이 떠서, 사용자에게는 앱이 웹 페이지로 나가는 것으로 보였다.
App Link 가 앱을 열지 못하면(확인 전 · 디버그 서명) 그 Custom Tab 에 '로그아웃했어요' 화면까지 남았다.
웹 브라우저에서는 로그아웃해 돌아온 `/` 를 `public/sw.js` 가 받아 둔 화면으로 내줘, 로그인 없이 메인 화면이 그려졌다.

- 통합 로그인 세션은 서버가 끝낸다. `/api/auth/logout` 은 `/api/auth/refresh?logout=1` 로 넘기고(refresh token 쿠키 `hub_rt` 는 그 경로에만 실린다),
  거기서 Keycloak 로그아웃 주소에 refresh token 을 POST 한다(브라우저 없이 부르는 로그아웃, `lib/keycloak.ts` 의 `endSession`).
  그 세션에 묶인 모든 곳이 같이 끝나, Chrome 에 남은 Keycloak 쿠키도 다음 로그인에서 다시 쓰이지 않는다. 고침 2 가 막으려던 일(다음 사람이 앞사람으로 로그인)은 그대로 막힌다.
- 브라우저(앱의 WebView)는 Keycloak 으로 가지 않고 허브 `/` 로 돌아온다. 그래서 앱의 end_session 가로채기(AppLogin)는 더 불리지 않는다.
  앱은 WebView 안에서 허브가 보이는 '로그인이 필요해요' 안내에 머물고, 로그인 버튼을 누를 때 처음으로 Custom Tab 을 연다. 앱(네이티브)은 고치지 않았다.
- 허브 쿠키는 지우고 `hub_session` 자리에 로그아웃 표시(`out`, 1년)를 남긴다. middleware 는 이 표시가 있으면 세션 갱신 · 통합 로그인으로 보내지 않고
  안내를 보인다. 세션(10분)이 끝났을 뿐인 사람은 표시가 없어 전처럼 조용히 갱신된다. 어느 로그인이든 `hub_session` 을 새로 심어 표시는 저절로 사라진다.
- `public/sw.js` 는 `/api/auth/logout` 이동에서 받아 둔 index.html 을 버린다. 로그아웃한 뒤에는 받아 둔 화면이 없어 늘 서버(안내)로 간다.
- Keycloak 에 닿지 못하거나 받지 않아도 허브에서는 로그아웃한다(로그 `logout` 의 `sso`). 이때 통합 로그인 세션은 남는다.
  화면의 갱신과 같은 순간에 누르면 막 바뀐 refresh token 이라 Keycloak 이 받지 않을 수 있다(`sso: rejected`). 잦으면 id_token_hint 로 브라우저 로그아웃을 더한다.

## 고침 4 (2026-12-10): 고침 3 의 빈틈을 막고 남은 길을 지운다

교차 리뷰에서 나온 것이다.

- 로그아웃한 뒤의 로그인은 Keycloak 에 `prompt=login` 을 넣어 비밀번호를 다시 묻는다(`api/auth/login.ts`). Keycloak 이 로그아웃을 받지 못하면
  (rejected · unreachable · refresh token 없음) 통합 로그인 세션이 남아, 안내 화면의 '로그인'이 화면 없이 바로 들어갔다.
  웹은 `hub_session` 의 로그아웃 표시로 안다. 앱은 로그인을 Custom Tab(Chrome)에서 해 WebView 의 표시가 실려 가지 않으므로, 안내 화면 버튼이 `prompt=login` 을 실어 온다(middleware, AppLogin 은 쿼리를 그대로 넘긴다).
- Keycloak 로그아웃 POST 는 3초에 끊는다. 답하지 않으면 Edge 함수 제한 시간에 걸려 로그아웃 자체가 되지 않았다.
- 로그아웃할 때 열려 있던 다른 탭은 세션 갱신이 `401 reason: signed_out` 으로 거절되고, 통합 로그인 대신 안내(`/`)로 간다(`src/shared/api/session.ts`).
  갱신은 로그아웃 표시가 있으면 refresh token 이 남아 있어도 늘리지 않는다.
- `public/sw.js` 는 로그아웃의 두 이동(`/api/auth/logout` · `/api/auth/refresh?logout=1`) 모두에서 서버 응답을 받은 뒤에 받아 둔 화면을 버린다.
  쿠키가 바뀌기 전에 버리면 그 사이 다른 탭이 살아 있는 쿠키로 다시 받아 둘 수 있었다.
- 뒤로 가기가 bfcache 에서 되살린 화면은 새로 불러온다(`src/app/main.tsx`). 로그아웃했으면 안내가 뜬다.
- 지운 것: `state=app-logout`(middleware · `lib/session.ts` 의 `APP_LOGOUT_STATE` · `api/auth/return.ts` 의 `logout=1`), AppLogin 의 end_session 가로채기와
  `logout=1` App Link 처리, `hub_idt` 를 심는 것. `hub_idt` 는 전에 심은 것이 남아 있어 로그아웃에서 지우는 목록에는 둔다.
  옛 앱(1.4 · 1.5.0)은 그 길을 가진 채지만, 서버가 더는 end_session 으로 보내지 않아 불리지 않는다. 배포하는 그 순간 Custom Tab 에서 로그아웃을 마치던 사람만
  Chrome 에 Keycloak 로그인 화면이 남을 수 있다.
- 남은 위험: 다른 탭의 갱신 요청이 로그아웃 직전에 떠나 직후에 돌아오면, 그 응답의 새 `hub_session` 이 로그아웃 표시를 덮어 로그아웃이 풀린다. 서버에 상태를 두지 않는 한 막을 수 없어 두었다.

## 고침 5 (2026-12-10): api.dvi-ind.com 은 통합 로그인 경로(/dauth/)만 앱 안에 둔다

AppLogin 은 `api.dvi-ind.com` 을 호스트째 바깥 링크에서 빼, 같은 호스트의 Debrief(`api.dvi-ind.com/debrief/`)가 허브 WebView 안에서 열려 허브 화면을 덮었다.
다른 서비스는 그 앱 · Custom Tab 으로 열리는데 이것만 달랐다. 이제 빼는 것은 `/dauth/`(Keycloak) 경로뿐이고, 나머지는 다른 바깥 주소와 같이
`IntentLinks.openInApp` → Custom Tab 으로 연다.

WebView 가 `api.dvi-ind.com` 으로 하는 페이지 이동은 이렇다(코드 · 설정에서 찾았다).
- 로그인: 화면은 허브의 `/api/auth/login` 으로 가고 AppLogin 이 그것을 가로채 Custom Tab 으로 연다. Keycloak(`/dauth/.../auth`)으로의 이동은 Custom Tab 안에서만 일어난다.
- 계정 콘솔(`/dauth/realms/dvi/account/...`, `src/features/account/lib/account.ts`): AppLogin 의 `/account` 분기가 먼저 Custom Tab 으로 연다.
- 로그아웃: 고침 3 부터 서버가 끝내 WebView 는 Keycloak 으로 가지 않는다.
- 허브 서버(`/hub/*`)와 switcher.js(`/static/switcher/`)는 vercel.json rewrites 로 허브 주소에서 부르는 fetch · script 다. 페이지 이동이 아니라 AppLogin 을 거치지 않는다.
- Debrief(`/debrief/`, `src/features/systems/lib/services.ts`): 서비스 링크(target=_blank)다. Capacitor 는 새 창을 만들지 않아 같은 WebView 의 이동이 되고, 여기서 바깥 링크로 간다.

`allowNavigation` 의 `api.dvi-ind.com` 은 남긴다. `/dauth/` 로 가는 이동이 생기면(예상하지 못한 Keycloak 화면) 전처럼 앱 안에 머문다.
옛 앱(1.4 · 1.5.0)은 이 분기가 APK 안에 있어 그대로다. Debrief 는 1.5.1 부터 바깥에서 열린다.


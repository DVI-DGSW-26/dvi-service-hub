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
- 로그인은 **Custom Tab(Chrome)** 에서 하고, 끝난 로그인의 쿠키는 티켓으로 WebView 에 넘긴다(2026-11-26, `AppLogin`). Google 이 WebView 의
  Google 로그인을 정책으로 막기 때문이다. 흐름 · 보안 · 검토한 대안은 ADR 0008 에 있다.
- `allowNavigation` 에는 `api.dvi-ind.com` 만 둔다 — 그중 통합 로그인 경로(`/dauth/`)만 AppLogin 이 가로채지 않은 이동을 앱 안에 둔다. 같은 호스트의 다른 경로(Debrief 등)와 나머지 주소는 그 앱 · Custom Tab 으로 열린다. 로그아웃은 허브가 서버에서 끝내 WebView 가 end_session 으로 가지 않는다(2026-12-10, ADR 0008 고침 3 · 5).
- 로그인 창을 닫고 돌아오면 허브 화면이 없을 때 앱의 `www/index.html#login`(로그인 안내)을 띄운다. 가로챈 이동을 Capacitor 가 오류로 보고
  오류 화면을 늦게 띄우므로 `AppLogin` 이 화면이 뜰 때마다 보고 덮는다.
- 상태 표시줄 · 아래 내비 바: 앱은 WebView 판과 상관없이 화면을 늘 바 뒤까지 채우고(웹 `viewport-fit=cover`), 바 바탕에는 웹 배경이 비친다.
  바 높이는 앱의 `EdgeToEdge` 가 CSS 변수 `--safe-area-inset-top · right · bottom · left` 로 `<html>` 에 넣고(바가 바뀔 때와 문서가 바뀔 때마다),
  웹은 그 값을 먼저 쓰고 없을 때만(웹 브라우저) `env(safe-area-inset-*)` 를 쓴다(`styles/base.css` 의 `--safe-*`). 키보드가 뜨면 앱이
  그 높이만큼 창 아래를 비우고 아래 값은 0 이 된다. 가로 화면의 옆 내비 바 · 카메라 구멍(좌우)도 바 뒤까지 그리고
  그 너비를 좌우 값으로 넘긴다 — 웹은 본문(body)과 화면에 붙는 바 · 모달을 그만큼 비킨다. 예전에는 앱이 창 좌우를 비워 그 띠가 허브 바탕과 다른 색으로 보였고, 새로 고침 뒤 비움이 풀리기도 했다(2026-12-11). Capacitor `SystemBars` 의 바 처리는 `insetsHandling: 'disable'` 로 끈다.
  예전에는 Capacitor 에 맡겼다. Capacitor 는 WebView 140 아래에서 바 뒤로 그리지 않고 창에 여백을 줬는데, 2026-12-03 에뮬레이터(WebView 133)에서
  그 여백이 사라져 WebView 가 2205 에서 2400px 로 커지고 상단 바가 상태 표시줄과 겹쳤다(그때 `env()` 와 변수 둘 다 0). 새로 고침 뒤에는
  여백이 있는데도 `env(safe-area-inset-top)` 에 카메라 구멍 높이(51px)가 잡혀 상단 바 위에 빈 띠가 생겼다. 여백이 사라진 순서는 다시 만들지
  못했고, 여백을 아예 쓰지 않는 쪽으로 바꿨다. 140 이상에서 Capacitor 가 하던 것(바 뒤로 그리기, 시스템 바 · 카메라 구멍 높이를 변수로,
  키보드가 뜨면 창 아래만 비우고 아래 값 0)과 같은 일을 모든 판에서 한다.
  아이콘 색은 휴대폰 설정을 따르므로 웹 `usePortalTheme` 이 테마가 바뀔 때마다 Capacitor 8 코어 `SystemBars.setStyle` 을 부른다. 웹에
  `@capacitor/core` 를 넣지 않고 앱이 페이지에 넣어 주는 `window.Capacitor.nativePromise` 로 부른다(웹 브라우저에서는 없어서 그냥 지나간다).
  웹은 앱의 `HubTheme` 플러그인(`setBackground`)도 불러 창 색을 테마 색으로 칠한다 — 허브가 그려지기 전과 예전 앱(창 여백)의 바 바탕이다.
  `SystemBars.setStyle` 이 부를 때마다(화면 설정이 바뀔 때도) 창 색을 기본값으로 되돌리므로, 웹은 아이콘 색을 먼저 바꾸고 바탕을 칠하며,
  플러그인은 화면 설정이 바뀌면 마지막 색을 다시 칠한다.
  2026-12-04 에뮬레이터(WebView 133)에서 처음 열기 · JS 새로 고침 · 당겨서 새로 고침 · 앱 다시 열기 · 휴대폰 다크 모드 · 키보드 · 가로 화면 ·
  3버튼 내비게이션 모두 확인했다. WebView 140 이상 기기에서는 아직 확인하지 못했다.
- WebView 는 쿠키를 늦게 디스크에 쓴다. 업데이트 · 시스템이 앱을 닫으면 방금 갱신한 refresh token 대신 이미 쓴 것이 남아 Keycloak 이 재사용으로
  보고 세션을 끊는다(2026-11-26 1.2.0 설치 직후 `Maximum allowed refresh token reuse exceeded`). `MainActivity.onPause` 와 업데이트 직전에 `flush` 한다.
- 네이티브 코드는 `MainActivity` 가 WebView 설정을 하나씩 부르기만 하고, 설정마다 자기 파일에 둔다(`AppLogin` · `EdgeToEdge` · `HubThemePlugin` · `IntentLinks`).
- Android 뒤로 가기는 `@capacitor/app` 기본 동작(웹 기록 뒤로, 처음이면 앱 닫기) — 웹 코드는 손대지 않는다.
- Gradle 래퍼는 9.1 — Capacitor 템플릿의 8.14 는 JDK 25(지금 Android Studio 의 JBR)에서 돌지 않는다.

## 결과

- 웹을 배포하면 앱도 바로 바뀐다. 앱을 다시 내보내는 건 껍데기(설정 · 아이콘 · 플러그인)를 바꿀 때뿐이다.
- 앱 의존성을 바꾸면 `pnpm-lock.yaml` 이 바뀌어 Vercel `ignoreCommand` 가 웹도 다시 배포한다(해는 없다).
- 2026-11-20 확인: Keycloak 에 `https://dvi-service-hub.vercel.app/api/auth/callback` 을 등록한 뒤 앱 안에서 로그인 화면이 뜬다.
- Google 로 로그인: WebView 안에서는 Google 이 막았다(`400 invalid_request`) — 그래서 Custom Tab 으로 옮겼다(위 결정).
  Custom Tab 에서는 패스키 · 보안 키도 Chrome 이 처리해, WebView WebAuthn 설정(`Passkeys`)과 Google 버튼 자동 누르기 막기(`SkipAutoGoogle`)는 지웠다.
  WebAuthn 때문에 `assetlinks.json` 을 둘 필요도 없다. 지금 있는 `assetlinks.json` 은 로그인 티켓을 받는 App Link 용이다(아래 약속 표).

## 웹 ↔ 앱 약속 (2026-12-02 정리)

웹과 앱은 따로 배포된다. 웹은 dev 에 올리면 바로 바뀌고, 앱은 새 APK 를 깔아야 바뀐다. 그래서 아래 이름 · 인자 · 주소는 한쪽만 바꾸면
깔린 앱과 맞지 않게 된다. 바꿀 때는 옛 앱이 새 웹에서, 새 앱이 옛 웹에서 어떻게 되는지 먼저 본다.

웹 쪽은 `apps/web/src/shared/lib/native.ts` 한 곳에서만 앱을 부른다. 웹 브라우저에는 `window.Capacitor` 가 없어 부르지 않는다(`inApp()`).

### 웹이 부르는 앱 기능

| 웹(`native.*`) | 앱 플러그인 · 메서드 | 인자 | 돌려주는 것 · 오류 | 앱 쪽 |
| --- | --- | --- | --- | --- |
| `hideSplash` | `SplashScreen.hide` | 없음 | 없음 | Capacitor 공식 플러그인 |
| `appInfo` | `App.getInfo` | 없음 | `{ build }` — versionCode. 앱 업데이트 알림이 releases.json 과 견준다 | `@capacitor/app` |
| `installApk` | `AppUpdate.install` | `{ url }` — 허브 주소의 APK 만 받는다 | 끝나면 앱이 다시 열린다. 오류 코드 `NO_PERMISSION`(설치 허용 꺼짐) · `CANCELLED`(확인 창에서 취소)는 웹이 조용히 넘기고, 코드 없는 실패는 '받지 못했어요' 를 보인다 | `AppUpdatePlugin.java` |
| `setBarStyle` | `SystemBars.setStyle` | `{ style: 'DARK' \| 'LIGHT' }` | 없음. 창 바탕을 기본색으로 되돌리므로 바탕은 그 뒤에 칠한다 | Capacitor 8 코어 |
| `setWindowBackground` | `HubTheme.setBackground` | `{ color: '#rrggbb' }` | 형식이 틀리면 거절 | `HubThemePlugin.java` |
| `vibrate` | `Haptics.vibrate` | `{ duration }` — ms | 없음. 1.4.0 부터 있다. 웹은 `hasHaptics()`(앱이 넣는 `Capacitor.PluginHeaders` 에 Haptics 가 있는지)로 가려 부르고, 없으면 `navigator.vibrate` 를 쓴다. 휴대폰의 터치 진동이 꺼져 있으면 울리지 않는다 | `@capacitor/haptics` |
| `photoSources` | `PhotoPicker.sources` | 없음 | `{ gallery, googlePhotos }` — 그 앱이 깔려 있는지. 갤러리는 휴대폰에 미리 깔린 앱(`FLAG_SYSTEM` · `FLAG_UPDATED_SYSTEM_APP`) 가운데 이미지 고르기를 받는 것이다. 표준 형태(`new Intent(ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI)`)로 먼저 찾고, 받는 앱이 없으면 `ACTION_PICK` + `image/*` 로 다시 찾는다. 삼성 갤러리(`com.sec.android.gallery3d`, PICK 이 없으면 GET_CONTENT, 이 대체 경로는 S26 실기기 확인 뒤 지운다) · 갤러리 앱(`CATEGORY_APP_GALLERY`) 차례로 고르고, Google 포토 · 사용자가 깐 앱 · 갤러리 앱이 아닌 미리 깔린 앱(DocumentsUI 같은 파일 관리자)은 치지 않는다('갤러리'를 눌렀는데 파일 관리자가 뜨지 않게)(Pixel 처럼 Google 포토뿐이면 false, 차례는 `PhotoPickerPluginTest`). 웹은 깔린 것만 목록으로 받는다. 목록은 '이미지 선택'을 누를 때 묻는다(그사이 깔거나 지웠을 수 있고, 미리 물어 두면 목록이 오기 전에 누른 탭이 input 을 열었다). 둘이면 시트로 묻고, 하나면 묻지 않고 그 앱을, 비면 `input type=file` 하나를 연다. 시트가 뜬 채 Esc 를 누르면 시트만 닫힌다. 웹 브라우저 · 1.4.0(`PluginHeaders` 에 PhotoPicker 없음) · 1.5.0(`gallery` 를 돌려주지 않음, 그 앱의 갤러리는 Google 포토 사진을 보이는 시스템 사진 고르기였다)은 빈 목록이라 input 하나다. `gallery` 는 1.5.1 부터 | `PhotoPickerPlugin.java` |
| `pickPhoto` | `PhotoPicker.pick` | `{ from: 'gallery' \| 'googlePhotos' }` — 갤러리 앱 · Google 포토의 고르기 화면 | 고르면 `{ uri }`(content 주소만), 닫으면(RESULT_CANCELED) `{}`. 주소는 data 에서, 없으면 ClipData 의 첫 항목에서 읽는다. 골랐는데 content 주소를 받지 못하면 오류 코드 `NO_IMAGE`. 그 앱이 없거나 여는 데 실패하면(ActivityNotFoundException · SecurityException) `NOT_INSTALLED`. 웹은 실패하면 같은 앱으로 다시 골라도 또 실패하니 다른 길로 안내한다 — 다른 쪽 앱이 있으면 '이미지를 가져오지 못했어요. Google 포토로 선택해 주세요.'(또는 '갤러리로'), 없으면 '… 다른 방법으로 선택해 주세요.' 와 함께 시스템 고르기(input)를 여는 '다른 방법으로 선택' 버튼을 둔다(같은 앱을 다시 열면 또 실패한다). 고른 그림은 원본 크기를 먼저 읽고 줄인 크기로 푼다(`createImageBitmap` 의 `resizeWidth` · `resizeHeight`, 2억 화소 사진도 1920px 로) — 풀 메모리가 없으면 '이미지가 너무 커서 열지 못했어요. …', 형식을 못 읽으면 '이미지 파일을 읽지 못했어요. …' 로 가른다. 고르는 동안 앱이 내려가 다시 시작되면 Capacitor 가 결과를 `App` 의 `appRestoredResult` 로 돌려준다 — 웹(`native.onRestoredPhoto`)이 고르던 그림(`portal-decor-picking`)에 넣고 위치 조정 · 편집을 다시 연다. 넣지 못하면(받지 못함 · 못 읽음 · 너무 큼 · 저장 공간 부족) 편집과 그 칸의 꾸미기 메뉴를 열어 까닭을 메뉴 안의 안내로 보인다(화면에 뜨는 알림 부품이 따로 없다). 웹 브라우저(PhotoPicker 없음)는 '이미지 선택'을 누르면 await 없이 바로 input 을 연다 — iPhone Safari 는 사용자 활성화가 await 뒤까지 이어지지 않는다. 웹은 `Capacitor.convertFileSrc` 주소(`/_capacitor_content_/…`)로 읽어 File 로 바꾼다. 고르는 앱의 이름(`gallery` · `googlePhotos`)은 플랫폼 중립이다 — iOS 를 만들면 `gallery` 가 iOS 사진(PHPicker)이고 화면 이름만 플랫폼에 맞춘다(구현은 아직 없다, 2026-12-10) | `PhotoPickerPlugin.java` |

### 앱이 페이지에 넣는 값

| 이름 | 누가 · 언제 | 약속 | 양쪽 이름 |
| --- | --- | --- | --- |
| `--safe-area-inset-top · right · bottom · left` | 앱이 `<html>` 의 style 에, 바가 바뀔 때와 문서가 바뀔 때마다 | 웹이 그 가장자리에서 비워 둘 CSS px. 새 앱은 늘 실제 바 높이(키보드가 뜨면 아래는 0), 예전 앱(Capacitor)은 창 여백을 줄 때 0 이다. 없으면 웹은 `env()` 를 쓴다 | `EdgeToEdge.java` · `styles/base.css` 의 `--safe-*` |

### 앱이 가로채거나 받는 주소

| 주소 | 누가 · 언제 | 약속 | 양쪽 이름 |
| --- | --- | --- | --- |
| `/api/auth/login` | 앱이 WebView 의 이동을 가로채 Custom Tab 으로 연다 | 앱이 `app=<challenge>`(verifier 의 S256, 43자) · `link=1` 을 붙인다. 허브는 App Link 로 티켓을 보낸다. `link=1` 이 없는 앱 로그인은 오류다(2026-12-09) | `AppLogin.shouldOverrideLoad` · `api/auth/login.ts` |
| `https://service-hub.dvi-ind.com/api/auth/return?ticket=` | 로그인을 마친 Custom Tab → 앱(App Link) | Android 가 `/.well-known/assetlinks.json` 의 패키지 이름 · 서명 지문으로 이 앱을 확인해야 앱이 받는다. 앱이 받지 못해 브라우저에 뜨면 허브가 앱으로 돌아가는 버튼을 보인다 | `AndroidManifest.xml`(autoVerify) · `lib/session.ts` 의 `APP_LINK` · `api/auth/return.ts` |
| `POST /api/auth/app` | 앱이 받은 티켓을 WebView 로 낸다 | 본문 `ticket=…&verifier=…`(form). 허브가 쿠키를 심고 원래 페이지로 보낸다. 티켓은 60초 | `AppLogin.handleOnNewIntent` · `api/auth/app.ts` |
| `/api/auth/logout` | 앱이 가로채지 않는다. WebView 안에서 허브가 마친다 | 허브가 refresh token 으로 통합 로그인 세션을 서버에서 끝내고(end_session 으로 브라우저를 보내지 않는다) WebView 에 '로그인이 필요해요' 안내를 보인다. 앱의 end_session 가로채기 · `state=app-logout` 은 1.5.1 에서 지웠다(2026-12-10, ADR 0008 고침 3 · 4) | `api/auth/logout.ts` · `api/auth/refresh.ts` · `middleware.ts` |
| `intent://` 링크 | 빠른 바로가기의 플로우 · Gmail 앱 열기 | 앱이 Chrome 처럼 연다. 앱이 없으면 `browser_fallback_url`(https 만)로 | `IntentLinks.java` |
| 다른 서비스의 https 링크 | 업무시스템 카드 · 줄 · 타일 등 허브 · 통합 로그인 밖 주소 | 그 주소를 맡은 앱(App Link 로 확인된 앱 · 설치된 PWA 의 WebAPK)이 있으면 그 앱으로(`FLAG_ACTIVITY_REQUIRE_NON_BROWSER`, Android 11 부터), 없으면 Custom Tab 으로. 웹은 아무것도 하지 않는다(2026-12-10) | `IntentLinks.openInApp` · `AppLogin.shouldOverrideLoad` |

서명 키를 바꾸면 `assetlinks.json` 의 지문도 같이 바꿔야 App Link 가 산다. 지문을 뽑는 법은 ADR 0008 에 있다.

## 공식 문서와 다른 점 (2026-11-26 확인)

Capacitor 설정 문서(https://capacitorjs.com/docs/config)는 `server.url` 과 `server.allowNavigation` 둘 다 "This is not intended for use in
production." 이라고 적는다. 원래 개발할 때 live reload 용이다. 원격 주소에서 플러그인(`window.Capacitor`)이 동작한다는 공식 설명도 없다.
Capacitor 가 권하는 운영 방식은 웹 빌드를 앱에 넣고, 웹만 바뀌면 live update(Appflow)로 바꾸는 것이다.

알고도 이 방식을 쓴다. 웹 빌드를 앱에 넣으면 로그인 쿠키 · `/api/auth` · `/api/hub` 가 다른 출처가 되어 인증을 새로 설계해야 하고,
웹을 배포해도 앱이 바로 바뀌지 않는다. TWA 는 앱이 웹에 접근하지 못해 시스템 바 색 · 앱 업데이트를 잃는다.
사내 Android 전용이고 Play 스토어 밖에서 배포하는(`/app/` APK 자가 업데이트) 지금은 이쪽이 싸다.

그 대신 다음을 지킨다.

- Capacitor 패키지는 정확한 버전으로 고정한다(`apps/mobile/package.json`). 원격 주소에서의 동작은 보장되지 않으니 버전을 올릴 때마다
  에뮬레이터에서 시스템 바 색(테마 바꾸기) · 앱 업데이트 알림 · 로그인 티켓(ADR 0008) · 스플래시 내리기를 다시 확인한다.
- 앱의 네이티브 통로는 허브 도메인의 모든 페이지에 열려 있다. 허브에 XSS 가 생기면 플러그인을 부를 수 있으므로, 플러그인은 받은 값을 믿지
  않는다. 예를 들어 `AppUpdatePlugin` 은 허브 주소의 APK 만 받고, Android 는 서명 키가 같은 APK 만 업데이트로 깐다.
- 허브를 열지 못하면 앱은 오류 화면(`errorPath`)만 보여 준다. Android 에서는 이 화면이 플러그인을 쓰지 못한다(Capacitor 문서).

다음 중 하나가 생기면 이 결정을 다시 본다: Play 스토어 배포(자가 업데이트 권한 `REQUEST_INSTALL_PACKAGES` 와 웹사이트를 감싼 앱 심사),
iOS, 오프라인에서도 써야 하는 기능, Capacitor 가 원격 주소의 플러그인을 막는 변경.

## 아직 안 한 것

- iOS(Mac · Xcode 필요, 사내 배포는 Apple Business Manager Custom App), 앱 아이콘 · 스플래시, 서명 · 배포 트랙.
- 앱 id 는 `com.dviind.servicehub`(회사 도메인을 뒤집은 것, Android 는 `-` 를 못 쓴다). 스토어에 올린 뒤에는 못 바꾼다.

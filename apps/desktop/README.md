# apps/desktop — Windows 데스크탑 껍데기 (실험)

배포된 허브(https://service-hub.dvi-ind.com)를 Tauri 2 창에 그대로 띄우는 앱이다. 휴대폰 앱(apps/mobile, ADR 0007)과 같은 모양으로,
웹 빌드를 앱에 넣지 않는다. 그래서 로그인 쿠키와 `/api/auth` 가 웹과 똑같이 돌고, 웹을 배포하면 앱 화면도 바로 바뀐다.
프론트엔드 빌드 단계와 npm 의존성은 없다. 앱 코드는 `src/main.rs` 한 파일이다.

## 하는 일

- 창 하나에 허브를 연다. 제목은 'DVI 서비스 허브', 아이콘은 웹의 `public/icons/icon-512.png` 에서 만들었고, 기본 크기는 1440×900 이다.
- 이미 떠 있을 때 다시 실행하면 새 창을 열지 않고 떠 있는 창을 앞으로 가져온다.
- 허브, 통합 로그인(`api.dvi-ind.com`), Google 로그인(`accounts.google.com`)만 앱 안에서 연다. 다른 주소(다른 서비스 링크)는 시스템 브라우저로 연다.
  허브가 새 창으로 여는 링크도 같은 규칙을 따른다.
- 허브 페이지는 앱의 네이티브 기능을 부를 수 없다. 원격 주소에 권한(capability)을 주지 않았다.

## 처음 한 번 준비

Rust 와 WebView2 가 있어야 한다. Tauri CLI 는 cargo 로 깐다.

```sh
cargo install tauri-cli --version "^2" --locked
```

## 실행과 빌드

이 폴더(`apps/desktop`)에서 실행한다.

- 개발 중에 띄워 보려면 `cargo tauri dev` 를 실행한다. 로컬 웹 서버가 아니라 배포된 허브가 뜬다.
- 설치 파일을 만들려면 `cargo tauri build` 를 실행한다. `target/release/bundle/nsis/` 에 `DVI 서비스 허브_<버전>_x64-setup.exe`(약 1.5MB)가 생긴다.
  사용자 폴더(`%LOCALAPPDATA%`)에 설치되어 관리자 권한이 필요 없다.
- 아이콘을 바꾸려면 `cargo tauri icon <png> -o icons` 를 실행한 뒤 Windows 에 쓰는 네 파일(`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`)만 남긴다.
- `cargo test` 는 앱 안에서 열 주소의 규칙을 확인한다.

설치 파일은 코드 서명을 하지 않았다. 내려받은 설치 파일을 실행하면 Windows SmartScreen 이 '알 수 없는 게시자' 경고를 띄울 수 있다.

## 로그인

로그인은 앱 창(WebView2) 안에서 끝난다. Android WebView 에서는 Google 이 로그인을 막아 Custom Tab 으로 뺐지만(ADR 0008),
WebView2 는 Edge 와 같은 User-Agent 를 써서 2026-12-03 에 Google 로그인 화면(이메일 입력)까지 막히지 않고 뜨는 것을 확인했다.
비밀번호를 넣고 끝까지 로그인하는 것은 실제 계정으로 아직 확인하지 않았다. 막히면 시스템 브라우저에서 로그인하고 티켓으로 돌아오는 방식으로 바꿔야 한다.

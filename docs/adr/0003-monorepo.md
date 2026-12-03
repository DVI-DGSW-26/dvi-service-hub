# ADR 0003. 웹 · 모바일을 pnpm 모노레포로 — apps/web · apps/mobile · packages/core

- 상태: 일부 되돌림 — 2026-11-20 packages/core 와 Expo 앱을 지웠다. 웹 src 를 37347fd 로 맞춰 web 이 core 를 안 쓰게 됐고, 앱도 없어 쓰는 곳이 없었다.
  같은 날 `apps/mobile` 은 배포된 허브를 띄우는 Capacitor 껍데기로 다시 만들기로 했다(ADR 0007). 그래서 지금 이 문서에서 살아 있는 결정은
  "apps/web · apps/mobile 두 앱을 pnpm 워크스페이스 하나로 묶는다" 뿐이다. 껍데기 앱은 웹 코드를 가져오지 않으므로 공용 패키지는 없다.
  web 과 앱이 실제로 같이 쓰는 코드가 생기면 그때 `packages/` 를 새로 만든다(지운 core 는 git 기록과 wip/mobile-login 에 있다)
- 날짜: 2026-11-19 (상태 고침 2026-12-02, 2026-12-03 다시 들임 — 맨 아래 절)
- 관련: ADR 0002(기능 모듈), Expo 문서 [Work with monorepos](https://docs.expo.dev/guides/monorepos/)

## 맥락

휴대폰 앱을 React Native(Expo)로 만든다. 웹(Vite + React)과 앱은 따로 빌드되지만 타입 · 서비스 목록 · 권한 규칙 ·
화면 문구는 같아야 한다. 저장소를 둘로 나누면 이것들을 두 번 고치게 되고, 한쪽만 고친 채 어긋나기 쉽다.

## 결정

```
apps/
  web/        Vite + React — 지금까지의 허브 화면 · Vercel Edge 함수(api/ · lib/ · middleware.ts) · switcher
  mobile/     Expo + React Native (Phase 4)
packages/
  core/       @dvi/core — 플랫폼을 모르는 순수 TS
```

- **pnpm workspace**(`pnpm-workspace.yaml` 의 `apps/*` · `packages/*`) 만 쓴다. Turborepo · Nx 같은 빌드 도구는 두지 않는다 —
  앱이 둘, 패키지가 하나라 `pnpm -r` 로 충분하다. 빌드가 느려지거나 캐시가 아쉬워지면 그때 Turborepo 를 얹는다.
- **`@dvi/core` 는 빌드하지 않고 TS 소스를 그대로 내보낸다**(`exports` 가 `./src/*.ts` 를 가리킨다). Vite · Metro · Vercel(esbuild) ·
  `node --test`(타입 지우기) 가 모두 .ts 를 직접 읽는다.
  - 진입점을 쪼갠다: `@dvi/core/types` · `/services` · `/access` · `/widget` · `/i18n`. 한 덩어리로 내보내면 Edge 함수가
    사전 JSON 까지 끌고 가고, Node 테스트가 JSON import 에서 깨진다.
  - core 안의 상대 경로는 `.ts` 까지 적는다(Node 가 확장자를 채우지 않는다).
  - React · React Native 를 가져오면 lint 에러다(`no-restricted-imports`). DOM · `Intl` 이외의 브라우저 API 도 쓰지 않는다.
- **처음 core 로 옮긴 것**: 공용 타입(`types`), 서비스 목록 · 권한(`services` · `access`), 위젯 크기 이름(`widget`),
  화면 문구 사전과 자리표시자 · 복수형(`i18n`). 사전 검사(ko/en 키 · 자리표시자 차이)는 개발 서버 콘솔 경고에서
  `pnpm test` 로 옮겼다 — 고친 사람이 콘솔을 안 봐도 걸린다.
- **API 호출 · TanStack Query 쿼리는 아직 옮기지 않는다.** 웹은 Vercel 이 붙여 주는 쿠키 세션(`/api/hub` rewrite)으로 서버를 부르고,
  앱은 같은 방식으로 로그인할 수 없다(쿠키 · 도메인이 다르다). 앱의 로그인 방식(OIDC + PKCE 토큰 등)이 정해지면
  `http` 를 주입받는 모양으로 `@dvi/core/api` 를 만든다.
- 명령은 루트에서: `pnpm dev` · `pnpm build`(웹), `pnpm check`(모든 패키지 typecheck · lint · test).

## 결과

아래는 2026-11-19 에 정한 그대로다. core 를 지운 뒤 달라진 점은 각 항목 끝에 '지금은' 으로 적었다.

- **Vercel 프로젝트 설정의 Root Directory 를 `apps/web` 으로 바꿔야 한다**(대시보드에서, 코드로는 못 바꾼다). Edge 함수는
  Root Directory 아래 `api/` 에 있어야 하고, 설치는 Vercel 이 저장소 루트의 pnpm 워크스페이스를 알아보고 루트에서 한다.
  "Root Directory 밖 파일 포함"(기본 켜짐)이 꺼져 있으면 `packages/core` 를 못 읽는다.
  지금은 `packages/core` 가 없어 이 설정에 기대는 코드는 없다. Root Directory 는 그대로 `apps/web` 이다.
- switcher 를 사내 서버에 올리는 스크립트(`~/DVI-proxy/scripts/publish-switcher.sh`, 저장소 밖)가 저장소 루트에서
  `vite build -c vite.switcher.config.ts` 를 부른다면 `apps/web` 에서 부르도록 고쳐야 한다.
- Edge 함수 `api/switcher/access.ts` 가 화면 코드 안쪽 파일을 바로 가져오던 예외(ADR 0002)가 사라졌다 — `@dvi/core/services` 를 쓴다.
  switcher 도 시스템 기능의 배럴 대신 core 를 바로 쓴다.
  지금은 core 가 없어 예외가 되살아났다. `api/switcher/access.ts` 는 다시 `src/features/systems/lib/services` 를 바로 가져오고,
  switcher 는 시스템 기능의 배럴을 쓴다. 규칙은 ADR 0002 의 4절을 따른다.
- 웹 lint 는 구조와 무관한 기존 지적 315건이 남아 있다(ADR 0002). Phase 마다 이 수가 늘지 않는지 본다. core 는 0건이다.
  지금은 2026-11-20 에 0건으로 만들었다(ADR 0002 의 결과 절). 검사는 push 전에 사람이 `pnpm check` 로 돌린다.

## 검토한 다른 길

- **웹을 저장소 루트에 두고 `apps/mobile` 만 더하기** — Vercel 설정을 안 바꿔도 되지만, 루트 package.json 에 웹 의존성이 남아
  앱 쪽 React 버전과 섞이고, Expo 문서의 권장 모양(`apps/*`)에서 벗어난다.
- **저장소를 둘로** — 공용 코드를 npm 패키지로 내보내고 버전을 맞춰야 한다. 혼자 · 소수가 만드는 단계에는 무겁다.
- **core 를 tsc 로 빌드해 dist 를 내보내기** — 소비자 설정이 단순해지지만 고칠 때마다 빌드해야 하고, 지금 쓰는 도구는 모두 .ts 를 읽는다.

## 다시 들임 (2026-12-03, T.md Phase 03)

`docs/QA/T.md` 의 Phase 03(Shared Core) 실험으로 `packages/core`(`@dvi/core`) 를 다시 만들었다. 이번에는 위 결정과 다른 점이 있다.

- 진입점은 하나(`exports` 의 `.` 이 `src/index.ts`)다. 예전처럼 쪼개지 않은 대신 두 가지를 막았다.
  Edge 함수(`api/` · `lib/` · `middleware.ts`)는 웹 eslint 가 `@dvi/*` 가져오기를 막는다. `api/switcher` 가 읽는
  `src/features/systems/lib/services.ts` 는 코어에서 타입만 가져오며(번들에서 지워진다), 이것도 eslint 가 지킨다.
  Node 테스트 가운데 코어 전체를 읽게 되는 `src/shared/api/http.test.ts` 는 로더 훅에서 사전 JSON 을 json 으로 읽게 했다.
- 이번에는 API 호출과 TanStack Query 의 열쇠 · queryOptions 도 옮겼다. 코어는 http 라이브러리를 모르고 `Http`(get · post · put ·
  delete, 응답의 data 만 돌려줌)를 주입받는다. 웹은 `hubApi`(axios · `/api/hub` 쿠키 세션)를 넣는다. 다른 앱은 자기 주소 · 인증으로
  감싼 클라이언트를 넣으면 된다. 로그인 정보(`/api/auth/me`)는 세션 갱신 방식이 앱마다 달라 부르는 함수(`fetchMe`)를 앱이 넣는다.
- 웹에 남긴 것: 화면 · 훅 · DOM · localStorage 에 묶인 코드, axios 와 세션 갱신(`shared/api/http.ts` · `session.ts`), axios 오류를
  `ApiError` 로 바꾸는 `toApiError`, 쓰기 훅(`useWrite`), 내장 서비스 목록, 위젯 배치 계산.
- 코어 안의 의존 방향은 `index → domains → format → i18n · shared` 이고 `packages/core/eslint.config.js` 의 boundaries 가 지킨다.
  `tsconfig` 의 lib 에 DOM 이 없어 `window` · `document` · `localStorage` 를 쓰면 typecheck 가 걸린다.
- Vercel 의 `ignoreCommand` 가 `packages/` 의 변경도 본다. Root Directory 밖 파일 포함 설정은 위 결과 절의 첫 항목대로 켜져 있어야 한다.

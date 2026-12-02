# DVI 서비스 허브

DVISION 사내 서비스를 한곳에서 찾고 이동하는 포털.

## 실행

pnpm 모노레포다 (`package.json` 의 `packageManager` 버전, Node 26 LTS). 명령은 저장소 루트에서 친다.

```
apps/web/       허브 웹 — Vite + React, Vercel Edge 함수(api/ · lib/ · middleware.ts), switcher
```

```bash
pnpm install
pnpm dev        # http://localhost:5173 — 실제 허브 서버(/api/hub)를 부른다
pnpm dev:mock   # 서버 없이 가짜 데이터로 (아래 '목업으로 보기')
pnpm build      # apps/web/dist 생성
pnpm check      # 모든 패키지 typecheck · lint · test — GitHub 에서 따로 돌리지 않으니 push 전에 pnpm build 와 함께 돌린다
```

휴대폰 앱(`apps/mobile`)은 배포된 허브를 띄우는 Capacitor 껍데기다(ADR 0007). 웹을 배포하면 앱도 바뀐다. 지금은 Android 만.

```bash
cd apps/mobile
pnpm sync      # capacitor.config.ts 를 android/ 에 반영
pnpm open      # Android Studio 로 열기 — 거기서 ▶ 실행
```

로그인 없이 목업으로 앱 화면을 보려면(에뮬레이터 · USB 연결 휴대폰) 배포하지 않은 웹 코드 그대로:

```bash
cd apps/mobile && pnpm run:mock   # 목업 웹을 :5174 에 띄우고 앱을 거기에 붙인다. 웹을 고치면 앱도 바로 바뀐다
```

5174 는 평소 띄워 두는 `pnpm dev`(:5173)와 겹치지 않게 따로 쓴다. 실제 데이터로 보려면 터미널 두 개에서 저장소 루트 `pnpm dev --host 127.0.0.1`
(`apps/web/.env.local` 의 `HUB_SESSION_COOKIE` 필요, vite.config.ts 참고), `apps/mobile` 에서 `pnpm dev:mock`(앱이 PC 의 :5173 을 띄운다).

끝낼 때는 Ctrl+C 로 — 앱 설정의 주소를 운영 주소로 되돌린다. 창을 그냥 닫았다면 `pnpm sync` 로 되돌린다.
기기에 깔린 앱은 그대로 PC 를 보니, 운영 허브로 돌아가려면 `pnpm run run` 으로 다시 깐다.

Gradle 은 JDK 21 이상으로 돌린다. Android Studio 는 기본 JBR 이면 되고, 터미널(`pnpm exec cap run android`)에서
`invalid source release: 21` 이 나면 `~/.gradle/gradle.properties` 에 `org.gradle.java.home=C:/Program Files/Android/Android Studio/jbr` 를 넣는다.

Vercel 프로젝트의 Root Directory 는 `apps/web` 이다 (docs/adr/0003-monorepo.md).
아래에서 `src/` · `api/` 등 경로는 `apps/web/` 기준이다.

### 목업으로 보기 (`pnpm dev:mock`)

서버 · 쿠키 없이 화면을 띄운다. axios 의 adapter 만 `src/mocks/server.ts` 로 바꿔 끼우므로 인터셉터 · `[api]` 로그 ·
TanStack Query 는 실제와 똑같이 돈다. 데이터는 오늘 날짜를 기준으로 만들고(`src/mocks/data.ts`), 입력 검사 · 정렬 ·
오류 코드는 포털 대시보드 API 명세 v0.5 를 따른다. 공지 · 점검 등록 · 삭제도 되고, 새로 고침하면 처음 상태로 돌아간다.

주소에 `?mock=` 을 붙이면 상황을 바꿀 수 있다 (쉼표로 여러 개, 예: `http://localhost:5173/?mock=slow,empty#/`).

| 값 | 상황 |
| --- | --- |
| `empty` | 목록이 모두 비었다 |
| `error` | 조회 실패 — 일정 · 캘린더 502 `FLOW_UNAVAILABLE`, 소식 502 `NEWS_UNAVAILABLE`, 공지 · 점검 500 |
| `forbidden` | 조회 403 (재직자가 아닌 사람) |
| `slow` | 응답 2.5초 |
| `readonly` | 쓰기 롤이 없는 사람 — 작성 버튼이 안 보인다 |
| `partial` | 캘린더에서 플로우 일정만 실패한다 — 경조사 · 행사만 보이고 못 받은 쪽 안내가 뜬다 |
| `crash` | 소식 하나의 날짜가 빠져 온다 — 소식 위젯만 안내로 바뀌고 다른 위젯은 그대로인지 본다 |

목업은 production 배포(운영)에는 들어가지 않는다. `vite.config.ts` 가 `--mode mock` 이거나 Vercel preview 배포일 때만
`VITE_MOCK` 을 켜고, `main.tsx` 는 그때만 목업 코드를 불러온다. 그 밖의 빌드에서는 목업 코드가 번들에서 통째로 빠진다.

Vercel preview 배포(dev 가 아닌 브랜치 · PR)는 목업으로 뜨고 로그인도 하지 않는다. 로그인 서버(OIDC) 설정 없이 화면을 미리 보려는 것이다.
`middleware.ts` 가 preview 에서는 로그인을 검사하지 않으므로, 바깥 공개를 막는 일은 Vercel 의 Deployment Protection 이 맡는다.
preview 화면의 데이터는 모두 목업이 만든 가짜다. 화면이 axios 로 부르는 허브 API 는 실제 서버로 가지 않는다.

`vercel dev` 도 목업으로 뜬다 — `vercel.json` 의 `devCommand` 가 `pnpm dev:mock` 이고, `middleware.ts` 는
주소가 `localhost` · `127.0.0.1`(로컬 vercel dev)이면 로그인을 검사하지 않는다. production 배포는 그 주소로 들어올 수 없어 해당하지 않는다.

### 로컬에서 실제 데이터 보기

화면은 `/api/hub/...` 를 부르고, 운영에서는 Vercel 이 `vercel.json` rewrites 로 허브 서버
(`https://api.dvi-ind.com/hub`)에 넘긴다. 로컬은 `vite.config.ts` 의 프록시가 같은 일을 한다.

허브 서버는 로그인 쿠키(`hub_session`)로 사람을 확인하는데, 그 쿠키를 만드는 `/api/auth/*` (Edge 함수)는
vite 에서 돌지 않는다. 운영 허브에 로그인한 브라우저의 `hub_session` 값을 복사해 `.env.local` 에 넣는다
(`.env.example` 참고). 비어 있거나 만료되면 패널마다 401 이 오고 콘솔에 안내가 한 번 뜬다.

로컬에는 `/api/auth/me` 도 없어 화면의 로그인 사용자는 `src/mocks/info.ts` 의 목업이다
(버튼 표시용 — 실제 권한은 서버가 쿠키의 계정으로 판단한다).

## 구성

- 화면: React 19 + TypeScript + Tailwind CSS 4 (`src/app/styles.css` · `src/app/styles/theme.css` 에 색 토큰)
- 데이터: axios(`src/shared/api/http.ts`) + TanStack Query(기능마다 `api/queries.ts`)
- 서버: Vercel Edge 함수 `api/auth/*.ts`, 미들웨어 `middleware.ts`, 공용 `lib/*.ts`
- tsconfig 는 `tsconfig.app.json`(src) · `tsconfig.api.json`(서버) · `tsconfig.node.json`(vite 설정)로 나뉜다.
- 빌드 명령이 두 곳에서 다르다. `package.json` 의 `build` 는 허브 화면에 이어 switcher(`vite.switcher.config.ts`)까지 만들어,
  push 전 `pnpm build` 가 switcher 가 깨졌는지도 본다. Vercel 의 `vercel.json` `buildCommand` 는 허브 화면만 만든다.
  운영의 `/switcher.js` 는 rewrite 로 사내 서버(`api.dvi-ind.com/static/switcher/`)의 파일을 주고, 그 파일은 태그를 올릴 때
  publish-switcher 가 따로 만들어 올리기 때문이다(`docs/operations.md` 9절). JSON 이라 `vercel.json` 에는 이 설명을 달 수 없어 여기에 둔다.

```
src/
  app/            진입점 main.tsx · App.tsx(레이아웃 + 해시 라우팅 #/, #/systems, #/info, #/account) · 전역 스타일
  features/       기능 단위 — account · decor · hero · home · info · maintenance · news · quick-links · schedule · shell · systems · theme
    <기능>/       index.ts(밖에 보이는 것) · components/ · hooks/ · lib/ · api/(API 호출 · queries.ts)
  shared/         공용 — ui · hooks · lib · format · api(http · errors · logger) · types · constants · widget · i18n
  mocks/          로컬 로그인 사용자 · pnpm dev:mock 의 가짜 API(server.ts) · 데이터(data.ts)
  switcher/       다른 서비스에 넣는 앱 전환 스크립트(따로 빌드)
```

폴더 규칙(기능 루트에는 index.ts 만, 다른 기능은 index 로만 가져오기 등)은 `docs/adr/0002-domain-modules.md` — `pnpm lint` 가 검사한다.

### API 로그

| 단계 | 내용 |
| --- | --- |
| `silent` | 끔 |
| `error` | 오류만 한 줄 (운영 기본값) |
| `info` | 요청마다 상태 · 경로 · 걸린 시간 한 줄 |
| `debug` | params · body · 응답을 펼쳐 보기 (개발 서버 기본값) |

- 빌드 때 고정: `VITE_API_LOG=info`
- 운영 화면에서 잠깐 자세히: 브라우저 콘솔에서 `portalApiLog.set('debug')` (이 브라우저에만 저장, `portalApiLog.reset()` 으로 되돌림)
- 요청마다 `X-Request-Id` 를 붙이고 로그에 `#id` 로 남긴다.
- 개발 서버에서는 화면 왼쪽 아래 TanStack Query Devtools 로 캐시 · 요청 상태를 볼 수 있다(운영 번들에는 없다).

## 서비스 추가·수정

화면에 보이는 서비스 목록의 원본은 허브 서버다(`GET /services`). 관리자는 업무시스템 화면의 '서비스 관리' 에서
서비스를 등록 · 수정 · 숨김 · 순서 바꾸기를 하고, 고친 것은 배포 없이 바로 화면에 나온다. 버튼은 서버가 관리자로 알려 준 사람에게만 보이고,
막는 일은 서버(`/admin/**`)가 한다.

`src/features/systems/lib/services.ts` 는 대체 목록이다. 서버가 응답하지 않거나 모양이 틀린 목록을 주면 화면이 이 목록으로 연다.
그런데 이 파일은 아래 두 곳의 원본이기도 해서, 서버에서 서비스를 더하거나 주소를 바꾸면 이 파일도 같이 고쳐야 한다.

- 서비스 이동 버튼(switcher.js)의 목록과 자리(`switcher`). switcher 는 태그를 올릴 때 이 파일로 만든다. 고친 뒤에는 새 태그를 올린다(`docs/operations.md` 9절).
- `/api/switcher/access` 가 응답을 열어 주는 주소(CORS). 여기에 없는 서비스에서는 버튼이 역할을 묻지 못하고 전체 목록을 보여 준다. 고친 뒤에는 허브를 배포한다.

이 파일의 칸:

- `links`: 첫 번째 링크가 카드 클릭 시 이동 대상. 링크가 2개 이상이면 카드 하단에 모두 표시.
- `auth`: `separate`(개별 로그인) → SSO 전환 완료 시 `sso`로 변경.

## 로드맵

1. 포털 (현재)
2. 허브에 회사 계정 로그인 (IdP 연동)
3. 각 서비스를 같은 IdP로 전환 → SSO

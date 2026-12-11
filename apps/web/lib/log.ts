/**
 * log.ts — 서버 코드(api/ · middleware)의 로그. Vercel Runtime Logs 에서 검색 · 필터하려고 한 줄 JSON 으로 남긴다.
 *
 * 레벨은 console 메서드로 정해진다 — 대시보드의 level 필터가 이것을 본다(JSON 안의 값이 아니라).
 * 토큰 · 쿠키 값은 넣지 않는다. 밖에서 온 값은 errorCode · clip 을 거쳐 넣는다.
 * rid 는 화면이 보낸 X-Request-Id — 브라우저 콘솔의 #id 로 이 줄을 찾는다(src/shared/api/logger.ts).
 *
 *   event  무슨 일인지 — 아래 HINTS 에 적힌 것만 쓸 수 있다
 *   hint   그 event 의 설명(HINTS) — 이름만 보고 모르는 사람도 줄 하나로 무슨 일인지 알게. 자리에서 hint 를 주면 그것을 쓴다
 *   who    누구 쪽 문제인지. 대시보드에서 "who":"config" 로 찾으면 우리가 고칠 것만 나온다
 *          user      로그인이 끝났을 뿐인 정상 흐름 — 고장 아님
 *          keycloak  통합 로그인 서버가 거절했거나 닿지 않는다
 *          hub-server  허브 서버(service-hub-server)가 죽었거나 닿지 않는다(api/health.ts)
 *          config    우리 설정(환경변수)
 *          request   요청이 잘못됐다(오래된 로그인 탭 · 깨지거나 조작된 쿠키) — 원인이 하나로 정해지지 않는 것도 여기
 */
export type Who = 'user' | 'keycloak' | 'hub-server' | 'config' | 'request';

/**
 * 서버가 남기는 일과 그 설명. 302 · 401 처럼 이유가 응답에 안 보이는 일도 여기 적힌 줄로 남긴다.
 * 새 event 는 여기에 먼저 적는다(적지 않으면 타입 오류). docs/operations.md 의 로그 표와 같다
 */
const HINTS = {
  'session.renew': '허브 세션(10분)이 없거나 끝나 페이지 이동을 세션 갱신(/api/auth/refresh)으로 보냈다(302) — 정상 흐름',
  'session.too_large': '세션 쿠키가 브라우저 한도(4096 바이트)를 넘어 심지 않고 안내했다 — 그 사람의 역할(realm · client role) 수를 본다(bytes · roles)',
  'session.invalid': '로그인 쿠키의 서명이 맞지 않는다 — 깨지거나 조작된 쿠키, 또는 SESSION_SECRET 이 바뀌었다',
  'session.no_secret': 'SESSION_SECRET 환경변수가 없다 — 아무도 로그인할 수 없다',
  'refresh.ok': '세션을 늘리고 원래 페이지로 돌려보냈다(302)',
  'refresh.missing': 'refresh token 쿠키가 없다(로그인한 적 없음 · 통합 로그인 만료로 사라짐) — 통합 로그인으로 보낸다',
  'refresh.rejected': 'Keycloak 이 세션 갱신을 거절했다 — detail 이 Session not active 면 통합 로그인이 끝난 것(정상). 통합 로그인으로 보낸다',
  'refresh.unreachable': 'Keycloak 에 닿지 못해 세션을 늘리지 못했다 — 세션은 지우지 않고 오류를 보인다',
  'refresh.no_claims': 'Keycloak 갱신 응답에 사용자(sub)가 든 토큰이 없다 — Keycloak 클라이언트 설정을 본다',
  'login.start': '통합 로그인(Keycloak)으로 보냈다(302) — app 이 있으면 휴대폰 앱이 Custom Tab 에서 시작한 로그인, fresh 면 로그아웃 뒤라 비밀번호를 다시 묻는다(prompt=login)',
  'login.ok': '로그인을 마쳤다 — 웹은 쿠키를 심어 원래 페이지로, 앱은 티켓을 App Link 로 앱에 보냈다(302)',
  'login.retry_expired': '오래 열어 둔 로그인 탭에서 돌아와 로그인을 한 번 다시 시작했다 — 정상',
  'login.app_ok': '앱이 낸 로그인 티켓으로 WebView 에 쿠키를 심었다(302)',
  'login.app_ticket_invalid': '앱 로그인 티켓이 깨졌거나 · 60초가 지났거나 · verifier 가 맞지 않는다',
  'login.app_link_page': '로그인 티켓을 앱으로 넘기는 App Link 가 앱을 열지 못해 브라우저에 떴다 — 앱으로 돌아가는 버튼을 보였다. 잦으면 assetlinks.json · 앱 서명을 본다',
  logout: '로그아웃 — 통합 로그인 세션을 서버에서 끝내고(sso: ended · rejected 이미 끝남 · unreachable Keycloak 에 닿지 못해 남음 · none refresh token 없음, 대개 다른 탭에서 이미 로그아웃해 저절로 따라온 것) 허브 쿠키를 로그아웃 표시로 바꿔 로그인 안내로 보냈다(302)',
  'auth.config_missing': '로그인에 필요한 환경변수(SESSION_SECRET · OIDC_*)가 없다',
  'auth.error_page': '로그인 오류 화면을 보였다 — who 가 keycloak 이면 통합 로그인이 거절, request 면 대개 오래 연 로그인 탭, config 면 우리 설정',
  'health.down': '가동 감시가 고장을 찾았다 — check 가 무엇이(config · keycloak · hubServer) 안 되는지',
} as const;
export type LogEvent = keyof typeof HINTS;

export function log(level: 'info' | 'warn' | 'error', event: LogEvent, who: Who, fields: Record<string, unknown> = {}) {
  console[level](JSON.stringify({ event, who, hint: HINTS[event], ...fields }));
}

/** 화면이 보낸 요청 번호. 아무나 넣을 수 있어 짧은 코드 모양만 받는다 */
export const requestId = (req: Request) => errorCode(req.headers.get('x-request-id'));

/** 누구나 넣을 수 있는 값(URL 의 error 등) — 짧은 코드 모양만 남기고 나머지는 other */
export function errorCode(v: unknown): string | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  return typeof v === 'string' && /^[\w.:-]{1,64}$/.test(v) ? v : 'other';
}

/** 우리 쪽 서버(Keycloak)가 준 설명 · 우리 문구 — 제어 문자를 빼고 길이를 줄인다 */
export function clip(v: unknown, max = 160): string | undefined {
  // eslint-disable-next-line no-control-regex -- 로그 줄을 깨뜨리는 제어 문자를 지운다
  return typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max) : undefined;
}

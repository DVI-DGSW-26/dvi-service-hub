/**
 * keycloak.ts — 로그인 토큰으로 세션 쿠키를 만들고, refresh token 으로 갱신한다
 *
 * company-events 의 lib/keycloak.js 와 같은 방식이다 (사내 표준 패턴).
 *
 *   hub_session  서명한 세션          SESSION_SECONDS (10분) — 갱신으로 늘린다
 *   hub_rt       refresh token       refresh_expires_in — SSO 세션 길이
 *   hub_idt      id token            refresh_expires_in — 전체 로그아웃의 id_token_hint
 *   hub_access   역할만 담은 서명값    refresh_expires_in — 다른 사이트의 서비스 이동 버튼
 *
 * ── 갱신을 한 곳에서만 하는 이유 ──────────────────────────────
 * refresh token 은 한 번만 쓸 수 있다 (Keycloak 재사용 탐지). 같은 브라우저에서 두 요청이 동시에
 * 갱신하면 하나가 실패한다. 그래서 갱신은 /api/auth/refresh 에서만 하고, hub_rt 도 그 경로에만 실려 간다.
 * 화면은 탭끼리 줄을 세워 부른다 (src/shared/api/session.ts). middleware 가 보내는 페이지 이동은 그 줄 밖이라 겹칠 수 있다 —
 * 그래서 거절된 갱신은 쿠키를 지우지 않고 통합 로그인으로만 보낸다(이긴 쪽 새 쿠키를 지우지 않게). SSO 가 살아 있으면 화면 없이 돌아온다.
 */
import { ACCESS_COOKIE, IDTOKEN_COOKIE, REFRESH_COOKIE, SESSION_COOKIE, SESSION_SECONDS, SIGNED_OUT, buildAccessCookie, buildCookie,
  signSession, type Session } from './session.js';
import { decodeJwt, htmlError, type JwtClaims, type OidcMetadata } from './oidc.js';
import { clip, errorCode, log } from './log.js';

/**
 * 브라우저가 받아 주는 쿠키 하나(이름 + 값)의 한도. 넘으면 오류 없이 버린다(RFC 6265 의 최소 한도 — Chrome · Safari · Firefox 가 이만큼만 받는다).
 * hub_session 이 버려지면 middleware → /api/auth/refresh → 다시 심기 → 또 버려짐을 끝없이 돈다
 */
export const COOKIE_MAX = 4096;

/** 토큰 엔드포인트 응답 중 이 허브가 쓰는 항목 */
export interface TokenResponse {
  access_token?: string;
  id_token?: string;
  refresh_token?: string;
  refresh_expires_in?: number;
}

/** refresh_expires_in 이 없거나 0(만료 없는 offline token)일 때 */
const FALLBACK_REFRESH_SECONDS = 12 * 3600;

// Keycloak 내부용이라 화면 판단에 쓰지 않는 역할·클라이언트
const REALM_ROLE_NOISE = new Set(['offline_access', 'uma_authorization']);
const CLIENT_NOISE = new Set(['account', 'account-console', 'broker', 'realm-management']);

/**
 * Keycloak 은 realm_access · resource_access 를 보통 access_token 에만 담는다.
 * (id_token 에 넣으려면 별도 매퍼가 필요하다) 두 토큰을 모두 보고 합친다.
 */
function collectRoles(tokens: (JwtClaims | null)[]): Pick<Session, 'realm' | 'svc'> {
  const realm = new Set<string>();
  const svc: Record<string, string[]> = {};
  for (const t of tokens) {
    if (!t) continue;
    for (const r of t.realm_access?.roles ?? []) {
      if (!REALM_ROLE_NOISE.has(r) && !r.startsWith('default-roles-')) realm.add(r);
    }
    for (const [client, v] of Object.entries(t.resource_access ?? {})) {
      if (CLIENT_NOISE.has(client)) continue;
      svc[client] = [...new Set([...(svc[client] ?? []), ...(v?.roles ?? [])])];
    }
  }
  return { realm: [...realm], svc };
}

/**
 * 받은 토큰으로 로그인 쿠키를 모두 만든다 — 로그인(callback)과 갱신(refresh)이 같이 쓴다.
 * 역할은 매번 새 토큰에서 다시 읽는다. 그래서 권한 변경이 다음 갱신에 반영된다.
 * hub_session 의 모양(sub · email · name · realm · svc · sid · exp)은 service-hub-server 의 HubSession 과 맞춘다.
 */
export async function sessionCookies(
  token: TokenResponse,
  claims: JwtClaims,
  access: JwtClaims | null,
  secret: string,
): Promise<{ cookies: string[]; exp: number } | 'too_large'> {
  const now = Math.floor(Date.now() / 1000);
  const keep = Number(token.refresh_expires_in) || FALLBACK_REFRESH_SECONDS;
  const roles = collectRoles([claims, access]);
  /* 사용자 식별은 sub 으로 한다. 이메일은 바뀔 수 있지만 sub 은 바뀌지 않는다. */
  const session: Session = {
    sub: claims.sub ?? '', // 부르는 쪽이 sub 이 있는지 확인한다
    // eslint-disable-next-line @typescript-eslint/no-base-to-string, @typescript-eslint/prefer-nullish-coalescing -- 토큰 JSON 값이라 빈 값 · 무엇이 와도 String() 으로 받는다
    email: String(claims.email || '').toLowerCase(),
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- 빈 이름도 다음 값으로 넘긴다
    name: claims.name || claims.preferred_username || '사내 계정',
    realm: roles.realm,
    svc: roles.svc,
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- 빈 sid 는 없는 것으로
    sid: claims.sid || access?.sid || undefined,
    exp: now + SESSION_SECONDS,
  };

  const sessionCookie = buildCookie(SESSION_COOKIE, await signSession(session, secret), SESSION_SECONDS);
  // 역할이 아주 많으면(서비스 · 역할 수백 개) hub_session 이 한도를 넘는다 — 심지 않고 부르는 쪽이 안내해 끝없이 돌지 않게 한다.
  // shortcut: 한도를 넘는 사람은 로그인하지 못한다, 실제로 나오면 역할을 줄이거나 쿠키를 나눈다(service-hub-server 도 같이)
  const bytes = sessionCookie.split(';')[0].length;
  if (bytes > COOKIE_MAX) {
    log('error', 'session.too_large', 'user', { bytes, roles: session.realm.length + Object.values(session.svc).flat().length });
    return 'too_large';
  }
  const cookies = [sessionCookie];
  // 화면 스크립트는 읽지 못한다(HttpOnly). refresh token 을 못 받았으면 세션이 끝날 때 다시 로그인한다
  if (token.refresh_token) cookies.push(buildCookie(REFRESH_COOKIE, token.refresh_token, keep));
  // 전체 로그아웃 때 id_token_hint 로 쓴다
  if (token.id_token) cookies.push(buildCookie(IDTOKEN_COOKIE, token.id_token, keep));
  // 서비스 이동 버튼이 다른 사이트에서 역할을 묻는 데 쓴다 — 허브를 닫아 둔 동안에도 SSO 가 살아 있으면 버튼이 맞게 보이게
  cookies.push(await buildAccessCookie({ realm: session.realm, svc: session.svc, exp: now + keep }, secret));
  return { cookies, exp: session.exp };
}

/** 세션 쿠키가 한도를 넘어 로그인을 마칠 수 없다는 안내 — 다시 시도해도 같아 관리자에게 보낸다 */
export const tooLarge = () =>
  htmlError('로그인하지 못했어요', '계정에 권한이 너무 많아 로그인 정보를 저장하지 못했어요.\n관리자에게 알려 주세요.', 500, { who: 'user', code: 'cookie' });

/** 로그아웃 표시(hub_session 의 SIGNED_OUT)가 남는 시간 — 그 뒤에는 처음 온 사람처럼 통합 로그인으로 바로 간다 */
const SIGNED_OUT_SECONDS = 365 * 24 * 3600;

/** 로그아웃 — 로그인 쿠키를 모두 지우고, hub_session 자리에는 로그아웃 표시를 남긴다(middleware 가 로그인 안내를 보인다) */
export const signedOutCookies = () => [
  buildCookie(SESSION_COOKIE, SIGNED_OUT, SIGNED_OUT_SECONDS),
  ...[REFRESH_COOKIE, IDTOKEN_COOKIE, ACCESS_COOKIE].map((name) => buildCookie(name, '', 0)),
];

/**
 * 통합 로그인 세션을 서버에서 끝낸다 — Keycloak 로그아웃 주소에 refresh token 을 POST 한다(브라우저를 보내지 않는 로그아웃).
 * 그 세션에 묶인 모든 곳(앱의 Custom Tab · 다른 사내 서비스)이 같이 끝난다. 브라우저를 Keycloak 으로 보내지 않아
 * 앱이 Custom Tab 을 열지 않고 WebView 안에서 로그인 안내로 바로 온다.
 *   ended        끝냈다
 *   rejected     Keycloak 이 받지 않았다 — 이미 끝난 세션 · 막 바뀐 refresh token
 *   unreachable  Keycloak 에 닿지 못했다 · 3초 안에 답하지 않았다(그동안 로그아웃 이동이 멈춰 있다 — 기다리면 Edge 함수 제한 시간에 걸려 로그아웃 자체가 안 된다)
 */
export async function endSession(
  meta: OidcMetadata,
  refreshToken: string,
  client: { id: string; secret?: string },
): Promise<'ended' | 'rejected' | 'unreachable'> {
  const form = new URLSearchParams({ client_id: client.id, refresh_token: refreshToken });
  if (client.secret) form.set('client_secret', client.secret);
  try {
    const res = await fetch(meta.end_session_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) return 'ended';
    return res.status >= 500 ? 'unreachable' : 'rejected';
  } catch {
    return 'unreachable';
  }
}

/**
 * refresh token 으로 새 토큰을 받는다.
 *   rejected     Keycloak 이 거절했다 — 퇴사 · SSO 세션 끝 · 재사용 탐지. 다시 로그인해야 한다
 *   unreachable  Keycloak 에 닿지 못했다 — 세션은 그대로 두고 나중에 다시 해 본다
 */
export async function refreshTokens(
  meta: OidcMetadata,
  refreshToken: string,
  client: { id: string; secret?: string },
  /** 로그에 같이 남길 것 — 요청 번호(rid) */
  fields: Record<string, unknown> = {},
): Promise<TokenResponse | 'rejected' | 'unreachable'> {
  const form = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: client.id });
  if (client.secret) form.set('client_secret', client.secret);
  let res: Response;
  try {
    res = await fetch(meta.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: form,
    });
  } catch (e) {
    log('error', 'refresh.unreachable', 'keycloak', { ...fields, detail: clip((e as Error).message) });
    return 'unreachable';
  }
  if (res.ok) return (await res.json().catch(() => ({}))) as TokenResponse;
  // 왜 거절했는지(Token is not active · Session not active · refresh token 재사용 등)를 남긴다
  const err = (await res.json().catch(() => ({}))) as { error?: string; error_description?: string };
  const detail = { ...fields, status: res.status, error: errorCode(err.error), detail: clip(err.error_description) };
  // 400 invalid_grant · 401 이 거절이다. 5xx 는 Keycloak 장애라 세션을 지우지 않는다
  if (res.status >= 500) {
    log('error', 'refresh.unreachable', 'keycloak', detail);
    return 'unreachable';
  }
  log('warn', 'refresh.rejected', 'keycloak', detail);
  return 'rejected';
}

/** 갱신 응답의 계정 정보. id_token 이 없으면(scope 에 openid 가 빠진 경우) access token 에서 읽는다 */
export function claimsOf(token: TokenResponse): { claims: JwtClaims; access: JwtClaims | null } | null {
  try {
    const access = token.access_token ? decodeJwt(token.access_token) : null;
    const claims = token.id_token ? decodeJwt(token.id_token) : access;
    return claims?.sub ? { claims, access } : null;
  } catch { return null; }
}

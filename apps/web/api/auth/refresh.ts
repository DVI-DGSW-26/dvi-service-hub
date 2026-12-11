/**
 * /api/auth/refresh — 세션 늘리기. Keycloak 갱신은 여기에서만 한다
 *
 * hub_session 은 짧게(10분) 끝난다. refresh token(hub_rt)으로 Keycloak 에서 새 토큰을 받아
 * 세션 · 역할 쿠키를 다시 만든다. refresh token 은 한 번만 쓸 수 있어 여러 곳에서 갱신하면
 * 하나가 실패한다 — 그래서 갱신하는 곳은 이 경로 하나이고, hub_rt 도 이 경로에만 실려 온다 (lib/keycloak.ts).
 *
 *   POST  화면(src/shared/api/session.ts)이 세션이 끝나기 전이나 401 을 받았을 때 부른다
 *         200 { exp }   늘렸다
 *         401           거절됐다 — 화면이 통합 로그인으로 보낸다. reason 이 signed_out(이 브라우저에서 로그아웃했다)이면 로그아웃 이동(/api/auth/logout)을 거쳐 로그인 안내로
 *         502           Keycloak 에 닿지 못했다 — 세션은 그대로 둔다
 *   GET   middleware 가 세션이 끝난 페이지 이동을 보낸다. 늘리고 ?next= 로 돌려보내거나, 거절되면 통합 로그인으로
 *   GET ?logout=1  로그아웃(api/auth/logout.ts 가 보낸다) — refresh token 으로 통합 로그인 세션을 끝내고 쿠키를 지운 뒤 / 로.
 *                  hub_rt 가 이 경로에만 실려 와 여기서 한다
 *
 * 갱신이 거절되면(퇴사 · SSO 세션 끝 · 재사용 탐지) 통합 로그인으로 보낸다. 쿠키는 지우지 않는다(아래 handler).
 * 그래도 퇴사 처리 · 권한 변경은 10분 안에 반영된다 — hub_session 을 더 늘릴 수 없다.
 */
import { REFRESH_COOKIE, SESSION_COOKIE, SIGNED_OUT, readCookie } from '../../lib/session.js';
import { configError, discover, htmlError, redirect, safePath, type OidcMetadata } from '../../lib/oidc.js';
import { claimsOf, endSession, refreshTokens, sessionCookies, signedOutCookies, tooLarge } from '../../lib/keycloak.js';
import { clip, log, requestId } from '../../lib/log.js';

export const config = { runtime: 'edge' };

type Outcome = { cookies: string[]; exp: number } | 'rejected' | 'missing' | 'signed_out' | 'unreachable' | 'too_large';

async function renew(req: Request, secret: string, issuer: string, clientId: string): Promise<Outcome> {
  const rid = requestId(req);
  // 로그아웃한 브라우저 — 남은 refresh token 이 있어도 늘리지 않는다. 열려 있던 다른 탭은 이 401 의 이유를 보고 로그아웃 이동을 거쳐 로그인 안내로 간다(src/shared/api/session.ts)
  // shortcut: 로그아웃 직전에 떠난 다른 탭의 갱신은 살아 있던 쿠키를 싣고 와 이 검사를 지나고, Keycloak 에 로그아웃보다 먼저 닿으면 응답의 새 hub_session 이
  // 로그아웃 표시를 덮어 로그아웃이 풀린다(docs/operations.md 4절). 드물어 두었다, 잦으면 끝낸 세션(sid)을 서버에 적어 두고 갱신에서 거른다
  if (readCookie(req, SESSION_COOKIE) === SIGNED_OUT) return 'signed_out';
  const refreshToken = readCookie(req, REFRESH_COOKIE);
  if (!refreshToken) {
    // 갱신 전(47e4e67) 로그인했거나 refresh token 이 끝났다 — 통합 로그인을 한 번 다녀온다
    log('info', 'refresh.missing', 'user', { rid });
    return 'missing';
  }

  let meta: OidcMetadata;
  try { meta = await discover(issuer); }
  catch (e) {
    log('error', 'refresh.unreachable', 'keycloak', { rid, detail: clip((e as Error).message) });
    return 'unreachable';
  }

  const token = await refreshTokens(meta, refreshToken, { id: clientId, secret: process.env.OIDC_CLIENT_SECRET }, { rid });
  if (typeof token === 'string') return token;
  const read = claimsOf(token);
  if (!read) {
    log('error', 'refresh.no_claims', 'keycloak', { rid, detail: '갱신 응답에 sub 이 있는 토큰이 없다' });
    return 'rejected';
  }
  // 성공은 남기지 않는다 — 열어 둔 화면마다 10분에 한 번씩이라 양만 많다
  return sessionCookies(token, read.claims, read.access, secret);
}

/**
 * 로그아웃 — 통합 로그인 세션을 끝내고 허브 쿠키를 로그아웃 표시로 바꾼다. Keycloak 이 받지 않거나 닿지 않아도 허브에서는 로그아웃한다.
 * refresh token 이 없으면 통합 로그인 세션도 이미 끝났다(쿠키 수명이 그 세션 길이다)
 */
async function logout(req: Request): Promise<Response> {
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  const refreshToken = readCookie(req, REFRESH_COOKIE);
  let sso: Awaited<ReturnType<typeof endSession>> | 'none' = 'none';
  if (refreshToken && issuer && clientId) {
    try {
      // shortcut: 화면의 갱신과 같은 순간에 누르면 막 바뀐 refresh token 이라 rejected 로 끝나 통합 로그인이 남을 수 있다, 잦으면 id_token_hint 로 브라우저 로그아웃을 더한다
      sso = await endSession(await discover(issuer), refreshToken, { id: clientId, secret: process.env.OIDC_CLIENT_SECRET });
    } catch {
      sso = 'unreachable';
    }
  }
  log(sso === 'unreachable' ? 'error' : 'info', 'logout', sso === 'unreachable' ? 'keycloak' : 'user', { sso, rid: requestId(req) });
  return redirect(new URL('/', req.url).toString(), ...signedOutCookies());
}

const json = (body: unknown, status: number, cookies: string[] = []) => {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
};

export default function handler(req: Request): Promise<Response> {
  return req.method === 'GET' && new URL(req.url).searchParams.get('logout') === '1' ? logout(req) : renewal(req);
}

async function renewal(req: Request): Promise<Response> {
  const secret = process.env.SESSION_SECRET;
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  const url = new URL(req.url);
  const page = req.method === 'GET';
  const next = safePath(url.searchParams.get('next'));

  if (!secret || !issuer || !clientId) {
    if (!page) log('error', 'auth.config_missing', 'config', { path: url.pathname }); // 화면(GET)은 configError 가 남긴다
    return page ? configError('서버 환경변수가 설정되지 않았습니다.') : json({ error: '서버 환경변수가 설정되지 않았습니다.' }, 500);
  }

  const outcome = await renew(req, secret, issuer, clientId);

  if (outcome === 'unreachable') {
    return page
      ? htmlError('통합 로그인에 연결하지 못했어요', '잠시 뒤 다시 시도해 주세요.', 502)
      : json({ error: '통합 로그인 서버에 연결하지 못했습니다.' }, 502);
  }
  // 새 세션 쿠키가 한도를 넘는다 — 심어도 버려져 다시 여기로 와 끝없이 돈다. 한 번에 멈추고 안내한다
  if (outcome === 'too_large') return page ? tooLarge() : json({ error: '로그인 정보가 너무 커서 세션을 늘리지 못했습니다.' }, 500);
  if (outcome === 'rejected' || outcome === 'missing' || outcome === 'signed_out') {
    // 쿠키는 지우지 않는다 — 같은 hub_rt 로 동시에 갱신하면(탭 복원 · middleware 와 화면) 진 쪽 응답이 늦게 와
    // 이긴 쪽이 방금 심은 새 쿠키를 지운다. 남은 hub_session 은 길어야 10분이고, 다음 로그인이 hub_rt 를 덮어쓴다
    if (!page) return json({ signedIn: false, reason: outcome }, 401);
    const login = new URL('/api/auth/login', url.origin);
    login.searchParams.set('next', next);
    return redirect(login.toString());
  }

  if (!page) return json({ exp: outcome.exp }, 200, outcome.cookies);
  // 화면이 미리 늘리는 갱신(POST)은 남기지 않고(renew), 페이지 이동만 — 302 의 이유가 보이게
  log('info', 'refresh.ok', 'user', { next, rid: requestId(req) });
  return redirect(new URL(next, url.origin).toString(), ...outcome.cookies);
}

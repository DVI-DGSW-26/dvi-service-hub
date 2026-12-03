/**
 * /api/auth/return — 앱의 App Link(lib/session.ts 의 APP_LINK)가 앱 대신 브라우저에 떴다
 *
 * 앱이 이 도메인의 앱으로 확인돼 있으면(public/.well-known/assetlinks.json) Android 가 이 주소를 앱에 바로 넘겨 여기까지 오지 않는다. 오는 것은
 *   - Chrome 이 화면 없이 이어진 리다이렉트(Custom Tab 의 SSO 로그인)로는 앱을 열지 않았을 때
 *   - 앱이 아직 확인되지 않았을 때(설치 직후 · assetlinks.json 을 못 읽음 · 디버그 서명)
 * 버튼은 intent: 주소다. 사람이 누르면 Chrome 이 이 패키지에만 넘겨 다른 앱이 받을 수 없다. 앱이 없으면 앱 받기(/app/)로 간다.
 * 티켓은 앱 안의 verifier 없이는 열리지 않아 주소에 보여도 괜찮다
 */
import { htmlPage, redirect } from '../../lib/oidc.js';
import { APP_LINK } from '../../lib/session.js';
import { log } from '../../lib/log.js';

export const config = { runtime: 'edge' };

/** 앱(apps/mobile)의 appId */
const APP_ID = 'com.dviind.servicehub';

export default function handler(req: Request): Response {
  const url = new URL(req.url);
  // logout=1: 앱의 로그아웃을 마치고 돌아가는 길(middleware 의 APP_LOGOUT_STATE) — 앱은 이미 로그인 안내를 띄워 두었다
  const logout = url.searchParams.get('logout') === '1';
  if (!logout && !url.searchParams.get('ticket')) return redirect(`${url.origin}/`);
  log('info', 'login.app_link_page', 'user', { logout });
  const back = `intent://${url.host}${APP_LINK}${url.search}#Intent;scheme=https;package=${APP_ID};` +
    `S.browser_fallback_url=${encodeURIComponent(`${url.origin}/app/`)};end`;
  return htmlPage(logout ? '로그아웃했어요' : '로그인을 마쳤어요', '버튼을 눌러 앱으로 돌아가 주세요.', { href: back, label: '앱으로 돌아가기' });
}

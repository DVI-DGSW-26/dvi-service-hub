/**
 * /api/auth/app — 휴대폰 앱이 Custom Tab 에서 마친 로그인을 WebView 로 받는다 (lib/session.ts)
 *
 * 앱이 WebView 로 ticket · verifier 를 POST 하면 티켓 속 로그인 쿠키를 심고 돌아갈 주소로 보낸다.
 */
import { htmlError, redirect, safePath } from '../../lib/oidc.js';
import { openTicket } from '../../lib/session.js';
import { log } from '../../lib/log.js';

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return htmlError('설정이 필요해요', '허브 설정이 빠져 로그인할 수 없어요.\n관리자에게 알려 주세요.', 500);
  // 다른 사이트가 폼으로 남의 티켓을 내게 해 그 계정으로 로그인시키는 것(로그인 CSRF)을 막는다. 앱의 postUrl 은 none 이다
  const site = req.headers.get('sec-fetch-site');
  if (req.method !== 'POST' || site === 'cross-site' || site === 'same-site') return new Response(null, { status: 405 });

  const form = new URLSearchParams(await req.text().catch(() => ''));
  const ticket = form.get('ticket');
  const verifier = form.get('verifier');
  const opened = ticket && verifier ? await openTicket(ticket, verifier, secret) : null;
  if (!opened) {
    log('warn', 'login.app_ticket_invalid', 'request');
    return htmlError('로그인 시간이 지났어요', '처음부터 다시 로그인해 주세요.');
  }
  log('info', 'login.app_ok', 'user');
  return redirect(new URL(safePath(opened.n), req.url).toString(), ...opened.c);
}

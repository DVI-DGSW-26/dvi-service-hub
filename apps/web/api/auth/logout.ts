/**
 * /api/auth/logout — 전체 로그아웃
 *
 * 허브에서 로그아웃하면 SSO 세션까지 끊는다. 그래서 다른 사내 서비스도
 * 다음 요청부터 다시 로그인해야 한다. 의도한 동작이다 — 화면의 버튼
 * 문구도 "전체 로그아웃"이다.
 *
 * 통합 로그인 세션은 refresh token 으로 서버에서 끝낸다(lib/keycloak.ts 의 endSession). 그 쿠키(hub_rt)는
 * /api/auth/refresh 에만 실려 가서 그 경로로 넘긴다 — 끝내고 쿠키를 지운 뒤 / 로 돌아오면 middleware 가 로그인 안내를 보인다.
 * 화면의 로그아웃 버튼은 이 주소로 온다(src/features/account/lib/account.ts). public/sw.js 는 이 이동에서 받아 둔 화면을 버린다.
 */
import { redirect } from '../../lib/oidc.js';

export const config = { runtime: 'edge' };

export default function handler(req: Request): Response {
  return redirect(new URL('/api/auth/refresh?logout=1', req.url).toString());
}

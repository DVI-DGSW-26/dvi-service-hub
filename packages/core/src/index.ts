// @dvi/core — 웹 · 휴대폰 앱 · 데스크톱이 함께 쓰는, 플랫폼을 모르는 코드.
// DOM · window · localStorage · react-dom · CSS · 컴포넌트는 두지 않는다(tsconfig 의 lib 에 DOM 이 없어 쓰면 걸린다).

// 공통 — http 모양
export { seg, unwrap } from './shared/http.ts'
export type { Envelope, Http, Opts, RequestConfig } from './shared/http.ts'

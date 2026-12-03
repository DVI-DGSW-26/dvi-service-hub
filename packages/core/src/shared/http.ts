// 허브 서버를 부르는 창구의 모양. 코어는 http 라이브러리를 모른다 — 앱이 만든 클라이언트를 주입받는다.
//   웹        apps/web/src/shared/api/http.ts 의 hubApi (axios · /api/hub 프록시 · 세션 쿠키)
//   다른 앱   같은 모양으로 감싼 자기 클라이언트(주소 · 인증만 다르다)
//
// 서버의 성공 응답은 { status, message, data } 로 감싸 온다(명세 1.3). Http 는 data 만 돌려줘야 한다 — unwrap 을 쓴다.

/** 호출마다 넘기는 것 — signal 은 TanStack Query 가 넘겨 준다(화면을 떠나면 받던 요청을 끊는다) */
export interface Opts {
  signal?: AbortSignal
}

export interface RequestConfig extends Opts {
  params?: Record<string, unknown>
}

export interface Http {
  get: <T>(url: string, config?: RequestConfig) => Promise<T>
  post: <T>(url: string, body?: unknown, config?: RequestConfig) => Promise<T>
  put: <T>(url: string, body?: unknown, config?: RequestConfig) => Promise<T>
  delete: <T = void>(url: string, config?: RequestConfig) => Promise<T>
}

/** 서버 성공 응답의 겉모양 */
export interface Envelope<T> {
  status: number
  message: string
  data: T
}

/** 감싼 응답 본문에서 data 만. 본문이 빈 응답(204 등)도 있다 */
export const unwrap = <T>(body: Envelope<T> | undefined) => body?.data as T

/** 경로 조각 — id 에 / · ? 가 섞여도 경로가 깨지지 않게 */
export const seg = encodeURIComponent

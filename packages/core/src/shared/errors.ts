// 서버 오류를 화면이 다루기 쉬운 한 모양(ApiError). 서버 오류 본문을 이 모양으로 맞추는 일(toApiError)은 http 클라이언트를 아는 앱이 한다.
//
// 서버 오류 본문: { code, status, message, field? } (명세 1.4). 화면 분기는 code 로 한다.
// 서버에 닿지 못한 경우(연결 끊김 · 시간 초과)는 code 를 NETWORK_ERROR · TIMEOUT 으로 붙인다.
// from 은 오류를 누가 냈는지 — 로그를 어디서 찾을지 정한다.

/** 명세에 적힌 오류 코드. 서버가 새 코드를 보낼 수 있어 string 도 받는다 */
export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'ACCESS_DENIED'
  | 'METHOD_ARGUMENT_NOT_VALID'
  | 'HTTP_MESSAGE_NOT_READABLE'
  | 'MISSING_REQUEST_PARAMETER'
  | 'METHOD_ARGUMENT_TYPE_MISMATCH'
  | 'NOTICE_NOT_FOUND'
  | 'MAINTENANCE_NOT_FOUND'
  | 'MAINTENANCE_SERVICE_UNKNOWN'
  | 'MAINTENANCE_TIME_INVALID'
  | 'INVALID_SCHEDULE_RANGE'
  | 'INVALID_MONTH'
  | 'INVALID_NEWS_PAGE'
  | 'FLOW_NOT_CONFIGURED'
  | 'FLOW_KEY_REJECTED'
  | 'FLOW_FORBIDDEN'
  | 'FLOW_PROJECT_NOT_FOUND'
  | 'FLOW_RATE_LIMITED'
  | 'FLOW_UNAVAILABLE'
  | 'NEWS_NOT_CONFIGURED'
  | 'NEWS_REJECTED'
  | 'NEWS_UNAVAILABLE'
  | 'ACCOUNT_NOT_CONFIGURED'
  | 'ACCOUNT_REJECTED'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN'
  | (string & {})

/**
 * 오류를 낸 곳
 *   network     서버에 닿지 못했다 — 사용자 연결 · 시간 초과
 *   vercel      Vercel 이 직접 냈다(x-vercel-error) — 프록시 대상에 못 닿음 · 함수 오류. Vercel Runtime Logs
 *   hub-web     허브 Vercel 함수 · middleware(/api/auth, 세션 검사). Vercel Runtime Logs 의 JSON 줄
 *   hub-server  허브 서버(service-hub-server). 그 서버 로그
 *   app         화면 코드가 직접 던졌다
 */
export type ErrorSource = 'network' | 'vercel' | 'hub-web' | 'hub-server' | 'app'

export class ApiError extends Error {
  readonly name = 'ApiError'
  /** HTTP 상태. 서버에 닿지 못했으면 0 */
  readonly status: number
  readonly code: ApiErrorCode
  /** 입력값 오류(400)에서 걸린 칸 이름 */
  readonly field?: string
  /** 서버가 준 본문 그대로 (로그 · 디버깅용) */
  readonly data?: unknown
  readonly from: ErrorSource
  /** Vercel 이 붙인 x-vercel-id — 보조 진단값. Vercel Logs 검색은 요청 번호(#id · rid)로 한다 */
  readonly vercelId?: string

  // 매개변수 속성(constructor(readonly x))으로 줄이지 않는다 — node --test 의 타입 지우기가 읽지 못해 테스트가 이 파일을 못 연다
  constructor(status: number, code: ApiErrorCode, message: string, field?: string, data?: unknown, from: ErrorSource = 'app', vercelId?: string) {
    super(message)
    this.status = status
    this.code = code
    this.field = field
    this.data = data
    this.from = from
    this.vercelId = vercelId
  }

  /** 'title: 제목을 입력해 주세요.' → '제목을 입력해 주세요.' — 칸 아래에 보여줄 문구 */
  get fieldMessage() {
    return this.field ? this.message.replace(new RegExp(`^${this.field}:\\s*`), '') : this.message
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

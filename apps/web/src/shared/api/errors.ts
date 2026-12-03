// axios 오류를 화면이 다루기 쉬운 한 모양(ApiError, @dvi/core)으로 맞춘다.
//
// 서버 오류 본문: { code, status, message, field? } (명세 1.4). 화면 분기는 code 로 한다.
// 서버에 닿지 못한 경우(연결 끊김 · 시간 초과)는 code 를 NETWORK_ERROR · TIMEOUT 으로 붙인다.
// from 은 오류를 누가 냈는지 — 로그를 어디서 찾을지 정한다(logger.ts).

import { ApiError, isApiError, type ApiErrorCode, type ErrorSource } from '@dvi/core'
import { isAxiosError } from 'axios'

interface ServerError {
  code?: string
  status?: number
  message?: string
  field?: string
  /** middleware 가 준 401 에만 있다 — source: 'hub-web', reason: none · expired · invalid */
  source?: string
}

const STATUS_CODE: Partial<Record<number, ApiErrorCode>> = { 401: 'UNAUTHORIZED', 403: 'ACCESS_DENIED' }

/** axios 오류 → ApiError */
export function toApiError(error: unknown): ApiError {
  if (isApiError(error)) return error
  if (!isAxiosError<unknown>(error)) {
    return new ApiError(0, 'UNKNOWN', error instanceof Error ? error.message : String(error))
  }
  if (!error.response) {
    const timeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
    return new ApiError(0, timeout ? 'TIMEOUT' : 'NETWORK_ERROR', timeout ? '서버 응답이 늦어 요청을 멈췄습니다.' : '서버에 연결하지 못했습니다.', undefined, undefined, 'network')
  }
  const { status, data, headers } = error.response
  // Vercel · 프록시가 직접 준 오류처럼 본문이 JSON 이 아닐 수 있다
  const body: ServerError = data && typeof data === 'object' ? data : {}
  const text = typeof data === 'string' && data.length < 200 ? data : undefined
  return new ApiError(
    status,
    body.code ?? STATUS_CODE[status] ?? 'UNKNOWN',
    body.message ?? text ?? `요청을 처리하지 못했습니다. (${status})`,
    body.field,
    data,
    sourceOf(headers, body, error.config?.baseURL),
    header(headers, 'x-vercel-id'),
  )
}

const header = (headers: unknown, name: string) => {
  const v = (headers as Record<string, unknown> | undefined)?.[name]
  return typeof v === 'string' ? v : undefined
}

function sourceOf(headers: unknown, body: ServerError, baseURL: string | undefined): ErrorSource {
  if (header(headers, 'x-vercel-error')) return 'vercel'
  if (body.source === 'hub-web' || baseURL === '/api/auth') return 'hub-web'
  return 'hub-server'
}

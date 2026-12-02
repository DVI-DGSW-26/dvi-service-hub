/**
 * 허브 서버에 실제로 닿는지 — navigator.onLine 은 와이파이에 붙어만 있어도 true 라(통신망 안내 화면 · 서버 장애),
 * 지연 로딩 파일을 못 받은 것이 새 배포로 서버에서 사라져서인지 닿지 못해서인지 가리지 못한다(main.tsx 의 vite:preloadError).
 * 새 index.html(허브의 /assets 를 부른다) 이나 세션이 끝났다는 middleware 의 401 이 오면 닿는다.
 * 다른 HTML(통신망 안내) · 연결 오류 · 5초 넘게 답이 없으면 닿지 못한다
 */
export async function hubReachable(get: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await get('/', { cache: 'no-store', headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(5000) })
    const body = await res.text()
    return (res.ok && body.includes('/assets/')) || (res.status === 401 && body.includes('hub-web'))
  } catch {
    return false
  }
}

import { toQR } from 'toqr'

/** 바깥 여백(칸 수) — QR 규격의 조용한 영역은 4칸 */
const QUIET = 4

/**
 * 주소 QR — 휴대폰 카메라로 읽어 바로 연다. 다크 모드에서도 읽히게 늘 흰 바탕에 검은 점이다(뒤집힌 QR 을 못 읽는 카메라가 있다).
 * 화면낭독기는 그림 대신 주소를 읽는다
 */
export function QrCode({ value, className = '' }: { value: string; className?: string }) {
  const cells = toQR(value)
  const n = Math.sqrt(cells.length)
  let d = ''
  cells.forEach((dark, i) => {
    if (dark) d += `M${(i % n) + QUIET} ${Math.floor(i / n) + QUIET}h1v1h-1z`
  })
  const size = n + QUIET * 2
  return (
    <svg role="img" aria-label={value} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={`rounded-xl bg-white ${className}`}>
      <path d={d} fill="#000" />
    </svg>
  )
}

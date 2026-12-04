import { Skeleton, SkeletonLine } from '@/shared/ui'

/**
 * 로그인 정보(권한)가 오기 전 업무시스템 자리. 실제 카드 · 줄과 같은 틀(여백 · 로고 크기 · 줄 수)로 그려
 * 목록이 도착해도 높이가 덜컹이지 않는다.
 */
export function ServiceCardSkeleton({ variant = 'compact' }: { variant?: 'compact' | 'detailed' }) {
  const detailed = variant === 'detailed'
  return (
    <li className={`flex flex-col rounded-2xl ring-1 ring-line dv:rounded-xl ${detailed ? 'glass dv:ring-0' : 'bg-subtle'}`} aria-hidden="true">
      <div className={`flex items-start gap-3 p-4 ${detailed ? 'dv:p-5' : 'fit:p-3 tall:p-4'}`}>
        <Skeleton className={`flex-none ${detailed ? 'size-12' : 'size-11'}`} />
        {detailed ? (
          // 업무시스템 화면 카드 — 이름 · 설명 · 주소를 실제 글과 같은 글자 class 로. 막대 높이로 그리면 카드가 30px 남짓 컸다.
          // 설명은 한 열(휴대폰)이면 한 줄, 여러 열이면 줄마다 가장 긴 카드(설명 두 줄)에 맞춰 늘어나니 두 줄
          <div className="min-w-0 flex-1">
            <SkeletonLine className="text-base" width="w-1/2" />
            <SkeletonLine className="mt-1 text-sm/normal" />
            <SkeletonLine className="text-sm/normal max-sm:hidden" width="w-2/3" />
            <SkeletonLine className="mt-1.5 text-xs" width="w-1/3" />
          </div>
        ) : (
          <div className="min-w-0 flex-1 pt-0.5">
            <Skeleton className="h-5 w-1/2 rounded-md" />
            <Skeleton className="mt-2 h-4 rounded-md" />
            <Skeleton className="mt-1.5 h-4 w-2/3 rounded-md fit:hidden tall:block" />
          </div>
        )}
      </div>
      {!detailed && (
        <div className="mt-auto hidden px-4 pb-4 tall:block">
          <Skeleton className="h-6 w-16 rounded-md" />
        </div>
      )}
      {detailed && (
        <div className="mt-auto border-t border-line px-4 py-3 dv:px-5">
          <Skeleton className="h-6 w-20 rounded-md" />
        </div>
      )}
    </li>
  )
}

/** 홈 위젯의 작은 카드(ServiceCard dense) 자리 — 로고와 이름 한 줄. 칸 높이를 나눠 채운다 */
export function ServiceDenseSkeleton() {
  return (
    <li className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-subtle p-2 ring-1 ring-line dv:rounded-xl" aria-hidden="true">
      <Skeleton className="size-8 flex-none" />
      <Skeleton className="h-4 w-2/3 rounded-md" />
    </li>
  )
}

/** 홈 위젯 보통(4×3)의 로고 칸 자리 — 로고(md)와 이름 한 줄 */
export function ServiceIconSkeleton() {
  return (
    <li className="flex flex-col items-center justify-center gap-1.5 py-1" aria-hidden="true">
      <Skeleton className="size-11 flex-none" />
      <Skeleton className="h-3 w-10 flex-none rounded-md" />
    </li>
  )
}

export function ServiceRowSkeleton() {
  return (
    <li className="flex items-center gap-4 px-4 py-3.5 sm:px-5" aria-hidden="true">
      <Skeleton className="size-11 flex-none" />
      <div className="min-w-0 flex-1 md:w-60 md:flex-none">
        <Skeleton className="h-5 w-32 rounded-md" />
        <Skeleton className="mt-1.5 h-4 w-48 max-w-full rounded-md md:hidden" />
      </div>
      <div className="hidden min-w-0 flex-1 md:block">
        <Skeleton className="h-4 w-3/4 rounded-md" />
        <Skeleton className="mt-1.5 h-3 w-1/3 rounded-md" />
      </div>
      <Skeleton className="hidden h-6 w-[88px] rounded-md lg:block" />
      <Skeleton className="size-10 flex-none" />
    </li>
  )
}

export function ServiceTileSkeleton() {
  return (
    <li className="flex flex-col items-center gap-2 px-1 py-2" aria-hidden="true">
      <Skeleton className="size-14 rounded-2xl dv:rounded-xl" />
      <Skeleton className="h-4 w-12 rounded-md" />
    </li>
  )
}

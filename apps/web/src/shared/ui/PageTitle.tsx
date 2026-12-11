// 화면 제목 + 설명. 디비전은 제목을 헤더 h1 에만 두어(PDF 6.5) 여기서는 설명만 본문 첫 줄 14px 로 남긴다
export function PageTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="wall-plate mb-6 w-fit rounded-2xl px-1 dv:mb-4 dv:px-0">
      <h1 className="text-[clamp(24px,2.6vw,32px)]/tight max-sm:text-[32px]/tight font-bold tracking-[-0.03em] dv:hidden">{title}</h1>
      <p className="mt-2 text-muted dv:mt-0 dv:text-sm dv:text-fg-muted">{description}</p>
    </div>
  )
}

// 위젯이 그려질 크기 — 홈 보드와 위젯(패널)이 함께 쓰는 약속

/** 넓은 화면 칸 판에서 그려진 크기 — 위젯이 내용을 얼마나 보여줄지 정한다(features/home/lib/widgetLayout 의 PX) */
export type WidgetSize = 's' | 'm' | 'l' | 'xl'

/** 좁은 화면에서 고르는 크기(4칸 격자의 칸 수 또는 넓은 화면 크기 이름) */
export type StackSize = 's' | 'w' | 'm' | 'l' | '1x1' | '1x2' | '4x1' | '3x2' | '2x3'
/** 아주 작은 칸 — 아이콘 · 숫자 하나(1×1 · 1×2)나 한 줄 띠(4×1)만 들어간다(shared/ui 의 MiniPanel) */
export type MiniSize = '1x1' | '1x2' | '4x1'
export const isMini = (s: StackSize | undefined): s is MiniSize => s === '1x1' || s === '1x2' || s === '4x1'

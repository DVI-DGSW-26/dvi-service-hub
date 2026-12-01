/**
 * 디비전 디자인(PDF 7.4 버튼 · 7.5 입력 · 7.9 배지)의 dv: 변형 묶음 — 클래식 클래스 '옆에' 덧붙인다. 클래식 화면에는 걸리지 않는다.
 * 크기(DV_SIZE)와 종류(DV_BUTTON)를 따로 골라 붙인다. 예) `${클래식 클래스} ${DV_SIZE.md} ${DV_BUTTON.primary}`
 * 클래식의 hover: · disabled: 는 우선순위가 높아 dv: 만으로는 못 덮으므로 dv:hover: · dv:disabled: 로 다시 정한다.
 */

/** 버튼 높이 — Small 36 · Default 40 · Large 48, 모서리 6px, 아이콘과 글자 사이 6px */
export const DV_SIZE = {
  sm: 'dv:h-9 dv:min-h-0 dv:gap-1.5 dv:rounded-md dv:px-3 dv:py-0 dv:text-xs dv:font-medium dv:[&>svg]:size-4',
  md: 'dv:h-10 dv:min-h-0 dv:gap-1.5 dv:rounded-md dv:px-4 dv:py-0 dv:text-sm dv:font-semibold dv:[&>svg]:size-[18px]',
  lg: 'dv:h-12 dv:min-h-0 dv:gap-1.5 dv:rounded-md dv:px-4 dv:py-0 dv:text-base dv:font-semibold dv:[&>svg]:size-[18px]',
} as const

/** 비활성은 불투명도가 아니라 바탕 · 글자색으로 */
const OFF = 'dv:disabled:cursor-not-allowed dv:disabled:opacity-100 dv:disabled:bg-surface-3 dv:disabled:text-fg-faint dv:disabled:shadow-none dv:disabled:ring-transparent'

/** 누를 때 줄어드는 효과는 디비전에서 끈다 — 클래식 active:scale-95 · 90 은 우선순위가 높아 dv:active: 로 덮는다 */
const PRESS = 'dv:active:scale-100'

/** 버튼 종류 (모두 PRESS 포함 — DV_ICON_BUTTON 은 ghost 를 쓰니 함께 적용) */
export const DV_BUTTON = {
  primary: `dv:bg-brand dv:text-on-brand dv:shadow-none dv:ring-0 dv:hover:bg-brand-hover dv:hover:brightness-100 ${PRESS} ${OFF}`,
  secondary: `dv:bg-surface dv:text-fg-muted dv:shadow-none dv:ring-1 dv:ring-line-strong dv:hover:bg-surface-2 dv:hover:text-fg ${PRESS} ${OFF}`,
  danger: `dv:bg-danger-fill dv:text-on-brand dv:shadow-none dv:ring-0 dv:hover:bg-danger-hover dv:hover:brightness-100 ${PRESS} ${OFF}`,
  dangerOutline: `${PRESS} dv:bg-transparent dv:text-danger-fg dv:shadow-none dv:ring-1 dv:ring-danger-fill dv:hover:bg-danger-soft dv:hover:text-danger-fg dv:disabled:cursor-not-allowed dv:disabled:opacity-100 dv:disabled:bg-transparent dv:disabled:text-fg-faint dv:disabled:ring-line`,
  ghost: `${PRESS} dv:bg-transparent dv:text-fg-muted dv:shadow-none dv:ring-0 dv:hover:bg-surface-2 dv:hover:text-fg dv:disabled:cursor-not-allowed dv:disabled:opacity-100 dv:disabled:bg-transparent dv:disabled:text-fg-faint`,
} as const

/** 아이콘만 있는 Ghost 버튼 — 40×40, 8px 모서리, 아이콘 20px (모달 닫기 · 넘기기) */
export const DV_ICON_BUTTON = `dv:size-10 dv:rounded-lg dv:[&>svg]:size-5 ${DV_BUTTON.ghost}`

/** 입력칸 — 높이 40, 6px 모서리, 1px line-strong, 바탕 surface, 14px, 초점은 brand 테두리 + 1px brand 링 */
export const DV_CONTROL =
  'dv:h-10 dv:rounded-md dv:bg-surface dv:px-3 dv:py-0 dv:text-sm dv:ring-1 dv:ring-line-strong dv:placeholder:text-fg-subtle dv:hover:ring-fg-subtle dv:focus:bg-surface dv:focus:ring-2 dv:focus:ring-brand dv:aria-invalid:ring-danger-fill dv:disabled:cursor-not-allowed dv:disabled:bg-surface-2 dv:disabled:text-fg-faint'

/** 상태 배지 · 칩 — 높이 24, 좌우 8px, 12px Medium, 원형 */
export const DV_CHIP = 'dv:h-6 dv:inline-flex dv:items-center dv:rounded-full dv:px-2 dv:py-0 dv:text-xs dv:font-medium dv:leading-5 dv:whitespace-nowrap dv:flex-none'

/** 상태별 -soft 바탕 + -fg 글자 + -line 테두리 (PDF 4.2 · 7.9). 맞는 상태가 없으면 neutral */
export const DV_TONE = {
  brand: 'dv:bg-brand-soft dv:text-brand-fg dv:ring-1 dv:ring-brand-line',
  info: 'dv:bg-info-soft dv:text-info-fg dv:ring-1 dv:ring-info-line',
  success: 'dv:bg-success-soft dv:text-success-fg dv:ring-1 dv:ring-success-line',
  warn: 'dv:bg-warn-soft dv:text-warn-fg dv:ring-1 dv:ring-warn-line',
  danger: 'dv:bg-danger-soft dv:text-danger-fg dv:ring-1 dv:ring-danger-line',
  neutral: 'dv:bg-surface-2 dv:text-fg-muted dv:ring-1 dv:ring-line',
} as const

/** 모달 머리(PDF 7.8) — 좌우 24 · 상하 20, 오른쪽은 닫기 버튼 자리. 클래식의 p-6 pr-16 sm:p-8 sm:pr-20 옆에 */
export const DV_MODAL_HEAD = 'dv:px-6 dv:py-5 dv:pr-16 dv:sm:px-6 dv:sm:py-5 dv:sm:pr-16'
/** 모달 제목 위 작은 글씨(어느 패널 · 어느 서비스) — 캡션 */
export const DV_MODAL_EYEBROW = 'dv:text-xs dv:font-medium dv:text-fg-muted'
/** 모달 제목 — 20px SemiBold */
export const DV_MODAL_TITLE = 'dv:mt-1 dv:text-xl/snug dv:font-semibold dv:tracking-normal'

/** 카드 안에서 누르는 칸(빠른 바로가기 · 웹/앱 고르기 등) — 8px 모서리, surface-2, 올리면 테두리 line-strong (PDF 7.7 클릭 가능한 카드) */
export const DV_TILE = 'dv:rounded-lg dv:bg-surface-2 dv:ring-line dv:hover:bg-surface-2 dv:hover:ring-line-strong'
/** 그 칸 안의 아이콘 칸 — 40px, 바탕 surface + 아이콘 fg-muted (brand 를 아이콘 기본색으로 쓰지 않는다) */
export const DV_TILE_ICON = 'dv:size-10 dv:rounded-lg dv:bg-surface dv:text-fg-muted dv:ring-1 dv:ring-line dv:group-hover:bg-surface dv:group-hover:text-fg'

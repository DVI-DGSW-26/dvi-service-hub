// 홈 밖 바탕 위 글자 받침의 하한 — 흐린 배경 그림 위에 바로 놓인 글자(화면 설명 · 보기 전환 등, 카드 밖)가 대비를 지키게(styles/home.css 의 .wall-plate).
// React 없이 값만 다룬다(node --test 가 직접 읽는다).

type Rgb = ArrayLike<number>

/** sRGB(0~255) 한 칸의 상대 휘도(WCAG) */
const lum = (c: Rgb, i = 0) => {
  const ch = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * ch(c[i]) + 0.7152 * ch(c[i + 1]) + 0.0722 * ch(c[i + 2])
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/**
 * 그림의 칸들(px, RGBA 차례) 어디에 바탕색(bg)을 a 만큼 덮어도(브라우저처럼 sRGB 값으로 섞는다) 흐린 글자(text)가 target 대비를 넘는 가장 작은 a(0.01 단위).
 * 다크에서 밝은 그림(sand 등) · 라이트에서 어두운 그림(night 등)일수록 커진다. 화면 전체 덮개가 아니라 글자 뒤 받침에만 쓴다(덮개가 이미 가린 만큼은 뺀다).
 * target 은 4.5 에 여유를 둔 값 — 보기 전환 글자는 받침 위에 옅은 면(bg-subtle)이 한 겹 더 있다(4.6 이면 4.18).
 * 0 부터 올리며 처음 넘는 값을 쓴다 — 홈 밖 흐린 글자색(styles/home.css 의 --color-muted-wall)은 바탕과 반대쪽 끝(다크의 흰색 · 라이트의 검은색)과는 덮개 없이 target 을 못 넘어, 처음 넘는 값이 곧 하한이다
 */
export function veilFloor(px: Rgb, bg: Rgb, text: Rgb, target = 5.5): number {
  const t = lum(text)
  let a = 0
  for (let i = 0; i < px.length; i += 4) {
    const under = () => lum([0, 1, 2].map((j) => bg[j] * a + px[i + j] * (1 - a)))
    while (a < 1 && ratio(t, under()) < target) a = Math.min(1, +(a + 0.01).toFixed(2))
  }
  return a
}

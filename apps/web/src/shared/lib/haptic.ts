import { native } from './native'

/**
 * 짧은 진동(햅틱). 앱(1.4.0 부터)은 진동 플러그인으로 바로 울린다. 웹 브라우저 · 옛 앱은 navigator.vibrate 로, iOS Safari 에는 그것이 없어 아무것도 하지 않는다.
 * Chrome · 옛 앱 WebView 는 페이지를 탭한 적이 없으면(sticky user activation) 진동을 막는데, 터치는 손을 뗄 때에야 탭이 된다 —
 * 앱을 켜고 처음 길게 누른 순간은 막힌다. 그때는 같은 누름의 contextmenu(길게 누름 제스처, 탭으로 친다)에 한 번 울린다.
 * 그 전에 손을 떼면 울리지 않는다
 */
export function haptic(ms: number) {
  if (native.hasHaptics()) {
    void native.vibrate(ms).catch(() => undefined)
    return
  }
  if (!('vibrate' in navigator)) return
  if (navigator.userActivation.hasBeenActive) {
    navigator.vibrate(ms)
    return
  }
  const late = () => navigator.vibrate(ms)
  addEventListener('contextmenu', late, { once: true, capture: true })
  addEventListener('pointerup', () => removeEventListener('contextmenu', late, true), { once: true, capture: true })
}

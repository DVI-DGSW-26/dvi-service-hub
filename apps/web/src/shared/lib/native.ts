// 웹 ↔ 앱(apps/mobile) 약속 — 앱(WebView)이 페이지에 넣어 주는 Capacitor 통로로 앱 기능을 부른다.
// @capacitor/core 를 들이지 않고 그 통로를 바로 쓴다. 웹 브라우저에는 통로가 없어 부르지 않는다.
// 이름 · 인자 · 오류 코드는 앱 쪽(@CapacitorPlugin · @PluginMethod)과 같아야 한다 — 표는 docs/adr/0007-mobile-capacitor.md

// window 대신 globalThis 로 읽는다 — 브라우저에서는 같은 것이고, DOM 타입이 없는 Node 테스트에서도 읽힌다
declare global {
  var Capacitor:
    | {
        nativePromise: (plugin: string, method: string, options?: object) => Promise<unknown>
        /** 앱에 든 네이티브 플러그인 — 앱이 페이지에 넣는다(Capacitor.Plugins 는 @capacitor/core 가 채워 웹에서는 비어 있다) */
        PluginHeaders?: { name: string }[]
        /** content:// 주소를 WebView 가 읽는 주소(허브 주소의 /_capacitor_content_/…)로 — 앱이 페이지에 넣는다 */
        convertFileSrc?: (path: string) => string
      }
    | undefined
}

/** 앱 안에서 열렸는지 — 웹 브라우저에는 globalThis.Capacitor 가 없다 */
export const inApp = () => globalThis.Capacitor !== undefined

/** 앱 업데이트(AppUpdate.install)가 사용자 때문에 멈췄을 때의 오류 코드 — 그 밖의 실패는 코드가 없다 */
export const INSTALL_STOPPED = ['NO_PERMISSION', 'CANCELLED']

/** 앱에 그 이름의 네이티브 플러그인이 있는지 — 웹 브라우저 · 그 플러그인이 없는 옛 앱은 false */
const hasPlugin = (name: string) => globalThis.Capacitor?.PluginHeaders?.some((p) => p.name === name) === true

/** 앱이 고른 이미지(content:// 주소)를 File 로 — WebView 가 앱을 거쳐 읽는다 */
async function readContent(uri: string): Promise<File> {
  const res = await fetch(globalThis.Capacitor?.convertFileSrc?.(uri) ?? uri)
  if (!res.ok) throw new Error(`이미지를 읽지 못했다(${res.status})`)
  const blob = await res.blob()
  return new File([blob], 'image', { type: blob.type })
}

/** 웹 브라우저에서 부르면 거절한다 — 부르는 쪽이 inApp() 으로 먼저 거르거나 catch 로 넘긴다 */
function call<T = void>(plugin: string, method: string, options?: object): Promise<T> {
  const cap = globalThis.Capacitor
  return cap ? (cap.nativePromise(plugin, method, options) as Promise<T>) : Promise.reject(new Error('앱 밖에서는 부를 수 없다'))
}

export const native = {
  /** 첫 화면을 그렸으니 스플래시를 내린다(Capacitor SplashScreen) */
  hideSplash: () => call('SplashScreen', 'hide'),
  /** 깔린 앱의 버전 — build 는 versionCode(Capacitor App) */
  appInfo: () => call<{ build: string }>('App', 'getInfo'),
  /** 허브의 APK 를 받아 스스로 업데이트한다(AppUpdatePlugin). 허브 주소가 아니면 거절한다. 오류 코드는 INSTALL_STOPPED */
  installApk: (url: string) => call('AppUpdate', 'install', { url }),
  /** 상태 표시줄 · 아래 내비 바의 아이콘 색 — DARK 는 어두운 바탕용 밝은 아이콘(Capacitor 8 코어 SystemBars) */
  setBarStyle: (style: 'DARK' | 'LIGHT') => call('SystemBars', 'setStyle', { style }),
  /** 창 바탕색 '#rrggbb'(HubThemePlugin) — WebView 140 아래에서 바 뒤를 칠한다 */
  setWindowBackground: (color: string) => call('HubTheme', 'setBackground', { color }),
  /** 앱(1.4.0 부터)에 진동 플러그인(@capacitor/haptics)이 있는지 — 웹 브라우저 · 옛 앱은 false */
  hasHaptics: () => hasPlugin('Haptics'),
  /** 진동 ms. 탭한 적이 없어도 바로 울린다(navigator.vibrate 는 막힌다). 짧은 진동이라 Android 가 터치 진동으로 쳐서, 휴대폰의 터치 진동이 꺼져 있으면 울리지 않는다 */
  vibrate: (duration: number) => call('Haptics', 'vibrate', { duration }),
  /** 앱(1.4.0 다음 버전부터)에 배경 이미지를 갤러리 · Google 포토 두 갈래로 고르는 플러그인(PhotoPickerPlugin)이 있는지 — 웹 브라우저 · 옛 앱은 false */
  hasPhotoPicker: () => hasPlugin('PhotoPicker'),
  /** Google 포토가 깔려 있는지 — 없으면 그 갈래를 감춘다 */
  photoSources: () => call<{ googlePhotos: boolean }>('PhotoPicker', 'sources'),
  /** 갤러리(시스템 사진 고르기) · Google 포토로 이미지 하나를 고른다. 닫으면 null, 못 읽으면 거절 */
  pickPhoto: async (from: PhotoSource): Promise<File | null> => {
    const { uri } = await call<{ uri?: string }>('PhotoPicker', 'pick', { from })
    return uri ? readContent(uri) : null
  },
}

export type PhotoSource = 'gallery' | 'googlePhotos'

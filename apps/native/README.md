# apps/native — React Native 실험 앱

허브 홈의 인사 카드와 오늘 일정을 React Native(Expo SDK 58, RN 0.88.1)로 그려 보는 실험 앱입니다. Android 만 만들고, 패키지 이름은 `com.dviind.servicehub.rn` 입니다. 운영 휴대폰 앱은 계속 `apps/mobile`(Capacitor)이며, 이 앱은 배포하지 않습니다.

## 실행

Metro 는 8088 포트에서 뜹니다. 목업 데이터로 보려면 `pnpm --filter @dvi/native mock`(앱까지 빌드해 깔려면 `pnpm --filter @dvi/native android:mock`), 실제 허브에 붙이려면 `pnpm --filter @dvi/native start` 를 씁니다. 목업에서는 로그인 없이 김지현 계정으로 홈이 보이고, 인사 문구는 웹 목업과 비교하기 쉽도록 늘 첫 번째 것을 고릅니다.

debug 앱은 기본으로 8081 포트를 찾습니다. 에뮬레이터에서는 앱의 Dev 메뉴에서 번들 주소를 `10.0.2.2:8088` 로 바꾸거나, 앱 설정 파일의 `debug_http_host` 를 같은 값으로 적어 둡니다.

## 빌드

`pnpm --filter @dvi/native prebuild` 로 `android/` 를 만든 뒤 `android` 폴더에서 `gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64` 를 실행합니다. `android/` 는 매번 새로 만드는 폴더라 커밋하지 않습니다.

Windows 에서는 두 가지를 지켜야 빌드가 끝납니다. 첫째, Android SDK 에 CMake 3.31.6 을 설치해 둡니다(`sdkmanager "cmake;3.31.6"`). 기본 CMake 의 ninja 는 260자가 넘는 경로를 읽지 못하는데, `plugins/withReleaseSigning.js` 가 3.31.6 이 있으면 prebuild 때 `local.properties` 에 적어 줍니다. 둘째, ABI 를 네 개 모두 한꺼번에 빌드하면 ninja 가 "build.ninja still dirty" 로 멈추므로 위처럼 필요한 ABI 만 고릅니다.

release APK 는 저장소 밖 `~/.dvi-keys-exp/native-exp.properties` 의 실험 키로 서명합니다. 이 파일이 없으면 디버그 키로 서명됩니다. 운영 앱의 키(`~/.dvi-keys`)는 쓰지 않습니다.

## 로그인

웹의 앱 로그인(PKCE)을 그대로 씁니다. Custom Tab 으로 `/api/auth/login?app=<challenge>` 를 열고, `com.dviind.servicehub://auth` 로 돌아온 ticket 과 verifier 를 `/api/auth/app` 에 보내 쿠키를 받습니다. 운영 앱과 같은 돌아오는 주소를 쓰므로, 한 기기에 두 앱이 함께 깔려 있으면 Android 가 어느 앱으로 돌아갈지 묻거나 운영 앱으로 갈 수 있습니다. 시험할 때는 운영 앱을 지운 기기를 씁니다.

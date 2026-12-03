// release APK 를 실험 키로 서명한다 — prebuild 가 만드는 android/app/build.gradle 에 signingConfigs.release 를 넣는다.
// 키는 저장소 밖 ~/.dvi-keys-exp/native-exp.properties(storeFile · storePassword · keyAlias · keyPassword)에 있다.
// 운영 앱(apps/mobile)의 키(~/.dvi-keys)와 다르다. 파일이 없으면 Expo 기본(디버그 키)으로 서명된다.
//
// Windows 에서는 SDK 의 CMake 3.31.6 이 있으면 android/local.properties 에 cmake.dir 로 적는다.
// 기본 CMake(3.22)의 ninja 는 260자 넘는 경로를 못 읽어 expo-modules-core 빌드가 멈춘다.
const fs = require('fs')
const path = require('path')
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins')

const RELEASE = `
        release {
            def props = new Properties()
            def f = new File(System.getProperty('user.home'), '.dvi-keys-exp/native-exp.properties')
            if (f.exists()) {
                f.withInputStream { props.load(it) }
                storeFile new File(f.parentFile, props['storeFile'])
                storePassword props['storePassword']
                keyAlias props['keyAlias']
                keyPassword props['keyPassword']
            }
        }`

const withSigning = (config) =>
  withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents
    if (g.includes('.dvi-keys-exp')) return c
    g = g.replace(/signingConfigs \{/, (m) => m + RELEASE)
    // buildTypes.release 의 signingConfig(기본은 debug)만 바꾼다
    g = g.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, '$1signingConfig new File(System.getProperty("user.home"), ".dvi-keys-exp/native-exp.properties").exists() ? signingConfigs.release : signingConfigs.debug')
    c.modResults.contents = g
    return c
  })

const withLongPathCmake = (config) =>
  withDangerousMod(config, [
    'android',
    (c) => {
      const sdk = process.env.ANDROID_HOME ?? (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'))
      const cmake = sdk && path.join(sdk, 'cmake', '3.31.6')
      if (process.platform !== 'win32' || !cmake || !fs.existsSync(cmake)) return c
      const esc = (p) => p.replace(/\\/g, '\\\\').replace(/:/g, '\\:')
      fs.writeFileSync(path.join(c.modRequest.platformProjectRoot, 'local.properties'), `sdk.dir=${esc(sdk)}\ncmake.dir=${esc(cmake)}\n`)
      return c
    },
  ])

module.exports = (config) => withLongPathCmake(withSigning(config))

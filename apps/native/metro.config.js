// Expo 기본 설정이 모노레포(워크스페이스 루트 · packages/core)를 이미 본다.
// 더하는 것 하나 — react · react-native · react-query 는 어디서 가져오든 이 앱의 것 하나로.
// @dvi/core 는 react-query 를 자기 node_modules 에도 갖고 있어(개발용) 그대로 두면 QueryClient 가 둘이 된다.
const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const SINGLE = /^(react|react-native|@tanstack\/react-query)(\/.*)?$/
const fromApp = path.join(__dirname, 'index.ts')

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(SINGLE.test(moduleName) ? { ...context, originModulePath: fromApp } : context, moduleName, platform)

module.exports = config

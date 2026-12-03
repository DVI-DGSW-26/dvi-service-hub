// 코드 규칙 — 구조 · 방향 · 크기는 docs/adr/0002-domain-modules.md
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import importX from 'eslint-plugin-import-x'
import boundaries from 'eslint-plugin-boundaries'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import globals from 'globals'

// 기능(features/*) 루트에는 index 하나만(shared 묶음은 평평하게 둔다), 하위 폴더에는 index 를 두지 않는다
const MODULE_ROOT = /[\\/]src[\\/]features[\\/][^\\/]+[\\/]([^\\/]+)$/
const NESTED_INDEX = /[\\/]src[\\/](features|shared)[\\/][^\\/]+[\\/].+[\\/]index\.tsx?$/
const MODULE_INDEX = (types) => [{ types, internalPath: 'index.{ts,tsx}' }]

const structure = {
  rules: {
    'module-root': {
      meta: { type: 'problem', messages: { root: '기능 루트에는 index.ts 만 둔다 — {{name}} 는 하위 폴더로', nested: '하위 폴더에는 index 를 두지 않는다 — 모듈의 index 하나로 내보낸다' } },
      create(context) {
        return {
          Program(node) {
            const root = MODULE_ROOT.exec(context.filename)
            if (root && !/^index\.tsx?$/.test(root[1])) context.report({ node, messageId: 'root', data: { name: root[1] } })
            if (NESTED_INDEX.test(context.filename)) context.report({ node, messageId: 'nested' })
          },
        }
      },
    },
  },
}

export default tseslint.config(
  // public 은 손대지 않고 내보내는 파일이다. 서비스 워커(public/sw.js)만 운영 동작을 정해 검사한다
  { ignores: ['dist', 'node_modules', '.agents', '.claude', 'docs', 'public/**/*', '!public/sw.js'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    // 쓸모없어진 eslint-disable 은 에러 — 고친 뒤 남은 주석이 다른 위반을 가리지 않게
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // onClick={() => setOpen(false)} 같은 한 줄 화살표는 이 코드베이스의 관례
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  // node:test 의 test() 는 Promise 를 돌려주지만 러너가 기다린다. 테스트의 ! 는 실패하면 그 자리에서 터지는 게 맞다
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  { files: ['**/*.js', '**/*.cjs', '**/*.mjs'], ...tseslint.configs.disableTypeChecked },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  // 손으로 돌리는 운영 스크립트(scripts/smoke.mjs) · public/sw.js 에 덮어쓰는 긴급 정지 서비스 워커
  { files: ['scripts/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['scripts/sw-kill.js', 'public/sw.js'], languageOptions: { globals: globals.serviceworker } },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    extends: [reactHooks.configs.flat['recommended-latest'], reactRefresh.configs.vite, jsxA11y.flatConfigs.recommended],
  },
  // Vercel Edge 함수(api · lib · middleware)는 워크스페이스 패키지를 묶지 못한다(941244d) — @dvi/core 를 가져오지 않는다.
  // api/switcher 가 읽는 systems/lib/services.ts 도 같다: 코어에서는 타입만(import type — 번들에서 지워진다)
  {
    files: ['api/**/*.ts', 'lib/**/*.ts', 'middleware.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['@dvi/*'], message: 'Edge 함수는 워크스페이스 패키지를 묶지 못한다 (941244d)' }] }] },
  },
  {
    files: ['src/features/systems/lib/services.ts'],
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns: [{ group: ['@dvi/*'], allowTypeImports: true, message: 'api/switcher(Edge)가 읽는 파일 — 코어에서는 타입만' }] }] },
  },
  // 크기 · 한 가지 일
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
    },
  },
  // 컴포넌트는 JSX 의 조건부 렌더링(&& · ? :)이 하나하나 분기로 세여 복잡도가 부풀어 오른다 — 크기는 함수 길이 · 파일 줄 수로 본다
  { files: ['src/**/*.tsx'], rules: { complexity: 'off' } },
  // 테스트 · 목업(dev:mock · preview 전용)은 화면 코드가 아니라 함수 크기를 보지 않는다. 파일 400줄은 그대로
  {
    files: ['**/*.test.ts', 'src/mocks/**'],
    rules: { complexity: 'off', 'max-lines-per-function': 'off', 'max-params': 'off' },
  },
  // 순환 · 중복 가져오기
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'import-x': importX },
    settings: { ...importX.flatConfigs.typescript.settings, 'import-x/resolver-next': [createTypeScriptImportResolver({ project: './tsconfig.app.json' })] },
    rules: {
      'import-x/no-cycle': 'error',
      'import-x/no-self-import': 'error',
      'import-x/no-duplicates': 'error',
    },
  },
  // 구조 · 의존 방향(app · switcher · mocks → features → shared)
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries, structure },
    settings: {
      'import/resolver': { typescript: { project: './tsconfig.app.json' } },
      'boundaries/include': ['src/**/*.{ts,tsx}'],
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'switcher', pattern: 'src/switcher' },
        { type: 'mocks', pattern: 'src/mocks' },
        { type: 'feature', pattern: 'src/features/*', capture: ['name'] },
        { type: 'shared', pattern: 'src/shared/*', capture: ['name'] },
      ],
    },
    rules: {
      'structure/module-root': 'error',
      'boundaries/no-unknown-files': 'error',
      // 다른 기능 · shared 묶음은 index 로만 — 같은 묶음 안은 검사하지 않는다(checkInternals 기본값 false)
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            { from: { element: { type: 'app' } }, allow: { to: { element: [{ type: 'mocks' }, ...MODULE_INDEX(['feature', 'shared'])] } } },
            { from: { element: { type: 'mocks' } }, allow: { to: { element: MODULE_INDEX(['feature', 'shared']) } } },
            { from: { element: { type: 'switcher' } }, allow: { to: { element: MODULE_INDEX(['feature', 'shared']) } } },
            // 기능 → mocks 는 개발 서버의 목업 사용자(account 의 auth)뿐 — 운영 빌드에서는 쓰지 않는다
            { from: { element: { type: 'feature' } }, allow: { to: { element: [{ type: 'mocks' }, ...MODULE_INDEX(['feature', 'shared'])] } } },
            { from: { element: { type: 'shared' } }, allow: { to: { element: MODULE_INDEX(['shared']) } } },
          ],
        },
      ],
    },
  },
)

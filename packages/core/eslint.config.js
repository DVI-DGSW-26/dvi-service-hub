// 공유 코어의 코드 규칙 — 웹(apps/web/eslint.config.js)과 같은 크기 규칙에, 플랫폼을 모르게 하는 규칙을 더한다
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import boundaries from 'eslint-plugin-boundaries'

export default tseslint.config(
  { ignores: ['node_modules'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'max-lines': ['error', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
      // 화면 · 브라우저 · http 라이브러리는 앱이 맡는다 — 코어는 주입받은 Http 만 쓴다
      'no-restricted-imports': [
        'error',
        {
          paths: ['react-dom', 'axios', 'react-native'].map((name) => ({ name, message: '코어는 플랫폼을 모른다 — 앱에 두거나 주입받는다' })),
          patterns: [{ group: ['@/*', '**/apps/**'], message: '코어는 앱 코드를 가져오지 않는다' }],
        },
      ],
    },
  },
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off', '@typescript-eslint/no-non-null-assertion': 'off', 'max-lines-per-function': 'off' },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  // 의존 방향: index → domains → format → i18n · shared. 아래 층은 위 층을 모른다
  {
    files: ['src/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*.ts'],
      'boundaries/elements': [
        { type: 'domain', pattern: 'src/domains' },
        { type: 'format', pattern: 'src/format' },
        { type: 'i18n', pattern: 'src/i18n' },
        { type: 'shared', pattern: 'src/shared' },
        // 위 묶음에 들지 않는 src 바로 아래 파일 — 공개 API(index.ts) 하나다. 앞에서부터 맞춰 보므로 맨 끝에 둔다
        { type: 'entry', pattern: 'src' },
      ],
    },
    rules: {
      'boundaries/no-unknown-files': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            { from: { element: { type: 'entry' } }, allow: { to: { element: [{ type: 'domain' }, { type: 'format' }, { type: 'i18n' }, { type: 'shared' }] } } },
            { from: { element: { type: 'domain' } }, allow: { to: { element: [{ type: 'format' }, { type: 'i18n' }, { type: 'shared' }] } } },
            { from: { element: { type: 'format' } }, allow: { to: { element: [{ type: 'i18n' }, { type: 'shared' }] } } },
          ],
        },
      ],
    },
  },
)

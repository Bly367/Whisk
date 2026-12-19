const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintConfigPrettier = require('eslint-config-prettier');

module.exports = defineConfig([
  globalIgnores([
    'dist/*',
    'web-build/*',
    '.expo/*',
    'coverage/*',
    'android/*',
    'ios/*',
    'node_modules/*',
  ]),
  expoConfig,
  eslintConfigPrettier,
  {
    files: ['**/__tests__/**/*.[jt]s?(x)', '**/*.{test,spec}.[jt]s?(x)'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
  },
  {
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    files: ['data/database.ts', 'import/adapters/ocrAdapter.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);

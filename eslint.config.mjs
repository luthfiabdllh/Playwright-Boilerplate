import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      '.features-gen/',
      'playwright-report/',
      'cucumber-report/',
      'test-results/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['steps/**/*.ts', 'pages/**/*.ts', 'fixtures/**/*.ts', 'support/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // Steps assert through page objects (`await loginPage.expectX()`)
      'playwright/expect-expect': 'off',
      // Waiting on network idle is flaky with Next (HMR, refetching): assert on the UI instead
      'playwright/no-networkidle': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
    },
  },
  {
    // Given/When/Then from playwright-bdd run inside the generated tests
    files: ['steps/**/*.ts'],
    rules: { 'playwright/no-standalone-expect': 'off' },
  },
  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    // Node scripts (scripts/, config files)
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
);

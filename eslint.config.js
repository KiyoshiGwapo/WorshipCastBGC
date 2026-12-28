import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'out',
      'release',
      'node_modules',
      'coverage',
      'playwright-report',
      'test-results',
      'Temporary Folders',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // `any` is allowed only with a comment that explains why it is needed.
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'smart'],
      'no-console': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: [
      'electron/**/*.ts',
      'shared/**/*.ts',
      'scripts/**/*.mjs',
      'tests/**/*.{ts,tsx}',
      '*.config.{ts,js}',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    // The LAN pages are plain browser scripts; `WC` is the helper global from common.js.
    files: ['public/**/*.js'],
    languageOptions: {
      globals: { ...globals.browser, WC: 'readonly' },
    },
  },
);

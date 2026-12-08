import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import prettier from 'eslint-plugin-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import quality from './eslint-rules/index.cjs';

const testFiles = [
  '**/*{.,-}{test,spec}.{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
  '**/{__tests__,__mocks__,fixtures,mocks}/**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
];

export default defineConfig([
  {
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.node,
        ...globals.browser,
        ...globals.es2021,
      },
    },
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    plugins: {
      prettier,
    },
    rules: {
      camelcase: 'off',
      'no-console': 'off',
      'no-shadow': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn', // baseline: 21
      '@typescript-eslint/no-dynamic-delete': 'warn', // baseline: 9
      '@typescript-eslint/no-unused-expressions': 'warn', // baseline: 2
      '@typescript-eslint/no-extraneous-class': 'warn', // baseline: 1
      'prettier/prettier': 'error',
    },
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}'],
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver()],
    },
    rules: {
      'import-x/no-unresolved': 'error',
      'import-x/no-duplicates': 'error',
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: ['./src/app/**/*', './src/components/**/*'],
              from: './src/workers/**/*',
            },
            {
              target: ['./src/lib/**/*', './src/workers/**/*'],
              from: ['./src/app/**/*', './src/components/**/*'],
            },
            {
              target: './src/components/**/*',
              from: './src/app/**/*',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}'],
    plugins: { quality },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-var': 'error',
      'prefer-const': 'warn', // baseline: 9
      // The size and complexity budget is all "warn" on purpose. These
      // numbers are a conversation starter about factoring, not a gate --
      // promote one to "error" once the count for it reaches zero.
      complexity: ['warn', 12],
      'max-depth': ['warn', 4],
      'max-statements': ['warn', 20],
      'max-params': ['warn', 4],
      'max-lines-per-function': [
        'warn',
        { max: 150, skipBlankLines: true, skipComments: true },
      ],
      'max-nested-callbacks': ['warn', 3],
      'quality/max-lines': ['warn', { max: 350 }], // baseline: 33 production files > 350 lines
      'quality/no-direct-console': [
        'warn',
        { logger: 'logger (from @/lib/logger)' },
      ], // baseline: 392 direct console calls
      'quality/no-direct-data-access': [
        'warn',
        {
          modules: ['@/lib/prisma', '../lib/prisma'],
          bindings: ['prisma'],
          layers: ['/src/app/', '/src/components/'],
          extensions: ['.tsx'],
        },
      ], // baseline: 56 direct prisma imports in presentation/route layer
    },
  },
  {
    // The log adapter itself. Placed after the block that turns
    // quality/no-direct-console on so flat config applies "off" last.
    files: ['src/lib/logger.ts'],
    rules: {
      'quality/no-direct-console': 'off',
    },
  },
  {
    // The same file budget for test files, at "warn". Placed after the
    // "error" block for flat config ordering.
    files: testFiles,
    plugins: { quality },
    rules: {
      'quality/max-lines': ['warn', { max: 350, includeTests: true }], // baseline: 1 test file > 350 lines
    },
  },
  {
    files: testFiles,
    rules: {
      'max-statements': 'off',
      'max-lines-per-function': 'off',
      'max-nested-callbacks': 'off',
      'import-x/no-restricted-paths': 'off',
    },
  },
  {
    files: ['eslint-rules/**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'readonly', require: 'readonly' },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  globalIgnores([
    '**/coverage/**',
    '**/dist/**',
    '**/.next/**',
    '**/node_modules/**',
    '**/public/uploads/**',
    '**/.claude/**',
    '**/.worktrees/**',
    'build/**',
    '**/*.tsbuildinfo',
    'package-lock.json',
    'src/generated/**',
  ]),
]);

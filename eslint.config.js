import { builtinModules } from 'node:module';
import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/coverage/**', '**/generated/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['packages/*/src/**/*.ts'],
    rules: {
      // Loading types through an explicit import can bypass types: [] in tsconfig.
      'no-restricted-imports': [
        'error',
        {
          paths: builtinModules.filter((name) => !name.startsWith('node:')),
          patterns: ['node:*', ...builtinModules.map((name) => name + '/*')],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'fetch', 'process', 'console'],
    },
  },
];

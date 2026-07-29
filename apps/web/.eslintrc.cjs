/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
  },
  plugins: ['@typescript-eslint', 'react-hooks'],
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
  env: { browser: true, es2022: true },
  ignorePatterns: ['dist', 'node_modules'],
  rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'off',
  },
  overrides: [
    {
      files: ['src/domain/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['@/application/*', '@/presentation/*', '@/infrastructure/*', '@/app/*'],
                message: 'domain/ may only import from domain/',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/application/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['@/presentation/*', '@/app/*'],
                message: 'application/ must not import presentation or app/',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/presentation/ui/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: [
                  '@/domain/*',
                  '@/application/*',
                  '@/infrastructure/*',
                  '@/presentation/entity-configs/*',
                  '@/presentation/compositions/*',
                  '@/presentation/capabilities/*',
                  '@/presentation/surfaces/*',
                ],
                message: 'UI primitives must stay domain-ignorant',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/presentation/surfaces/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: [
                  '@/presentation/entity-configs/*',
                  '@/presentation/compositions/*',
                  '@/app/routing/*',
                ],
                message: 'Surfaces receive config via props — never import entity-configs or routes',
              },
            ],
          },
        ],
      },
    },
  ],
}

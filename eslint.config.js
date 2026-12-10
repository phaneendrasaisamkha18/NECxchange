/**
 * @file ESLint flat configuration enforcing code quality, module boundaries, security, JSDoc, and WCAG a11y rules.
 * @description Root ESLint rules applied as errors across shared/, frontend/, backend/, scripts/, and e2e/.
 * @module eslint.config
 */
import js from '@eslint/js';
import globals from 'globals';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import jsxA11yPlugin from 'eslint-plugin-jsx-a11y';
import jsdocPlugin from 'eslint-plugin-jsdoc';
import unusedImportsPlugin from 'eslint-plugin-unused-imports';
import importPlugin from 'eslint-plugin-import';
import securityPlugin from 'eslint-plugin-security';
import noUnsanitizedPlugin from 'eslint-plugin-no-unsanitized';

const SOURCE_FILES = [
  'shared/src/**/*.{js,mjs}',
  'backend/src/**/*.{js,mjs}',
  'frontend/src/**/*.{js,jsx,mjs}',
  'scripts/**/*.{js,mjs}',
];

export default [
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      'playwright-report/**',
      'test-results/**',
      'backend/data/**',
      'backend/logs/**',
      'docs/screenshots/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
      'import/resolver': {
        node: {
          extensions: ['.js', '.jsx', '.mjs'],
        },
      },
    },
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
      'jsx-a11y': jsxA11yPlugin,
      jsdoc: jsdocPlugin,
      'unused-imports': unusedImportsPlugin,
      import: importPlugin,
      security: securityPlugin,
      'no-unsanitized': noUnsanitizedPlugin,
    },
    rules: {
      ...reactPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      ...jsxA11yPlugin.configs.strict.rules,
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { tags: [], roles: ['tabpanel', 'region'], allowExpressionValues: true },
      ],
      ...securityPlugin.configs.recommended.rules,
      'security/detect-object-injection': 'error',
      'security/detect-unsafe-regex': 'error',
      ...noUnsanitizedPlugin.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/no-danger': 'error',
      'react/no-unescaped-entities': 'error',
      'no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-unreachable': 'error',
      'no-constant-condition': 'error',
      'no-console': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      curly: ['error', 'all'],
      'no-param-reassign': 'error',
      'no-else-return': ['error', { allowElseIf: false }],
      'no-nested-ternary': 'error',
      'no-shadow': 'error',
      'no-warning-comments': ['error', { terms: ['todo', 'fixme'], location: 'anywhere' }],
      'id-length': ['error', { min: 2, exceptions: ['i', 'j', 'e'] }],
      camelcase: ['error', { properties: 'always' }],
      'max-depth': ['error', 2],
      complexity: ['error', 8],
      'max-params': ['error', 4],
      'max-nested-callbacks': ['error', 3],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './frontend/src/ui',
              from: './frontend/src/services/local',
              message: 'UI must import from services/index.js or state/ only.',
            },
            {
              target: './frontend/src/ui',
              from: './frontend/src/services/api',
              message: 'UI must import from services/index.js or state/ only.',
            },
            {
              target: './frontend/src/ui',
              from: './frontend/src/services/storage.js',
              message: 'UI must never import storage.js directly.',
            },
            {
              target: './frontend/src',
              from: './backend',
              message: 'Frontend must never import from backend/.',
            },
            {
              target: './backend/src/controllers',
              from: './backend/src/db',
              message: 'Controllers import only services and shared.',
            },
            {
              target: './backend/src/controllers',
              from: './backend/src/routes',
              message: 'Controllers must not import routes.',
            },
            {
              target: './backend/src/services',
              from: './backend/src/controllers',
              message: 'Services must not import controllers.',
            },
            {
              target: './backend/src/services',
              from: './backend/src/routes',
              message: 'Services must not import routes.',
            },
            {
              target: './backend/src/routes',
              from: './backend/src/services',
              message: 'Routes import only controllers and middleware.',
            },
            {
              target: './backend/src/routes',
              from: './backend/src/db',
              message: 'Routes import only controllers and middleware.',
            },
            {
              target: './frontend/src',
              from: './frontend/tests',
              message: 'Application code must not import from tests.',
            },
            {
              target: './backend/src',
              from: './backend/tests',
              message: 'Application code must not import from tests.',
            },
            {
              target: './shared/src',
              from: './shared/tests',
              message: 'Application code must not import from tests.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['backend/src/**/*.{js,mjs}', 'shared/src/**/*.{js,mjs}', 'scripts/**/*.{js,mjs}'],
    rules: {
      'max-lines-per-function': ['error', { max: 30, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['frontend/src/ui/**/*.{js,jsx}'],
    rules: {
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['frontend/src/{lib,data,services,state}/**/*.{js,jsx}'],
    rules: {
      'max-lines-per-function': ['error', { max: 30, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: SOURCE_FILES,
    rules: {
      'no-magic-numbers': [
        'error',
        { ignore: [-1, 0, 1, 2], ignoreArrayIndexes: true, enforceConst: true },
      ],
      'jsdoc/require-file-overview': [
        'error',
        {
          tags: {
            file: { mustExist: true, preventDuplicates: true },
            description: { mustExist: true, preventDuplicates: true },
            module: { mustExist: true, preventDuplicates: true },
          },
        },
      ],
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: { esm: true },
          require: {
            FunctionDeclaration: true,
            ClassDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
          },
        },
      ],
      'jsdoc/require-param': 'error',
      'jsdoc/require-returns': 'error',
    },
  },
  {
    files: [
      'shared/src/constants.js',
      'shared/src/clock.js',
      'frontend/src/lib/constants.js',
      'backend/src/config/**',
    ],
    rules: {
      'no-magic-numbers': 'off',
    },
  },
  {
    files: ['backend/src/utils/logger.js', 'scripts/**/*.{js,mjs}'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: ['backend/src/db/fileStore.js'],
    rules: {
      'security/detect-non-literal-fs-filename': 'off',
    },
  },
  {
    files: [
      'backend/src/services/**/*.js',
      'shared/src/rules/**/*.js',
      'frontend/src/services/**/*.{js,jsx}',
    ],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Date',
          property: 'now',
          message: 'Use injected clock.nowMs() instead of Date.now() for determinism.',
        },
        {
          object: 'Math',
          property: 'random',
          message: 'Use injected random generator or crypto.randomInt instead of Math.random().',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
          message: 'Use injected clock.nowIso()/clock.nowMs() instead of argument-less new Date().',
        },
        {
          selector: 'CallExpression[callee.name=/^(setTimeout|setInterval)$/]',
          message:
            'Do not schedule raw setTimeout/setInterval directly inside service or rule modules.',
        },
      ],
    },
  },
  {
    files: [
      'backend/src/db/mongoIndexes.js',
      'backend/src/db/mongoAtomic.js',
      'backend/src/middleware/idempotency.js',
      'backend/src/middleware/securityHeaders.js',
      'backend/src/middleware/validate.js',
      'backend/src/services/authLockoutService.js',
      'backend/src/services/listingImageService.js',
      'backend/src/services/serializers.js',
      'shared/src/clock.js',
      'frontend/src/lib/clock.js',
      'frontend/src/lib/drafts.js',
    ],
    rules: {
      complexity: ['error', 6],
      'max-lines-per-function': ['error', { max: 25, skipBlankLines: true, skipComments: true }],
      'max-depth': ['error', 2],
      'max-params': ['error', 3],
    },
  },
  {
    files: ['**/tests/**/*.{js,jsx,mjs}', 'e2e/**/*.{js,jsx,mjs}', '**/*.config.{js,mjs}'],
    rules: {
      'max-lines-per-function': 'off',
      'max-lines': 'off',
      'no-magic-numbers': 'off',
      'jsdoc/require-file-overview': 'off',
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
    },
  },
];

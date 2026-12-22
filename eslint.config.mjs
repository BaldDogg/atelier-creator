import js from '@eslint/js';
import globals from 'globals';

export default [
  {ignores: ['src/vendor/**', 'src/assets/**', 'node_modules/**', 'dist/**']},
  {
    ...js.configs.recommended,
    files: ['src/**/*.mjs'],
    languageOptions: {ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser},
  },
  {
    ...js.configs.recommended,
    files: ['tools/**/*.mjs'],
    // Browser checks contain callbacks executed inside page.evaluate().
    languageOptions: {ecmaVersion: 'latest', sourceType: 'module', globals: {...globals.node, ...globals.browser}},
  },
];

module.exports = {
  root: true,
  env: { browser: true, es2022: true },
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
  ignorePatterns: ['dist/', 'coverage/'],
  extends: ['eslint:recommended', 'plugin:react/jsx-runtime'],
  plugins: ['react', 'react-hooks'],
  settings: { react: { version: 'detect' } },
  rules: {
    'react/jsx-uses-vars': 'error',
    'react/jsx-no-undef': 'error',
    'react/jsx-no-duplicate-props': 'error',
    'react-hooks/rules-of-hooks': 'error',
    'no-unused-vars': ['error', { args: 'after-used', ignoreRestSiblings: true }]
  },
  overrides: [{ files: ['tests/**/*.js', 'vite.config.js'], env: { node: true } }]
}

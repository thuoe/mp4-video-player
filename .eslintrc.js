module.exports = {
  root: true,
  env: {
    browser: true,
    es6: true,
    node: true,
    mocha: true
  },
  extends: 'airbnb-base',
  plugins: ['html'],
  parserOptions: {
    ecmaVersion: 2018,
    sourceType: 'module'
  },
  rules: {
    'import/no-extraneous-dependencies': ['error', { devDependencies: ['./demo/index.html', './test/**', './*.config.mjs'] }],
    'comma-dangle': ['error', 'never'],
    'no-underscore-dangle': ['error', { allowAfterThis: true }],
    'class-methods-use-this': 'off',
    'max-len': 'off',
    'no-undef': 'off'
  }
};

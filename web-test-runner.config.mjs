// Runs in the locally installed Chrome.
export default {
  files: 'test/**/*.test.js',
  nodeResolve: true,
  testFramework: {
    config: { ui: 'tdd' }
  }
};

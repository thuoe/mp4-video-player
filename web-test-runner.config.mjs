// Runs in the locally installed Chrome.
export default {
  files: 'test/**/*.test.js',
  nodeResolve: true,
  // Chrome does not render background tabs, so test files that run side by side hang.
  concurrency: 1,
  testFramework: {
    config: { ui: 'tdd' }
  }
};

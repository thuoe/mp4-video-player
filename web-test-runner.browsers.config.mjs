// Runs in Chromium, Firefox and WebKit. Needs `npx playwright install` first.
import { playwrightLauncher } from '@web/test-runner-playwright';
// eslint-disable-next-line import/extensions
import baseConfig from './web-test-runner.config.mjs';

export default {
  ...baseConfig,
  browsers: ['chromium', 'firefox', 'webkit'].map((product) => playwrightLauncher({ product }))
};

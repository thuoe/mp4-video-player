import { readFile } from 'node:fs/promises';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import { rollupPluginHTML as html } from '@web/rollup-plugin-html';

// The demo's video is referenced from a custom element, so the HTML plugin
// doesn't pick it up.
const copySampleVideo = {
  name: 'copy-sample-video',
  async generateBundle() {
    const fileName = 'assets/sample.mp4';
    this.emitFile({ type: 'asset', fileName, source: await readFile(fileName) });
  }
};

export default {
  input: 'demo/index.html',
  output: { dir: 'build' },
  plugins: [html({ flattenOutput: false }), nodeResolve(), copySampleVideo]
};

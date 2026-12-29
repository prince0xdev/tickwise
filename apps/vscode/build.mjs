import { build } from 'esbuild';

const minify = process.argv.includes('--production');
const common = { bundle: true, minify, sourcemap: minify ? false : 'linked', logLevel: 'warning' };
await Promise.all([
  build({ ...common, entryPoints: ['src/extension.ts'], outfile: 'dist/extension.js', platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'] }),
  build({ ...common, entryPoints: { webview: 'src/webview/main.ts' }, outdir: 'dist', platform: 'browser', format: 'iife', target: 'es2022' }),
  build({ ...common, entryPoints: { webview: 'src/webview/style.css' }, outdir: 'dist' }),
]);

import { build } from 'esbuild';
import { writeNotices } from '../../tools/third-party.mjs';

const minify = process.argv.includes('--production');
const common = { bundle: true, minify, sourcemap: minify ? false : 'linked', logLevel: 'warning', metafile: true };
const results = await Promise.all([
  build({ ...common, entryPoints: ['src/extension.ts'], outfile: 'dist/extension.js', platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'] }),
  build({ ...common, entryPoints: { webview: 'src/webview/main.ts' }, outdir: 'dist', platform: 'browser', format: 'iife', target: 'es2022' }),
  build({ ...common, entryPoints: { webview: 'src/webview/style.css' }, outdir: 'dist' }),
]);
writeNotices('dist/THIRD_PARTY_NOTICES.txt', results.map(({ metafile }) => metafile));

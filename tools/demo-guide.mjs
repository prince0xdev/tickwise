import { guide, painter } from './terminal.mjs';

/** The address used by the extensions' "Try the demo" command. */
const EXTENSION_API = 'http://127.0.0.1:8000';

/** Everything needed to try Tickwise, shown by `pnpm demo`. */
export function demoGuide({ siteUrl, apiUrl, account, key, data }, paint = painter(1)) {
  const usual = apiUrl === EXTENSION_API, command = paint.orange;
  const lines = (...rows) => `${rows.join('\n')}\n`;
  return [
    '', paint.line(), '',
    lines(paint.section('Website'), paint.row('Address', paint.link(`${siteUrl}/sign-in`)), paint.row('Email', account.email), paint.row('Password', account.password), paint.row('Docs', paint.link(`${siteUrl}/docs`)), paint.row('Progress', paint.link(`${siteUrl}/docs/roadmap`)), paint.note('One button fills the account in for you. No other one works here.')),
    guide(paint, 'VS Code', [
      'Keep this terminal open and open a second one',
      command('pnpm demo:vscode'),
      usual ? 'In VS Code: Ctrl+Shift+P (Cmd+Shift+P on Mac), then "Tickwise: Try the demo"' : `In VS Code: "Tickwise: Sign in", address ${apiUrl}, then "Paste an API key": ${key}`,
    ]),
    guide(paint, 'Browser', [`${command('pnpm demo:browser')}, then follow its steps`, 'Click the Tickwise icon, then "Try the demo"']),
    lines(paint.section('More editors'), paint.row('JetBrains', command('pnpm demo:jetbrains')), paint.row('Neovim', command('pnpm demo:neovim'))),
    lines(paint.section('Test server'), paint.row('Address', paint.link(apiUrl)), paint.row('API key', key), paint.row('Data', data ? 'data/ folder (change a file, then restart)' : 'built-in sample (data/ folder on the demo branch)')),
    paint.note('Everything stays in memory and disappears when you stop. Ctrl+C to stop.'), '', paint.line(), '',
  ].join('\n');
}

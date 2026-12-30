import { describe, expect, it } from 'vitest';
import { isWakatimeKey, readWakatimeHeartbeat, wakatimeConfig, wakatimeEditor, wakatimeTime } from '../src/index.ts';

/** Sent by wakatime-cli 1.139 for a TypeScript file, the path aside. */
const REAL = {
  branch: 'feat/try', entity: '/work/shop/app.ts', type: 'file', is_write: true, language: 'TypeScript', lineno: 3, lines: 1, project: 'shop', project_root_count: 2, time: 1798631883.432234,
  user_agent: 'wakatime/unset (linux-6.18.44-x86_64) go1.27.5 vim/9.1 vim-wakatime/11.0',
};

describe('the tools of WakaTime', () => {
  it('have their heartbeats read, and nothing more than we know', () => {
    expect(readWakatimeHeartbeat({ ...REAL, dependencies: ['secret-lib'], content: 'code' }, 'laptop')).toEqual({
      entity: '/work/shop/app.ts', type: 'file', time: 1798631883.432234, category: 'coding', project: 'shop', branch: 'feat/try', language: 'TypeScript', editor: 'Vim', machine: 'laptop',
      is_write: true, lines: 1, line_number: 3, cursor_position: null, human_lines_changed: null, ai_lines_changed: null,
    });
    expect(readWakatimeHeartbeat({ ...REAL, category: 'ai coding', ai_line_changes: -4 })).toMatchObject({ category: 'ai_coding', ai_lines_changed: 4 });
    expect(readWakatimeHeartbeat({ ...REAL, category: 'designing' })).toMatchObject({ category: 'other' });
  });
  it('only give the site of a page', () => {
    expect(readWakatimeHeartbeat({ ...REAL, type: 'url', entity: 'https://me:pass@example.com:8080/private/42?token=x' })).toMatchObject({ type: 'domain', entity: 'example.com' });
  });
  it('are refused without a file or a time', () => {
    for (const wrong of [null, 'x', {}, { ...REAL, entity: '' }, { ...REAL, time: '12' }, { ...REAL, time: Infinity }]) expect(readWakatimeHeartbeat(wrong)).toBeNull();
  });
  it('say which editor they run in', () => {
    const agent = (plugin: string) => wakatimeEditor(`wakatime/v1.139.4 (windows-10.0-x86_64) go1.27.5 ${plugin}`);
    expect([agent('vscode/1.99 vscode-wakatime/25.0'), agent('Unknown/0'), agent('kate/24 kate-wakatime/1'), agent('zed-wakatime/1'), wakatimeEditor(null)]).toEqual(['VS Code', null, 'kate', 'Zed', null]);
  });
  it('read lengths of time in their own format', () => {
    expect([0, 1, 60, 3600, 7380, 16_320].map((seconds) => wakatimeTime(seconds).text)).toEqual(['0 secs', '1 sec', '1 min', '1 hr', '2 hrs 3 mins', '4 hrs 32 mins']);
    expect(wakatimeTime(16_320)).toMatchObject({ digital: '4:32', decimal: '4.53', hours: 4, minutes: 32 });
  });
  it('take a key that is a UUID, and the same masking as here', () => {
    expect(isWakatimeKey('tw_test_demo')).toBe(false);
    expect(isWakatimeKey(crypto.randomUUID())).toBe(true);
    const config = wakatimeConfig('https://t.example/api/wakatime/v1', 'k', { hide_file_names: true, hide_branch_names: false, hide_project_names: false });
    expect(config).toContain('hide_file_names = true');
    expect(config).not.toContain('hide_branch_names');
  });
});

import { describe, expect, it } from 'vitest';
import { kindOfTask, TaskWatch, TASK_LIMIT_SECONDS } from '../src/tasks.ts';

/** Asks every 30 seconds, like the extension, and keeps what is sent. */
function run(watch: TaskWatch, from: number, to: number, focused = true) {
  const sent: [number, string][] = [];
  for (let time = from; time <= to; time += 30) { const step = watch.next(time, focused); if (step) sent.push([time, step]); }
  return sent;
}

describe('builds and tests', () => {
  it('reads the kind from the group, and leaves out tasks that stay in the background', () => {
    expect(kindOfTask({ isBackground: false, group: { id: 'build' } })).toBe('building');
    expect(kindOfTask({ isBackground: false, group: { id: 'test' } })).toBe('running_tests');
    expect(kindOfTask({ isBackground: true, group: { id: 'build' } })).toBeNull();
    expect(kindOfTask({ isBackground: false })).toBeNull();
  });
  it('sends at the start, every two minutes, then hands the time back', () => {
    const watch = new TaskWatch();
    watch.start('a', 'building', 0);
    expect(run(watch, 0, 270)).toEqual([[0, 'building'], [120, 'building'], [240, 'building']]);
    watch.end('a');
    expect(run(watch, 280, 600)).toEqual([[280, 'done']]);
  });
  it('stops counting a task that never ends', () => {
    const watch = new TaskWatch();
    watch.start('server', 'building', 0);
    const sent = run(watch, 0, 8 * 3600);
    expect(sent.at(-1)).toEqual([TASK_LIMIT_SECONDS, 'done']);
    expect(sent).toHaveLength(9);
  });
  it('counts nothing while the window is in the background', () => {
    const watch = new TaskWatch();
    watch.start('a', 'building', 0);
    expect(run(watch, 0, 300, false)).toEqual([]);
    expect(watch.next(310, true)).toBe('building');
    expect(watch.next(320, false)).toBe('done');
    expect(run(watch, 330, 600, false)).toEqual([]);
  });
  it('lets typing win over a running task', () => {
    const watch = new TaskWatch();
    watch.start('a', 'building', 0);
    expect(watch.next(0, true)).toBe('building');
    watch.worked(30);
    expect(run(watch, 30, 149)).toEqual([]);
    expect(watch.next(150, true)).toBe('building');
    watch.worked(160);
    watch.end('a');
    expect(watch.next(170, true)).toBeNull();
  });
  it('follows a build with its tests', () => {
    const watch = new TaskWatch();
    watch.start('a', 'building', 0);
    watch.next(0, true);
    watch.end('a');
    watch.start('b', 'running_tests', 10);
    expect(watch.next(10, true)).toBe('running_tests');
    watch.start('c', 'building', 20);
    expect(watch.next(20, true)).toBe('building');
    watch.end('c');
    expect(watch.next(25, true)).toBe('running_tests');
  });
});

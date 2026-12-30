import { expect, it } from 'vitest';
import { installState, isApple } from '../lib/use-install';

const plain = { offered: false, installed: false, standalone: false, secure: true, apple: false };

it('dit quoi faire selon l’appareil', () => {
  expect(installState(plain)).toBe('manual');
  expect(installState({ ...plain, offered: true })).toBe('ready');
  expect(installState({ ...plain, standalone: true, offered: true })).toBe('installed');
  expect(installState({ ...plain, apple: true })).toBe('ios');
  expect(installState({ ...plain, secure: false })).toBe('insecure');
});
it('recognizes an iPad that presents itself as a Mac', () => {
  expect(isApple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 })).toBe(true);
  expect(isApple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 0 })).toBe(false);
});

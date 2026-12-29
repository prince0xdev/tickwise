import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The screens in `e2e` are tested by Playwright, not here.
export default defineConfig({ resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } }, test: { include: ['test/**/*.test.ts'] } });

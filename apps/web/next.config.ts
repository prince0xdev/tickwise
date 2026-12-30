import { join } from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@tickwise/core'],
  // Docker: a standalone folder, without the rest of the repository.
  ...(process.env.TICKWISE_STANDALONE && { output: 'standalone' as const, outputFileTracingRoot: join(import.meta.dirname, '../..') }),
  // The documentation is read from its files, which Docker's standalone folder must keep.
  outputFileTracingIncludes: Object.fromEntries(['/docs', '/docs/[page]'].map((page) => [page, ['./content/**', '../../ROADMAP*.md', '../../CHANGELOG.md']])),
  poweredByHeader: false,
  // The instructions for agents are at the root: Next.js doesn't create others.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};

export default config;

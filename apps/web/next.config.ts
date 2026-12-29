import { join } from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@tickwise/core'],
  // Docker : un dossier autonome, sans le reste du dépôt.
  ...(process.env.TICKWISE_STANDALONE && { output: 'standalone' as const, outputFileTracingRoot: join(import.meta.dirname, '../..') }),
  poweredByHeader: false,
  // Les consignes pour agents sont à la racine : Next.js n'en crée pas d'autres.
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

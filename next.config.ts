import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

const config: NextConfig = {
  // files called *.dev.ts(x) exist while developing; a production build does not know the ending,
  // so the password-free sign-in cannot be reached there, whatever the environment says
  pageExtensions: dev ? ['dev.ts', 'dev.tsx', 'ts', 'tsx'] : ['ts', 'tsx'],
  poweredByHeader: false,
  // `next dev` would write a file of its own into the repo
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: { loader: 'custom', loaderFile: './src/lib/image-loader.ts' },
  // the per-page content policy is set in src/proxy.ts
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'strict-transport-security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'x-content-type-options', value: 'nosniff' },
          { key: 'x-frame-options', value: 'DENY' },
          { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
          { key: 'cross-origin-opener-policy', value: 'same-origin' },
          { key: 'cross-origin-resource-policy', value: 'same-origin' },
          { key: 'permissions-policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
    ];
  },
};

export default config;

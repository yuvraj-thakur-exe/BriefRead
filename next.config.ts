import type { NextConfig } from 'next';

const isStaticExport = process.env.NEXT_OUTPUT_MODE === 'export';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  ...(isStaticExport ? { output: 'export' as const, images: { unoptimized: true } } : {}),
  ...(!isStaticExport
    ? {
        headers: async () => [
          {
            source: '/(.*)',
            headers: [
              { key: 'X-Content-Type-Options', value: 'nosniff' },
              { key: 'X-Frame-Options', value: 'DENY' },
              { key: 'Referrer-Policy', value: 'no-referrer' },
              { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
              {
                key: 'Strict-Transport-Security',
                value: 'max-age=63072000; includeSubDomains; preload',
              },
              {
                key: 'Permissions-Policy',
                value: 'camera=(), microphone=(self), geolocation=()',
              },
            ],
          },
          {
            source: '/cms/:path*',
            headers: [
              { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
              { key: 'Cache-Control', value: 'no-store, private' },
            ],
          },
        ],
      }
    : {}),
};

export default nextConfig;

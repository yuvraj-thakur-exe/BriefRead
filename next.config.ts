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
              {
                key: 'Permissions-Policy',
                value: 'camera=(), microphone=(self), geolocation=()',
              },
            ],
          },
        ],
      }
    : {}),
};

export default nextConfig;

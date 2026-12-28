import type { NextConfig } from 'next';

const isStaticExport = process.env.NEXT_OUTPUT_MODE === 'export';

function resolveApiOrigin(): string | null {
  const raw = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

const extraApiOrigin = resolveApiOrigin();
const connectOrigins = [
  "'self'",
  'https://briefread-api.vercel.app',
  ...(extraApiOrigin && extraApiOrigin !== 'https://briefread-api.vercel.app' ? [extraApiOrigin] : []),
  'https://*.googleapis.com',
  'https://*.firebaseio.com',
  'https://*.firebaseapp.com',
  'https://*.supabase.co',
  'wss://*.supabase.co',
  'https://*.r2.cloudflarestorage.com',
  'https://*.amazonaws.com',
].join(' ');

const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://*.r2.cloudflarestorage.com https://*.amazonaws.com https://firebasestorage.googleapis.com",
  "media-src 'self' blob:",
  `connect-src ${connectOrigins}`,
  "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  ...(isStaticExport ? { output: 'export' as const, images: { unoptimized: true } } : {}),
  ...(!isStaticExport
    ? {
        redirects: async () => [
          { source: '/app', destination: '/workspace.html#dashboard', permanent: false },
          { source: '/app/:path*', destination: '/workspace.html#dashboard', permanent: false },
        ],
        rewrites: async () => ({
          beforeFiles: [
            { source: '/', destination: '/studio-landing.html' },
            { source: '/index.html', destination: '/studio-landing.html' },
            { source: '/welcome', destination: '/studio-landing.html' },
            { source: '/workspace', destination: '/workspace.html' },
          ],
        }),
        headers: async () => [
          {
            source: '/(.*)',
            headers: [
              { key: 'X-Content-Type-Options', value: 'nosniff' },
              { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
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
              {
                key: 'Content-Security-Policy-Report-Only',
                value: CSP_REPORT_ONLY,
              },
            ],
          },
          {
            source: '/cms/:path*',
            headers: [
              { key: 'X-Frame-Options', value: 'DENY' },
              { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
              { key: 'Cache-Control', value: 'no-store, private' },
            ],
          },
        ],
      }
    : {}),
};

export default nextConfig;

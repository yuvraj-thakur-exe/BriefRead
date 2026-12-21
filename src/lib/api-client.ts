const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

/**
 * Resolves relative `/api/*` endpoints for both same-origin SSR/local runs
 * and static Firebase Spark builds pointing to the server-side API backend.
 */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

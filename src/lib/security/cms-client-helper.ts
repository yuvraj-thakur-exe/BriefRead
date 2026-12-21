export const CMS_OWNER_EMAIL = (
  process.env.NEXT_PUBLIC_CMS_OWNER_EMAIL ?? 'yuvrajlaptop2000@gmail.com'
)
  .trim()
  .toLowerCase();

/**
 * UI-only helper for showing the private CMS link / redirecting after sign-in.
 * Security is ALWAYS enforced cryptographically server-side in authorizeCmsOwnerRequest().
 */
export function isCmsOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === CMS_OWNER_EMAIL;
}

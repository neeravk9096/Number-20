/**
 * Single source of truth for the NUMBER 20 administrator allowlist.
 * Override via VITE_ADMIN_EMAIL in .env / Netlify environment variables.
 */
function stripQuotes(value: string): string {
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

function readEnvAdminEmail(): string {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.VITE_ADMIN_EMAIL === 'string') {
      const cleaned = stripQuotes(import.meta.env.VITE_ADMIN_EMAIL);
      if (cleaned.length > 0) return cleaned.toLowerCase();
    }
  } catch {
    // ignore in non-Vite runtimes
  }
  try {
    if (typeof process !== 'undefined' && process.env && typeof process.env.VITE_ADMIN_EMAIL === 'string') {
      const cleaned = stripQuotes(process.env.VITE_ADMIN_EMAIL);
      if (cleaned.length > 0) return cleaned.toLowerCase();
    }
  } catch {
    // ignore in browser runtimes
  }
  return 'nirmalk9097@gmail.com';
}

export const ADMIN_EMAIL = readEnvAdminEmail();

export function isAuthorizedAdminEmail(
  email: string | null | undefined,
  emailVerified: boolean | null | undefined,
  allowlistEmail: string = ADMIN_EMAIL,
): boolean {
  if (!allowlistEmail || !email || emailVerified !== true) {
    return false;
  }
  return email.trim().toLowerCase() === allowlistEmail.trim().toLowerCase();
}

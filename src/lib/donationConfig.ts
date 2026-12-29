/**
 * Configuration and validation helpers for the optional Student Community Drive.
 * Completely independent from NUMBER 20 game mechanics, points, and leaderboards.
 */

export const DEFAULT_DONATION_QR_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-29_at_7.41.38_PM_c5aee542.jpeg';
export const DEFAULT_DONATION_UPI_ID = 'saksham201131@fam';
export const DEFAULT_DONATION_RECIPIENT_NAME = 'Saksham Shukla';

function cleanEnvValue(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

function readViteOrProcessEnv(key: string): unknown {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && key in import.meta.env) {
      return (import.meta.env as Record<string, unknown>)[key];
    }
  } catch {
    // ignore in non-Vite runtimes
  }
  try {
    if (typeof process !== 'undefined' && process.env && key in process.env) {
      return process.env[key];
    }
  } catch {
    // ignore in browser runtimes
  }
  return undefined;
}

export const DONATION_QR_URL = cleanEnvValue(
  readViteOrProcessEnv('VITE_DONATION_QR_URL'),
  DEFAULT_DONATION_QR_URL,
);

export const DONATION_UPI_ID = cleanEnvValue(
  readViteOrProcessEnv('VITE_DONATION_UPI_ID'),
  DEFAULT_DONATION_UPI_ID,
);

export const DONATION_RECIPIENT_NAME = cleanEnvValue(
  readViteOrProcessEnv('VITE_DONATION_RECIPIENT_NAME'),
  DEFAULT_DONATION_RECIPIENT_NAME,
);

export interface ValidatedDonationInput {
  donorName: string;
  amountInr: number;
  utrReference: string;
  note: string;
}

export function normalizeDonorName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 60);
  return cleaned.length >= 2 ? cleaned : 'Anonymous';
}

export function normalizeUtrReference(raw: string): string {
  return raw.replace(/\s+/g, '').trim().slice(0, 64);
}

export function validateDonationInput(input: {
  donorName: string;
  amountInr: string | number;
  utrReference: string;
  note?: string;
}): { ok: true; data: ValidatedDonationInput } | { ok: false; error: string } {
  const donorName = normalizeDonorName(input.donorName);
  const rawAmount = typeof input.amountInr === 'number' ? input.amountInr : Number(input.amountInr);
  if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount < 1 || rawAmount > 1000000) {
    return {
      ok: false,
      error: 'Enter a whole-number donation amount between ₹1 and ₹10,00,000.',
    };
  }

  const utrReference = normalizeUtrReference(input.utrReference);
  if (utrReference.length < 4 || utrReference.length > 64 || !/^[a-zA-Z0-9._-]+$/.test(utrReference)) {
    return {
      ok: false,
      error: 'Enter a valid UTR or Transaction Reference ID (4–64 letters, numbers, dots, underscores, or hyphens).',
    };
  }

  const note = (input.note || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return {
    ok: true,
    data: {
      donorName,
      amountInr: rawAmount,
      utrReference,
      note,
    },
  };
}

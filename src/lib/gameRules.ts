import type { PredictionRecord, PredictionStatus, RoundStatus } from './types';

export const NUMBER_MIN = 1;
export const NUMBER_MAX = 20;
export const ALL_NUMBERS: readonly number[] = Array.from({ length: 20 }, (_, i) => i + 1);

export const STAKE_PRESETS: readonly number[] = [10, 25, 50, 100];
export const STARTER_BALANCE = 1000;
export const EXACT_MULTIPLIER = 18;
export const ADJACENT_MULTIPLIER = 2;

export const PLAYER_ID_PATTERN = /^N20-[A-Z0-9]{4,12}$/;
export const ROUND_ID_PATTERN = /^[a-zA-Z0-9_-]{4,40}$/;

export function isValidPick(num: number): boolean {
  return Number.isInteger(num) && num >= NUMBER_MIN && num <= NUMBER_MAX;
}

export function isAdjacentPick(chosen: number, winning: number): boolean {
  if (!isValidPick(chosen) || !isValidPick(winning)) return false;
  return Math.abs(chosen - winning) === 1;
}

export interface PayoutOutcome {
  status: Exclude<PredictionStatus, 'pending'>;
  multiplier: number;
  pointsAwarded: number;
}

export function calculatePayout(chosenNumber: number, winningNumber: number, stake: number): PayoutOutcome {
  if (!isValidPick(chosenNumber) || !isValidPick(winningNumber) || !Number.isInteger(stake) || stake <= 0) {
    return { status: 'lost', multiplier: 0, pointsAwarded: 0 };
  }
  if (chosenNumber === winningNumber) {
    return {
      status: 'won',
      multiplier: EXACT_MULTIPLIER,
      pointsAwarded: stake * EXACT_MULTIPLIER,
    };
  }
  if (Math.abs(chosenNumber - winningNumber) === 1) {
    return {
      status: 'adjacent',
      multiplier: ADJACENT_MULTIPLIER,
      pointsAwarded: stake * ADJACENT_MULTIPLIER,
    };
  }
  return { status: 'lost', multiplier: 0, pointsAwarded: 0 };
}

export function validateStake(
  stake: number,
  balance: number,
  minStake: number,
  maxStake: number,
): string | null {
  if (!Number.isInteger(stake) || stake <= 0) {
    return 'Enter a whole number of virtual points.';
  }
  if (stake < minStake) {
    return `Minimum stake for this round is ${minStake} pts.`;
  }
  if (stake > maxStake) {
    return `Maximum stake for this round is ${maxStake} pts.`;
  }
  if (stake > balance) {
    return `Insufficient balance (${balance} pts available).`;
  }
  return null;
}

export function canSubmitPrediction(params: {
  roundStatus: RoundStatus;
  closesAtMs: number;
  nowMs: number;
  hasExistingPrediction: boolean;
  accountStatus: 'active' | 'suspended';
}): { allowed: boolean; reason?: string } {
  if (params.accountStatus === 'suspended') {
    return { allowed: false, reason: 'Your account is currently suspended.' };
  }
  if (params.hasExistingPrediction) {
    return { allowed: false, reason: 'Prediction already locked for this round.' };
  }
  if (params.roundStatus !== 'open') {
    return { allowed: false, reason: `Round is ${params.roundStatus}. Predictions are locked.` };
  }
  if (params.nowMs >= params.closesAtMs) {
    return { allowed: false, reason: 'Countdown has ended. Waiting for result draw.' };
  }
  return { allowed: true };
}

export function formatCountdown(remainingMs: number): string {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function digestHexToWinningNumber(digestHex: string): number {
  const clean = digestHex.trim().toLowerCase();
  if (!/^[a-f0-9]{8,}$/.test(clean)) {
    throw new Error('Digest must start with at least 8 lowercase hex characters.');
  }
  const value = Number.parseInt(clean.slice(0, 8), 16) >>> 0;
  return (value % NUMBER_MAX) + NUMBER_MIN;
}

export function generatePlayerIdFromUid(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  const lead = clean.slice(0, 2).padEnd(2, 'X');
  return `N20-${lead}${suffix}`;
}

export function makePredictionId(roundId: string, userId: string): string {
  return `${roundId}_${userId}`;
}

export function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 40);
}

export function summarizeDistribution(predictions: PredictionRecord[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let n = 1; n <= 20; n++) counts[n] = 0;
  for (const p of predictions) {
    if (isValidPick(p.chosenNumber)) {
      counts[p.chosenNumber] += 1;
    }
  }
  return counts;
}

export function formatRoundLabel(seq: number): string {
  return `Round ${String(seq).padStart(3, '0')}`;
}

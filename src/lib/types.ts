export type UserRole = 'player' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type RoundStatus = 'scheduled' | 'open' | 'locked' | 'drawn' | 'published';
export type PredictionStatus = 'pending' | 'won' | 'adjacent' | 'lost';
export type TransactionType =
  | 'starter_grant'
  | 'prediction_stake'
  | 'exact_win'
  | 'adjacent_win'
  | 'admin_adjustment';

export type NavTab = 'play' | 'history' | 'leaderboard' | 'profile' | 'admin';
export type DonationStatus = 'pending_verification' | 'verified' | 'not_received';

export interface UserProfile {
  uid: string;
  playerId: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  photoURL?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PublicPlayerProfile {
  uid: string;
  playerId: string;
  displayName: string;
  balance: number;
  wins: number;
  totalPredictions: number;
  streak: number;
  updatedAtMs: number;
}

export interface WalletRecord {
  uid: string;
  balance: number;
  totalEarned: number;
  totalStaked: number;
  lastTxId?: string;
  updatedAtMs: number;
}

export interface GameRound {
  roundId: string;
  label: string;
  status: RoundStatus;
  durationSeconds: number;
  minStake: number;
  maxStake: number;
  opensAtMs: number;
  closesAtMs: number;
  commitHash: string;
  totalPredictions: number;
  totalPool: number;
  winningNumber?: number;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PredictionRecord {
  predictionId: string;
  roundId: string;
  userId: string;
  playerId: string;
  displayName: string;
  chosenNumber: number;
  stake: number;
  status: PredictionStatus;
  pointsAwarded: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RoundResult {
  roundId: string;
  winningNumber: number;
  commitHash: string;
  serverSeed: string;
  clientNonce: string;
  digest: string;
  algorithm: 'HMAC-SHA256-MOD20';
  publishedBy: string;
  publishedAtMs: number;
}

export interface WalletTransaction {
  txId: string;
  userId: string;
  roundId?: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdAtMs: number;
}

export interface AdminLogEntry {
  logId: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: 'round' | 'result' | 'user' | 'wallet' | 'donation';
  targetId: string;
  details: string;
  createdAtMs: number;
}

export interface DonationRecord {
  donationId: string;
  donorName: string;
  amountInr: number;
  utrReference: string;
  note?: string;
  status: DonationStatus;
  submittedByUid?: string;
  verifiedBy?: string;
  verifiedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProofVerificationResult {
  valid: boolean;
  computedCommitHash: string;
  computedDigest: string;
  computedWinningNumber: number;
}

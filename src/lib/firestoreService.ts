import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  calculatePayout,
  generatePlayerIdFromUid,
  makePredictionId,
  sanitizeDisplayName,
  STARTER_BALANCE,
} from './gameRules';
import { isAuthorizedAdminEmail } from './adminConfig';
import type {
  AccountStatus,
  AdminLogEntry,
  DonationRecord,
  DonationStatus,
  GameRound,
  PredictionRecord,
  PublicPlayerProfile,
  RoundResult,
  RoundStatus,
  UserProfile,
  WalletRecord,
  WalletTransaction,
} from './types';
import type { DrawResponse } from './rngClient';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

export function mapUserDoc(data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid || ''),
    playerId: String(data.playerId || ''),
    displayName: String(data.displayName || 'Player'),
    email: String(data.email || ''),
    role: data.role === 'admin' ? 'admin' : 'player',
    status: data.status === 'suspended' ? 'suspended' : 'active',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapPublicProfileDoc(data: Record<string, unknown>): PublicPlayerProfile {
  return {
    uid: String(data.uid || ''),
    playerId: String(data.playerId || ''),
    displayName: String(data.displayName || 'Player'),
    balance: Number(data.balance ?? 0),
    wins: Number(data.wins ?? 0),
    totalPredictions: Number(data.totalPredictions ?? 0),
    streak: Number(data.streak ?? 0),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapWalletDoc(data: Record<string, unknown>): WalletRecord {
  return {
    uid: String(data.uid || ''),
    balance: Number(data.balance ?? 0),
    totalEarned: Number(data.totalEarned ?? 0),
    totalStaked: Number(data.totalStaked ?? 0),
    lastTxId: typeof data.lastTxId === 'string' ? data.lastTxId : undefined,
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapRoundDoc(data: Record<string, unknown>): GameRound {
  return {
    roundId: String(data.roundId || ''),
    label: String(data.label || ''),
    status: (data.status as RoundStatus) || 'scheduled',
    durationSeconds: Number(data.durationSeconds ?? 120),
    minStake: Number(data.minStake ?? 10),
    maxStake: Number(data.maxStake ?? 500),
    opensAtMs: Number(data.opensAtMs ?? Date.now()),
    closesAtMs: Number(data.closesAtMs ?? Date.now() + 120000),
    commitHash: String(data.commitHash || ''),
    totalPredictions: Number(data.totalPredictions ?? 0),
    totalPool: Number(data.totalPool ?? 0),
    winningNumber: typeof data.winningNumber === 'number' ? data.winningNumber : undefined,
    createdBy: String(data.createdBy || ''),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapPredictionDoc(data: Record<string, unknown>): PredictionRecord {
  return {
    predictionId: String(data.predictionId || ''),
    roundId: String(data.roundId || ''),
    userId: String(data.userId || ''),
    playerId: String(data.playerId || ''),
    displayName: String(data.displayName || 'Player'),
    chosenNumber: Number(data.chosenNumber ?? 1),
    stake: Number(data.stake ?? 0),
    status: (data.status as PredictionRecord['status']) || 'pending',
    pointsAwarded: Number(data.pointsAwarded ?? 0),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapResultDoc(data: Record<string, unknown>): RoundResult {
  return {
    roundId: String(data.roundId || ''),
    winningNumber: Number(data.winningNumber ?? 1),
    commitHash: String(data.commitHash || ''),
    serverSeed: String(data.serverSeed || ''),
    clientNonce: String(data.clientNonce || ''),
    digest: String(data.digest || ''),
    algorithm: 'HMAC-SHA256-MOD20',
    publishedBy: String(data.publishedBy || ''),
    publishedAtMs: tsToMs(data.publishedAt),
  };
}

export function mapTransactionDoc(data: Record<string, unknown>): WalletTransaction {
  return {
    txId: String(data.txId || ''),
    userId: String(data.userId || ''),
    roundId: typeof data.roundId === 'string' ? data.roundId : undefined,
    type: (data.type as WalletTransaction['type']) || 'admin_adjustment',
    amount: Number(data.amount ?? 0),
    balanceAfter: Number(data.balanceAfter ?? 0),
    note: String(data.note || ''),
    createdAtMs: tsToMs(data.createdAt),
  };
}

export function mapAdminLogDoc(data: Record<string, unknown>): AdminLogEntry {
  return {
    logId: String(data.logId || ''),
    actorId: String(data.actorId || ''),
    actorEmail: String(data.actorEmail || ''),
    action: String(data.action || ''),
    targetType: (data.targetType as AdminLogEntry['targetType']) || 'round',
    targetId: String(data.targetId || ''),
    details: String(data.details || ''),
    createdAtMs: tsToMs(data.createdAt),
  };
}

export function isBootstrapAdminEmail(email: string | null | undefined, emailVerified?: boolean): boolean {
  return isAuthorizedAdminEmail(email, emailVerified);
}

export async function ensurePlayerProvisioned(user: User): Promise<{
  profile: UserProfile;
  wallet: WalletRecord;
  isAdmin: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const walletPath = `wallets/${user.uid}`;
  const pubPath = `public_profiles/${user.uid}`;
  const txId = `grant_${user.uid}`;
  const txPath = `transactions/${txId}`;

  try {
    const userRef = doc(db, userPath);
    const snap = await getDoc(userRef);

    const adminFlag = isAuthorizedAdminEmail(user.email, user.emailVerified);

    if (snap.exists()) {
      const profile = mapUserDoc(snap.data());
      const walletSnap = await getDoc(doc(db, walletPath));
      const wallet = walletSnap.exists()
        ? mapWalletDoc(walletSnap.data())
        : {
            uid: user.uid,
            balance: STARTER_BALANCE,
            totalEarned: STARTER_BALANCE,
            totalStaked: 0,
            updatedAtMs: Date.now(),
          };
      return { profile, wallet, isAdmin: adminFlag };
    }

    const cleanName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0] || 'Player') || 'Player';
    const playerId = generatePlayerIdFromUid(user.uid);
    const email = (user.email || '').slice(0, 120);
    const photoURL = (user.photoURL || '').slice(0, 512);

    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: user.uid,
      playerId,
      displayName: cleanName.length >= 2 ? cleanName : 'Player',
      email,
      role: 'player',
      status: 'active',
      ...(photoURL ? { photoURL } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, pubPath), {
      uid: user.uid,
      playerId,
      displayName: cleanName.length >= 2 ? cleanName : 'Player',
      balance: STARTER_BALANCE,
      wins: 0,
      totalPredictions: 0,
      streak: 0,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, walletPath), {
      uid: user.uid,
      balance: STARTER_BALANCE,
      totalEarned: STARTER_BALANCE,
      totalStaked: 0,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, txPath), {
      txId,
      userId: user.uid,
      type: 'starter_grant',
      amount: STARTER_BALANCE,
      balanceAfter: STARTER_BALANCE,
      note: 'Welcome bonus — virtual points only',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    const now = Date.now();
    return {
      profile: {
        uid: user.uid,
        playerId,
        displayName: cleanName.length >= 2 ? cleanName : 'Player',
        email,
        role: 'player',
        status: 'active',
        photoURL: photoURL || undefined,
        createdAtMs: now,
        updatedAtMs: now,
      },
      wallet: {
        uid: user.uid,
        balance: STARTER_BALANCE,
        totalEarned: STARTER_BALANCE,
        totalStaked: 0,
        lastTxId: txId,
        updatedAtMs: now,
      },
      isAdmin: adminFlag,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateDisplayNameInFirestore(uid: string, rawName: string): Promise<string> {
  const clean = sanitizeDisplayName(rawName);
  if (clean.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), { displayName: clean, updatedAt: serverTimestamp() });
    batch.update(doc(db, 'public_profiles', uid), { displayName: clean, updatedAt: serverTimestamp() });
    await batch.commit();
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitPredictionToFirestore(params: {
  roundId: string;
  user: UserProfile;
  chosenNumber: number;
  stake: number;
}): Promise<void> {
  const predictionId = makePredictionId(params.roundId, params.user.uid);
  const txId = `stk_${params.roundId}_${params.user.uid}`.slice(0, 128);
  const predRef = doc(db, 'predictions', predictionId);
  const roundRef = doc(db, 'rounds', params.roundId);
  const walletRef = doc(db, 'wallets', params.user.uid);
  const pubRef = doc(db, 'public_profiles', params.user.uid);
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const [roundSnap, walletSnap, pubSnap, existingPred] = await Promise.all([
        tx.get(roundRef),
        tx.get(walletRef),
        tx.get(pubRef),
        tx.get(predRef),
      ]);

      if (!roundSnap.exists()) throw new Error('Round not found.');
      if (existingPred.exists()) throw new Error('You already submitted a prediction for this round.');
      if (!walletSnap.exists() || !pubSnap.exists()) throw new Error('Player wallet not initialized.');

      const round = mapRoundDoc(roundSnap.data());
      if (round.status !== 'open') throw new Error(`Round is ${round.status}. Predictions are locked.`);
      if (Date.now() >= round.closesAtMs) throw new Error('Round countdown has expired.');
      if (params.stake < round.minStake || params.stake > round.maxStake) {
        throw new Error(`Stake must be between ${round.minStake} and ${round.maxStake} pts.`);
      }

      const wallet = mapWalletDoc(walletSnap.data());
      if (wallet.balance < params.stake) {
        throw new Error(`Insufficient balance (${wallet.balance} pts available).`);
      }

      const pub = mapPublicProfileDoc(pubSnap.data());
      const newBalance = wallet.balance - params.stake;

      tx.set(predRef, {
        predictionId,
        roundId: params.roundId,
        userId: params.user.uid,
        playerId: params.user.playerId,
        displayName: params.user.displayName,
        chosenNumber: params.chosenNumber,
        stake: params.stake,
        status: 'pending',
        pointsAwarded: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        txId,
        userId: params.user.uid,
        roundId: params.roundId,
        type: 'prediction_stake',
        amount: -params.stake,
        balanceAfter: newBalance,
        note: `Picked #${params.chosenNumber} in ${round.label}`,
        createdAt: serverTimestamp(),
      });

      tx.update(walletRef, {
        balance: newBalance,
        totalStaked: wallet.totalStaked + params.stake,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });

      tx.update(pubRef, {
        balance: newBalance,
        totalPredictions: pub.totalPredictions + 1,
        updatedAt: serverTimestamp(),
      });

      tx.update(roundRef, {
        totalPredictions: round.totalPredictions + 1,
        totalPool: round.totalPool + params.stake,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `predictions/${predictionId}`);
  }
}

export async function createRoundInFirestore(params: {
  roundId: string;
  label: string;
  durationSeconds: number;
  minStake: number;
  maxStake: number;
  commitHash: string;
  status: 'scheduled' | 'open';
  actor: UserProfile;
}): Promise<void> {
  const now = Date.now();
  const logId = `log_cr_${now}_${Math.floor(Math.random() * 1000)}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rounds', params.roundId), {
      roundId: params.roundId,
      label: params.label.slice(0, 64),
      status: params.status,
      durationSeconds: params.durationSeconds,
      minStake: params.minStake,
      maxStake: params.maxStake,
      opensAtMs: now,
      closesAtMs: now + params.durationSeconds * 1000,
      commitHash: params.commitHash,
      totalPredictions: 0,
      totalPool: 0,
      createdBy: params.actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: 'CREATE_ROUND',
      targetType: 'round',
      targetId: params.roundId,
      details: `Created ${params.label} (${params.durationSeconds}s, status=${params.status}, hash=${params.commitHash.slice(0, 12)}…)`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rounds/${params.roundId}`);
  }
}

export async function updateRoundStatusInFirestore(params: {
  round: GameRound;
  status: 'open' | 'locked' | 'drawn';
  actor: UserProfile;
}): Promise<void> {
  const now = Date.now();
  const logId = `log_st_${now}_${Math.floor(Math.random() * 1000)}`;
  try {
    const batch = writeBatch(db);
    const updates: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.status === 'open') {
      updates.opensAtMs = now;
      updates.closesAtMs = now + params.round.durationSeconds * 1000;
    }
    batch.update(doc(db, 'rounds', params.round.roundId), updates);
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: params.status === 'open' ? 'OPEN_ROUND' : 'LOCK_ROUND',
      targetType: 'round',
      targetId: params.round.roundId,
      details: `Transitioned ${params.round.label} to ${params.status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rounds/${params.round.roundId}`);
  }
}

export async function publishResultAndSettleInFirestore(params: {
  round: GameRound;
  draw: DrawResponse;
  actor: UserProfile;
}): Promise<{ settledCount: number; totalAwarded: number }> {
  try {
    const predsQuery = query(
      collection(db, 'predictions'),
      where('roundId', '==', params.round.roundId),
      limit(200),
    );
    const predsSnap = await getDocs(predsQuery);
    const predictions = predsSnap.docs.map((d) => mapPredictionDoc(d.data()));

    const batch = writeBatch(db);
    const resultRef = doc(db, 'results', params.round.roundId);
    const roundRef = doc(db, 'rounds', params.round.roundId);

    batch.set(resultRef, {
      roundId: params.round.roundId,
      winningNumber: params.draw.winningNumber,
      commitHash: params.draw.commitHash,
      serverSeed: params.draw.serverSeed,
      clientNonce: params.draw.clientNonce,
      digest: params.draw.digest,
      algorithm: 'HMAC-SHA256-MOD20',
      publishedBy: params.actor.uid,
      publishedAt: serverTimestamp(),
    });

    batch.update(roundRef, {
      status: 'published',
      winningNumber: params.draw.winningNumber,
      updatedAt: serverTimestamp(),
    });

    let totalAwarded = 0;
    let settledCount = 0;

    for (const pred of predictions) {
      if (pred.status !== 'pending') continue;
      const outcome = calculatePayout(pred.chosenNumber, params.draw.winningNumber, pred.stake);
      batch.update(doc(db, 'predictions', pred.predictionId), {
        status: outcome.status,
        pointsAwarded: outcome.pointsAwarded,
        updatedAt: serverTimestamp(),
      });
      settledCount += 1;

      if (outcome.pointsAwarded > 0) {
        totalAwarded += outcome.pointsAwarded;
        const [walletSnap, pubSnap] = await Promise.all([
          getDoc(doc(db, 'wallets', pred.userId)),
          getDoc(doc(db, 'public_profiles', pred.userId)),
        ]);
        if (walletSnap.exists() && pubSnap.exists()) {
          const wallet = mapWalletDoc(walletSnap.data());
          const pub = mapPublicProfileDoc(pubSnap.data());
          const newBalance = wallet.balance + outcome.pointsAwarded;
          const txId = `win_${params.round.roundId}_${pred.userId}`.slice(0, 128);
          batch.set(doc(db, 'transactions', txId), {
            txId,
            userId: pred.userId,
            roundId: params.round.roundId,
            type: outcome.status === 'won' ? 'exact_win' : 'adjacent_win',
            amount: outcome.pointsAwarded,
            balanceAfter: newBalance,
            note:
              outcome.status === 'won'
                ? `Exact match #${params.draw.winningNumber} in ${params.round.label} (18x)`
                : `Adjacent pick #${pred.chosenNumber} vs #${params.draw.winningNumber} (2x)`,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'wallets', pred.userId), {
            balance: newBalance,
            totalEarned: wallet.totalEarned + outcome.pointsAwarded,
            lastTxId: txId,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'public_profiles', pred.userId), {
            balance: newBalance,
            wins: pub.wins + (outcome.status === 'won' ? 1 : 0),
            streak: outcome.status === 'won' ? pub.streak + 1 : pub.streak,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const pubSnap = await getDoc(doc(db, 'public_profiles', pred.userId));
        if (pubSnap.exists()) {
          batch.update(doc(db, 'public_profiles', pred.userId), {
            streak: 0,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const logId = `log_pub_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: 'PUBLISH_RESULT',
      targetType: 'result',
      targetId: params.round.roundId,
      details: `Published #${params.draw.winningNumber} for ${params.round.label}; settled ${settledCount} picks; awarded ${totalAwarded} pts`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { settledCount, totalAwarded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `results/${params.round.roundId}`);
  }
}

export async function togglePlayerStatusInFirestore(params: {
  target: UserProfile;
  nextStatus: AccountStatus;
  actor: UserProfile;
}): Promise<void> {
  const logId = `log_usr_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.target.uid), {
      status: params.nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: params.nextStatus === 'suspended' ? 'SUSPEND_USER' : 'ACTIVATE_USER',
      targetType: 'user',
      targetId: params.target.uid,
      details: `Set ${params.target.playerId} (${params.target.displayName}) to ${params.nextStatus}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.target.uid}`);
  }
}

export async function grantVirtualPointsInFirestore(params: {
  target: UserProfile;
  amount: number;
  note: string;
  actor: UserProfile;
}): Promise<void> {
  if (!Number.isInteger(params.amount) || params.amount === 0 || Math.abs(params.amount) > 50000) {
    throw new Error('Adjustment must be a non-zero integer between -50,000 and 50,000.');
  }
  const now = Date.now();
  const txId = `adj_${now}_${params.target.uid.slice(0, 8)}`;
  const logId = `log_adj_${now}_${Math.floor(Math.random() * 1000)}`;

  try {
    const [walletSnap, pubSnap] = await Promise.all([
      getDoc(doc(db, 'wallets', params.target.uid)),
      getDoc(doc(db, 'public_profiles', params.target.uid)),
    ]);
    if (!walletSnap.exists() || !pubSnap.exists()) {
      throw new Error('Target wallet does not exist.');
    }
    const wallet = mapWalletDoc(walletSnap.data());
    const nextBalance = Math.max(0, wallet.balance + params.amount);
    const appliedDelta = nextBalance - wallet.balance;

    const batch = writeBatch(db);
    batch.set(doc(db, 'transactions', txId), {
      txId,
      userId: params.target.uid,
      type: 'admin_adjustment',
      amount: appliedDelta,
      balanceAfter: nextBalance,
      note: params.note.trim().slice(0, 200) || 'Admin virtual points adjustment',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'wallets', params.target.uid), {
      balance: nextBalance,
      totalEarned: appliedDelta > 0 ? wallet.totalEarned + appliedDelta : wallet.totalEarned,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'public_profiles', params.target.uid), {
      balance: nextBalance,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: 'ADJUST_WALLET',
      targetType: 'wallet',
      targetId: params.target.uid,
      details: `Adjusted ${params.target.playerId} by ${appliedDelta >= 0 ? '+' : ''}${appliedDelta} pts (${params.note.trim() || 'manual grant'})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wallets/${params.target.uid}`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapUserDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchRoundPredictionsForAdmin(roundId: string): Promise<PredictionRecord[]> {
  try {
    const q = query(
      collection(db, 'predictions'),
      where('roundId', '==', roundId),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPredictionDoc(d.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'predictions');
  }
}

export async function fetchRecentAdminLogs(): Promise<AdminLogEntry[]> {
  try {
    const q = query(collection(db, 'admin_logs'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAdminLogDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_logs');
  }
}

export function mapDonationDoc(data: Record<string, unknown>): DonationRecord {
  const status: DonationStatus =
    data.status === 'verified' || data.status === 'not_received'
      ? data.status
      : 'pending_verification';
  return {
    donationId: String(data.donationId || ''),
    donorName: String(data.donorName || 'Anonymous'),
    amountInr: Number(data.amountInr ?? 0),
    utrReference: String(data.utrReference || ''),
    note: typeof data.note === 'string' ? data.note : undefined,
    status,
    submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : undefined,
    verifiedBy: typeof data.verifiedBy === 'string' ? data.verifiedBy : undefined,
    verifiedAtMs: data.verifiedAt ? tsToMs(data.verifiedAt) : undefined,
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export async function submitDonationNoteInFirestore(params: {
  donorName: string;
  amountInr: number;
  utrReference: string;
  note?: string;
  submittedByUid?: string;
}): Promise<string> {
  const rand = Math.floor(Math.random() * 1e9)
    .toString(36)
    .padStart(6, '0');
  const donationId = `don_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const path = `donations/${donationId}`;
  try {
    const payload: Record<string, unknown> = {
      donationId,
      donorName: params.donorName.trim().slice(0, 60) || 'Anonymous',
      amountInr: params.amountInr,
      utrReference: params.utrReference.trim().slice(0, 64),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanNote = (params.note || '').trim().slice(0, 200);
    if (cleanNote) payload.note = cleanNote;
    if (params.submittedByUid) payload.submittedByUid = params.submittedByUid;

    await setDoc(doc(db, path), payload);
    return donationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRecentDonationsForAdmin(): Promise<DonationRecord[]> {
  try {
    const q = query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDonationDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'donations');
  }
}

export async function updateDonationStatusInFirestore(params: {
  donation: DonationRecord;
  nextStatus: 'verified' | 'not_received';
  actor: UserProfile;
}): Promise<void> {
  const logId = `log_don_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const donationPath = `donations/${params.donation.donationId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, donationPath), {
      status: params.nextStatus,
      verifiedBy: params.actor.uid,
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_logs', logId), {
      logId,
      actorId: params.actor.uid,
      actorEmail: params.actor.email,
      action: params.nextStatus === 'verified' ? 'VERIFY_DONATION' : 'MARK_DONATION_NOT_RECEIVED',
      targetType: 'donation',
      targetId: params.donation.donationId,
      details: `Marked ${params.donation.donorName} (₹${params.donation.amountInr}, Ref: ${params.donation.utrReference}) as ${params.nextStatus}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, donationPath);
  }
}


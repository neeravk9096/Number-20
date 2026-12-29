import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from '../lib/firebase';
import { isAuthorizedAdminEmail } from '../lib/adminConfig';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import {
  createRoundInFirestore,
  ensurePlayerProvisioned,
  fetchAllUsersForAdmin,
  fetchRecentAdminLogs,
  fetchRecentDonationsForAdmin,
  fetchRoundPredictionsForAdmin,
  grantVirtualPointsInFirestore,
  updateDonationStatusInFirestore,
  mapPredictionDoc,
  mapPublicProfileDoc,
  mapResultDoc,
  mapRoundDoc,
  mapTransactionDoc,
  mapWalletDoc,
  publishResultAndSettleInFirestore,
  submitPredictionToFirestore,
  togglePlayerStatusInFirestore,
  updateDisplayNameInFirestore,
  updateRoundStatusInFirestore,
} from '../lib/firestoreService';
import {
  calculatePayout,
  canSubmitPrediction,
  isValidPick,
  makePredictionId,
  sanitizeDisplayName,
  validateStake,
} from '../lib/gameRules';
import {
  createInitialSandboxState,
  SANDBOX_STORAGE_KEY,
  type LocalSandboxState,
} from '../lib/practiceSeed';
import { requestRoundCommit, requestServerDraw, type DrawResponse } from '../lib/rngClient';
import { hmacSha256Hex, sha256Hex } from '../lib/fairness';
import { digestHexToWinningNumber } from '../lib/gameRules';
import type {
  AccountStatus,
  AdminLogEntry,
  DonationRecord,
  GameRound,
  PredictionRecord,
  PublicPlayerProfile,
  RoundResult,
  UserProfile,
  WalletRecord,
  WalletTransaction,
} from '../lib/types';

function loadSandbox(): LocalSandboxState {
  try {
    const raw = window.localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSandboxState;
      if (parsed && Array.isArray(parsed.rounds) && parsed.player && parsed.wallet) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return createInitialSandboxState();
}

function saveSandbox(state: LocalSandboxState): void {
  try {
    window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export interface Notice {
  type: 'success' | 'error' | 'info';
  text: string;
}

export function useNumber20Store() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudWallet, setCloudWallet] = useState<WalletRecord | null>(null);
  const [cloudRounds, setCloudRounds] = useState<GameRound[]>([]);
  const [cloudResults, setCloudResults] = useState<RoundResult[]>([]);
  const [cloudLeaderboard, setCloudLeaderboard] = useState<PublicPlayerProfile[]>([]);
  const [cloudPredictions, setCloudPredictions] = useState<PredictionRecord[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<WalletTransaction[]>([]);
  const [cloudUsers, setCloudUsers] = useState<UserProfile[]>([]);
  const [cloudAdminLogs, setCloudAdminLogs] = useState<AdminLogEntry[]>([]);
  const [cloudDonations, setCloudDonations] = useState<DonationRecord[]>([]);
  const [cloudRoundPredictions, setCloudRoundPredictions] = useState<PredictionRecord[]>([]);

  const [sandbox, setSandbox] = useState<LocalSandboxState>(() => loadSandbox());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingDraw, setPendingDraw] = useState<DrawResponse | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [latestReveal, setLatestReveal] = useState<{
    round: GameRound;
    result: RoundResult;
    playerPrediction?: PredictionRecord;
  } | null>(null);

  const commitBootedRef = useRef(false);
  const isCloudMode = Boolean(firebaseUser && cloudProfile);
  const verifiedAdmin = Boolean(
    isAdmin && firebaseUser && isAuthorizedAdminEmail(firebaseUser.email, firebaseUser.emailVerified),
  );

  // Live 1s clock for countdown timers
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-dismiss transient notices
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Startup connection check & Auth listener
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setCloudProfile(null);
        setCloudWallet(null);
        setIsAdmin(false);
        setCloudUsers([]);
        setCloudAdminLogs([]);
        setCloudDonations([]);
        setCloudRoundPredictions([]);
        setAuthReady(true);
        return;
      }
      try {
        const provisioned = await ensurePlayerProvisioned(user);
        setCloudProfile(provisioned.profile);
        setCloudWallet(provisioned.wallet);
        setIsAdmin(provisioned.isAdmin);
        setAuthError(null);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize player account.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Persist local sandbox whenever it updates
  useEffect(() => {
    if (!isCloudMode) {
      saveSandbox(sandbox);
    }
  }, [sandbox, isCloudMode]);

  // Hydrate real cryptographic commit hash for the initial active sandbox round and historical proofs
  useEffect(() => {
    if (isCloudMode || commitBootedRef.current) return;
    commitBootedRef.current = true;

    const active = sandbox.rounds.find((r) => r.status === 'open');
    if (active && /^0+$/.test(active.commitHash)) {
      requestRoundCommit(active.roundId)
        .then((res) => {
          setSandbox((prev) => ({
            ...prev,
            rounds: prev.rounds.map((r) =>
              r.roundId === active.roundId ? { ...r, commitHash: res.commitHash } : r,
            ),
          }));
        })
        .catch(() => {});
    }

    // Ensure seeded past results verify accurately with Web Crypto API
    Promise.all(
      sandbox.results.map(async (res) => {
        const computedCommit = await sha256Hex(`${res.serverSeed}:${res.roundId}`);
        const computedDigest = await hmacSha256Hex(res.serverSeed, `${res.roundId}:${res.clientNonce}`);
        const computedWin = digestHexToWinningNumber(computedDigest);
        return {
          ...res,
          commitHash: computedCommit,
          digest: computedDigest,
          winningNumber: computedWin,
        };
      }),
    )
      .then((verifiedResults) => {
        const winMap = new Map(verifiedResults.map((r) => [r.roundId, r]));
        setSandbox((prev) => ({
          ...prev,
          results: prev.results.map((r) => winMap.get(r.roundId) || r),
          rounds: prev.rounds.map((rd) => {
            const match = winMap.get(rd.roundId);
            return match
              ? { ...rd, commitHash: match.commitHash, winningNumber: match.winningNumber }
              : rd;
          }),
        }));
      })
      .catch(() => {});
  }, [isCloudMode, sandbox.rounds, sandbox.results]);

  // Firestore real-time listeners when authenticated
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid || !cloudProfile) return;

    const unsubRounds = onSnapshot(
      query(collection(db, 'rounds'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => setCloudRounds(snap.docs.map((d) => mapRoundDoc(d.data()))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'rounds'),
    );

    const unsubResults = onSnapshot(
      query(collection(db, 'results'), orderBy('publishedAt', 'desc'), limit(30)),
      (snap) => setCloudResults(snap.docs.map((d) => mapResultDoc(d.data()))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'results'),
    );

    const unsubBoard = onSnapshot(
      query(collection(db, 'public_profiles'), orderBy('balance', 'desc'), limit(50)),
      (snap) => setCloudLeaderboard(snap.docs.map((d) => mapPublicProfileDoc(d.data()))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'public_profiles'),
    );

    const unsubWallet = onSnapshot(
      doc(db, 'wallets', uid),
      (snap) => {
        if (snap.exists()) setCloudWallet(mapWalletDoc(snap.data()));
      },
      (err) => handleFirestoreError(err, OperationType.GET, `wallets/${uid}`),
    );

    const unsubPreds = onSnapshot(
      query(collection(db, 'predictions'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => mapPredictionDoc(d.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudPredictions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'predictions'),
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => mapTransactionDoc(d.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'),
    );

    return () => {
      unsubRounds();
      unsubResults();
      unsubBoard();
      unsubWallet();
      unsubPreds();
      unsubTx();
    };
  }, [authReady, uid, cloudProfile]);

  const refreshAdminData = useCallback(
    async (selectedRoundId?: string) => {
      if (!isCloudMode || !verifiedAdmin) return;
      try {
        const [users, logs, donations] = await Promise.all([
          fetchAllUsersForAdmin(),
          fetchRecentAdminLogs(),
          fetchRecentDonationsForAdmin(),
        ]);
        setCloudUsers(users);
        setCloudAdminLogs(logs);
        setCloudDonations(donations);
        if (selectedRoundId) {
          const rPreds = await fetchRoundPredictionsForAdmin(selectedRoundId);
          setCloudRoundPredictions(rPreds);
        }
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Unable to load admin records.' });
      }
    },
    [isCloudMode, verifiedAdmin],
  );

  // Derived active dataset
  const player = isCloudMode ? cloudProfile! : sandbox.player;
  const wallet = isCloudMode && cloudWallet ? cloudWallet : sandbox.wallet;
  const rounds = isCloudMode ? cloudRounds : sandbox.rounds;
  const results = isCloudMode ? cloudResults : sandbox.results;
  const leaderboard = useMemo(() => {
    const base = isCloudMode ? cloudLeaderboard : sandbox.publicProfiles;
    return [...base].sort((a, b) => b.balance - a.balance || b.wins - a.wins);
  }, [isCloudMode, cloudLeaderboard, sandbox.publicProfiles]);

  const myPredictions = useMemo(() => {
    if (isCloudMode) return cloudPredictions;
    return sandbox.predictions
      .filter((p) => p.userId === sandbox.player.uid)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [isCloudMode, cloudPredictions, sandbox.predictions, sandbox.player.uid]);

  const myTransactions = useMemo(() => {
    if (isCloudMode) return cloudTransactions;
    return [...sandbox.transactions].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [isCloudMode, cloudTransactions, sandbox.transactions]);

  const adminUsers = isCloudMode ? cloudUsers : sandbox.users;
  const adminLogs = isCloudMode
    ? cloudAdminLogs
    : [...sandbox.adminLogs].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const allPredictions = isCloudMode ? cloudRoundPredictions : sandbox.predictions;

  const activeRound = useMemo(() => {
    return (
      rounds.find((r) => r.status === 'open') ||
      rounds.find((r) => r.status === 'locked' || r.status === 'drawn') ||
      rounds.find((r) => r.status === 'scheduled') ||
      rounds[0] ||
      null
    );
  }, [rounds]);

  const currentRoundPrediction = useMemo(() => {
    if (!activeRound) return undefined;
    return myPredictions.find((p) => p.roundId === activeRound.roundId);
  }, [activeRound, myPredictions]);

  // Actions
  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setNotice({ type: 'success', text: 'Signed in with Google. Live Firestore sync is active.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      setAuthError(msg);
      setNotice({ type: 'error', text: msg });
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthBusy(true);
    try {
      if (firebaseUser) {
        await signOut(auth);
      }
      setNotice({ type: 'info', text: 'Signed out. Switched back to local preview mode.' });
    } finally {
      setAuthBusy(false);
    }
  }, [firebaseUser]);

  const updateDisplayName = useCallback(
    async (newName: string) => {
      const clean = sanitizeDisplayName(newName);
      if (clean.length < 2) {
        setNotice({ type: 'error', text: 'Display name must be at least 2 characters.' });
        return false;
      }
      setBusyAction('profile');
      try {
        if (isCloudMode) {
          const updated = await updateDisplayNameInFirestore(player.uid, clean);
          setCloudProfile((prev) => (prev ? { ...prev, displayName: updated } : prev));
        } else {
          setSandbox((prev) => ({
            ...prev,
            player: { ...prev.player, displayName: clean, updatedAtMs: Date.now() },
            users: prev.users.map((u) => (u.uid === prev.player.uid ? { ...u, displayName: clean } : u)),
            publicProfiles: prev.publicProfiles.map((p) =>
              p.uid === prev.player.uid ? { ...p, displayName: clean } : p,
            ),
          }));
        }
        setNotice({ type: 'success', text: 'Display name updated.' });
        return true;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Could not update display name.' });
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, player.uid],
  );

  const submitPrediction = useCallback(
    async (chosenNumber: number, stake: number) => {
      if (!activeRound) {
        setNotice({ type: 'error', text: 'No active round is currently available.' });
        return false;
      }
      if (!isValidPick(chosenNumber)) {
        setNotice({ type: 'error', text: 'Select a number between 1 and 20.' });
        return false;
      }
      const gate = canSubmitPrediction({
        roundStatus: activeRound.status,
        closesAtMs: activeRound.closesAtMs,
        nowMs: Date.now(),
        hasExistingPrediction: Boolean(currentRoundPrediction),
        accountStatus: player.status,
      });
      if (!gate.allowed) {
        setNotice({ type: 'error', text: gate.reason || 'Predictions are currently locked.' });
        return false;
      }
      const stakeError = validateStake(stake, wallet.balance, activeRound.minStake, activeRound.maxStake);
      if (stakeError) {
        setNotice({ type: 'error', text: stakeError });
        return false;
      }

      setBusyAction('predict');
      try {
        if (isCloudMode) {
          await submitPredictionToFirestore({
            roundId: activeRound.roundId,
            user: player,
            chosenNumber,
            stake,
          });
        } else {
          const now = Date.now();
          const predictionId = makePredictionId(activeRound.roundId, player.uid);
          const nextBalance = wallet.balance - stake;
          const tx: WalletTransaction = {
            txId: `stk_${activeRound.roundId}_${player.uid}`,
            userId: player.uid,
            roundId: activeRound.roundId,
            type: 'prediction_stake',
            amount: -stake,
            balanceAfter: nextBalance,
            note: `Picked #${chosenNumber} in ${activeRound.label}`,
            createdAtMs: now,
          };
          const pred: PredictionRecord = {
            predictionId,
            roundId: activeRound.roundId,
            userId: player.uid,
            playerId: player.playerId,
            displayName: player.displayName,
            chosenNumber,
            stake,
            status: 'pending',
            pointsAwarded: 0,
            createdAtMs: now,
            updatedAtMs: now,
          };
          setSandbox((prev) => ({
            ...prev,
            wallet: {
              ...prev.wallet,
              balance: nextBalance,
              totalStaked: prev.wallet.totalStaked + stake,
              lastTxId: tx.txId,
              updatedAtMs: now,
            },
            publicProfiles: prev.publicProfiles.map((p) =>
              p.uid === player.uid
                ? { ...p, balance: nextBalance, totalPredictions: p.totalPredictions + 1, updatedAtMs: now }
                : p,
            ),
            rounds: prev.rounds.map((r) =>
              r.roundId === activeRound.roundId
                ? {
                    ...r,
                    totalPredictions: r.totalPredictions + 1,
                    totalPool: r.totalPool + stake,
                    updatedAtMs: now,
                  }
                : r,
            ),
            predictions: [pred, ...prev.predictions],
            transactions: [tx, ...prev.transactions],
          }));
        }
        setNotice({
          type: 'success',
          text: `Locked #${chosenNumber} for ${activeRound.label} (${stake} pts).`,
        });
        return true;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to submit prediction.' });
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [activeRound, currentRoundPrediction, isCloudMode, player, wallet.balance],
  );

  // Admin Operations
  const createRound = useCallback(
    async (params: {
      roundId: string;
      label: string;
      durationSeconds: number;
      minStake: number;
      maxStake: number;
      openImmediately: boolean;
    }) => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return false;
      }
      setBusyAction('create-round');
      try {
        const cleanId = params.roundId.trim();
        const commit = await requestRoundCommit(cleanId);
        const status = params.openImmediately ? 'open' : 'scheduled';

        if (isCloudMode) {
          await createRoundInFirestore({
            roundId: cleanId,
            label: params.label.trim(),
            durationSeconds: params.durationSeconds,
            minStake: params.minStake,
            maxStake: params.maxStake,
            commitHash: commit.commitHash,
            status,
            actor: player,
          });
          await refreshAdminData(cleanId);
        } else {
          const now = Date.now();
          const newRound: GameRound = {
            roundId: cleanId,
            label: params.label.trim(),
            status,
            durationSeconds: params.durationSeconds,
            minStake: params.minStake,
            maxStake: params.maxStake,
            opensAtMs: now,
            closesAtMs: now + params.durationSeconds * 1000,
            commitHash: commit.commitHash,
            totalPredictions: 0,
            totalPool: 0,
            createdBy: player.uid,
            createdAtMs: now,
            updatedAtMs: now,
          };
          const log: AdminLogEntry = {
            logId: `log_cr_${now}`,
            actorId: player.uid,
            actorEmail: player.email,
            action: 'CREATE_ROUND',
            targetType: 'round',
            targetId: cleanId,
            details: `Created ${newRound.label} (${params.durationSeconds}s, hash=${commit.commitHash.slice(0, 12)}…)`,
            createdAtMs: now,
          };
          setSandbox((prev) => ({
            ...prev,
            rounds: [newRound, ...prev.rounds],
            adminLogs: [log, ...prev.adminLogs],
          }));
        }
        setNotice({ type: 'success', text: `Created ${params.label} with pre-committed SHA-256 hash.` });
        return true;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to create round.' });
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const setRoundStatus = useCallback(
    async (round: GameRound, status: 'open' | 'locked') => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return false;
      }
      if (round.status === 'published') {
        setNotice({ type: 'error', text: 'Published rounds are permanently locked.' });
        return false;
      }
      setBusyAction(`status-${round.roundId}`);
      try {
        if (isCloudMode) {
          await updateRoundStatusInFirestore({ round, status, actor: player });
          await refreshAdminData(round.roundId);
        } else {
          const now = Date.now();
          const log: AdminLogEntry = {
            logId: `log_st_${now}`,
            actorId: player.uid,
            actorEmail: player.email,
            action: status === 'open' ? 'OPEN_ROUND' : 'LOCK_ROUND',
            targetType: 'round',
            targetId: round.roundId,
            details: `Transitioned ${round.label} to ${status}`,
            createdAtMs: now,
          };
          setSandbox((prev) => ({
            ...prev,
            rounds: prev.rounds.map((r) =>
              r.roundId === round.roundId
                ? {
                    ...r,
                    status,
                    ...(status === 'open'
                      ? { opensAtMs: now, closesAtMs: now + r.durationSeconds * 1000 }
                      : {}),
                    updatedAtMs: now,
                  }
                : r,
            ),
            adminLogs: [log, ...prev.adminLogs],
          }));
        }
        setNotice({ type: 'info', text: `${round.label} is now ${status}.` });
        return true;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update round status.' });
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const generateVerifiableResult = useCallback(
    async (round: GameRound) => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return null;
      }
      if (round.status === 'published') {
        setNotice({ type: 'error', text: 'Result is already published and immutable.' });
        return null;
      }
      setBusyAction(`draw-${round.roundId}`);
      try {
        const draw = await requestServerDraw({
          roundId: round.roundId,
          clientNonce: `draw-${round.roundId}`,
          expectedCommitHash: /^0+$/.test(round.commitHash) ? undefined : round.commitHash,
        });
        setPendingDraw(draw);
        if (!isCloudMode) {
          setSandbox((prev) => ({
            ...prev,
            rounds: prev.rounds.map((r) =>
              r.roundId === round.roundId
                ? { ...r, status: 'drawn', commitHash: draw.commitHash, winningNumber: draw.winningNumber }
                : r,
            ),
          }));
        }
        setNotice({
          type: 'success',
          text: `Server draw generated #${draw.winningNumber} for ${round.label}. Review proof and publish.`,
        });
        return draw;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to draw result.' });
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin],
  );

  const publishResult = useCallback(
    async (round: GameRound, draw: DrawResponse) => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return false;
      }
      if (round.status === 'published') {
        setNotice({ type: 'error', text: 'Result is already published and cannot be altered.' });
        return false;
      }
      setBusyAction(`publish-${round.roundId}`);
      try {
        if (isCloudMode) {
          await publishResultAndSettleInFirestore({ round, draw, actor: player });
          await refreshAdminData(round.roundId);
          setPendingDraw(null);
        } else {
          const now = Date.now();
          const newResult: RoundResult = {
            roundId: round.roundId,
            winningNumber: draw.winningNumber,
            commitHash: draw.commitHash,
            serverSeed: draw.serverSeed,
            clientNonce: draw.clientNonce,
            digest: draw.digest,
            algorithm: 'HMAC-SHA256-MOD20',
            publishedBy: player.uid,
            publishedAtMs: now,
          };

          let settledCount = 0;
          let totalAwarded = 0;
          let playerUpdatedPred: PredictionRecord | undefined;

          setSandbox((prev) => {
            const nextWallet = { ...prev.wallet };
            const nextTx = [...prev.transactions];
            const nextProfiles = [...prev.publicProfiles];

            const nextPreds = prev.predictions.map((pred) => {
              if (pred.roundId !== round.roundId || pred.status !== 'pending') return pred;
              const outcome = calculatePayout(pred.chosenNumber, draw.winningNumber, pred.stake);
              settledCount += 1;
              totalAwarded += outcome.pointsAwarded;
              const updatedPred: PredictionRecord = {
                ...pred,
                status: outcome.status,
                pointsAwarded: outcome.pointsAwarded,
                updatedAtMs: now,
              };
              if (pred.userId === prev.player.uid) {
                playerUpdatedPred = updatedPred;
                if (outcome.pointsAwarded > 0) {
                  nextWallet.balance += outcome.pointsAwarded;
                  nextWallet.totalEarned += outcome.pointsAwarded;
                  nextWallet.updatedAtMs = now;
                  const tx: WalletTransaction = {
                    txId: `win_${round.roundId}_${pred.userId}`,
                    userId: pred.userId,
                    roundId: round.roundId,
                    type: outcome.status === 'won' ? 'exact_win' : 'adjacent_win',
                    amount: outcome.pointsAwarded,
                    balanceAfter: nextWallet.balance,
                    note:
                      outcome.status === 'won'
                        ? `Exact match #${draw.winningNumber} in ${round.label} (18x)`
                        : `Adjacent pick #${pred.chosenNumber} vs #${draw.winningNumber} (2x)`,
                    createdAtMs: now,
                  };
                  nextTx.unshift(tx);
                }
              }
              const profIdx = nextProfiles.findIndex((p) => p.uid === pred.userId);
              if (profIdx >= 0) {
                const cur = nextProfiles[profIdx];
                nextProfiles[profIdx] = {
                  ...cur,
                  balance: cur.balance + outcome.pointsAwarded,
                  wins: cur.wins + (outcome.status === 'won' ? 1 : 0),
                  streak: outcome.status === 'won' ? cur.streak + 1 : outcome.status === 'lost' ? 0 : cur.streak,
                  updatedAtMs: now,
                };
              }
              return updatedPred;
            });

            const log: AdminLogEntry = {
              logId: `log_pub_${now}`,
              actorId: player.uid,
              actorEmail: player.email,
              action: 'PUBLISH_RESULT',
              targetType: 'result',
              targetId: round.roundId,
              details: `Published #${draw.winningNumber} for ${round.label}; settled ${settledCount} picks; awarded ${totalAwarded} pts`,
              createdAtMs: now,
            };

            return {
              ...prev,
              wallet: nextWallet,
              publicProfiles: nextProfiles,
              predictions: nextPreds,
              transactions: nextTx,
              results: [newResult, ...prev.results.filter((r) => r.roundId !== round.roundId)],
              rounds: prev.rounds.map((r) =>
                r.roundId === round.roundId
                  ? { ...r, status: 'published', commitHash: draw.commitHash, winningNumber: draw.winningNumber, updatedAtMs: now }
                  : r,
              ),
              adminLogs: [log, ...prev.adminLogs],
            };
          });

          setPendingDraw(null);
          setLatestReveal({
            round: { ...round, status: 'published', winningNumber: draw.winningNumber },
            result: newResult,
            playerPrediction: playerUpdatedPred,
          });
        }
        setNotice({
          type: 'success',
          text: `Published #${draw.winningNumber} permanently for ${round.label}.`,
        });
        return true;
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to publish result.' });
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const togglePlayerStatus = useCallback(
    async (target: UserProfile, nextStatus: AccountStatus) => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return;
      }
      setBusyAction(`user-${target.uid}`);
      try {
        if (isCloudMode) {
          await togglePlayerStatusInFirestore({ target, nextStatus, actor: player });
          await refreshAdminData();
        } else {
          const now = Date.now();
          const log: AdminLogEntry = {
            logId: `log_usr_${now}`,
            actorId: player.uid,
            actorEmail: player.email,
            action: nextStatus === 'suspended' ? 'SUSPEND_USER' : 'ACTIVATE_USER',
            targetType: 'user',
            targetId: target.uid,
            details: `Set ${target.playerId} (${target.displayName}) to ${nextStatus}`,
            createdAtMs: now,
          };
          setSandbox((prev) => ({
            ...prev,
            users: prev.users.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u)),
            player: prev.player.uid === target.uid ? { ...prev.player, status: nextStatus } : prev.player,
            adminLogs: [log, ...prev.adminLogs],
          }));
        }
        setNotice({ type: 'info', text: `${target.displayName} is now ${nextStatus}.` });
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update account.' });
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const adjustPlayerPoints = useCallback(
    async (target: UserProfile, amount: number, note: string) => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return;
      }
      setBusyAction(`grant-${target.uid}`);
      try {
        if (isCloudMode) {
          await grantVirtualPointsInFirestore({ target, amount, note, actor: player });
          await refreshAdminData();
        } else {
          const now = Date.now();
          setSandbox((prev) => {
            const prof = prev.publicProfiles.find((p) => p.uid === target.uid);
            const curBal = target.uid === prev.player.uid ? prev.wallet.balance : prof?.balance ?? 0;
            const nextBal = Math.max(0, curBal + amount);
            const delta = nextBal - curBal;
            const log: AdminLogEntry = {
              logId: `log_adj_${now}`,
              actorId: player.uid,
              actorEmail: player.email,
              action: 'ADJUST_WALLET',
              targetType: 'wallet',
              targetId: target.uid,
              details: `Adjusted ${target.playerId} by ${delta >= 0 ? '+' : ''}${delta} pts (${note || 'manual adjustment'})`,
              createdAtMs: now,
            };
            const nextTx =
              target.uid === prev.player.uid
                ? [
                    {
                      txId: `adj_${now}`,
                      userId: target.uid,
                      type: 'admin_adjustment' as const,
                      amount: delta,
                      balanceAfter: nextBal,
                      note: note || 'Admin virtual points adjustment',
                      createdAtMs: now,
                    },
                    ...prev.transactions,
                  ]
                : prev.transactions;
            return {
              ...prev,
              wallet:
                target.uid === prev.player.uid
                  ? {
                      ...prev.wallet,
                      balance: nextBal,
                      totalEarned: delta > 0 ? prev.wallet.totalEarned + delta : prev.wallet.totalEarned,
                    }
                  : prev.wallet,
              publicProfiles: prev.publicProfiles.map((p) =>
                p.uid === target.uid ? { ...p, balance: nextBal } : p,
              ),
              transactions: nextTx,
              adminLogs: [log, ...prev.adminLogs],
            };
          });
        }
        setNotice({ type: 'success', text: `Adjusted ${target.displayName}'s virtual points.` });
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Adjustment failed.' });
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const updateDonationStatus = useCallback(
    async (donation: DonationRecord, nextStatus: 'verified' | 'not_received') => {
      if (!verifiedAdmin || !isCloudMode) {
        setNotice({ type: 'error', text: 'Access denied. Verified administrator sign-in required.' });
        return;
      }
      setBusyAction(`donation-${donation.donationId}`);
      try {
        await updateDonationStatusInFirestore({
          donation,
          nextStatus,
          actor: player,
        });
        await refreshAdminData();
        setNotice({
          type: nextStatus === 'verified' ? 'success' : 'info',
          text: `Marked donation from ${donation.donorName} (₹${donation.amountInr}) as ${nextStatus.replace('_', ' ')}.`,
        });
      } catch (err) {
        setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update donation status.' });
      } finally {
        setBusyAction(null);
      }
    },
    [isCloudMode, verifiedAdmin, player, refreshAdminData],
  );

  const resetSandbox = useCallback(() => {
    const fresh = createInitialSandboxState();
    setSandbox(fresh);
    setPendingDraw(null);
    setLatestReveal(null);
    commitBootedRef.current = false;
    setNotice({ type: 'info', text: 'Local preview state reset.' });
  }, []);

  return {
    authReady,
    authBusy,
    authError,
    isCloudMode,
    isAdmin: verifiedAdmin,
    firebaseUser,
    player,
    wallet,
    rounds,
    activeRound,
    results,
    leaderboard,
    myPredictions,
    myTransactions,
    currentRoundPrediction,
    adminUsers,
    adminLogs,
    donations: cloudDonations,
    allPredictions,
    pendingDraw,
    setPendingDraw,
    latestReveal,
    setLatestReveal,
    busyAction,
    notice,
    setNotice,
    nowMs,
    signInWithGoogle,
    logout,
    updateDisplayName,
    submitPrediction,
    createRound,
    setRoundStatus,
    generateVerifiableResult,
    publishResult,
    togglePlayerStatus,
    adjustPlayerPoints,
    updateDonationStatus,
    refreshAdminData,
    resetSandbox,
  };
}

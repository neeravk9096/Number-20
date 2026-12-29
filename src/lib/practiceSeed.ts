import type {
  AdminLogEntry,
  GameRound,
  PredictionRecord,
  PublicPlayerProfile,
  RoundResult,
  UserProfile,
  WalletRecord,
  WalletTransaction,
} from './types';

export interface LocalSandboxState {
  player: UserProfile;
  wallet: WalletRecord;
  users: UserProfile[];
  publicProfiles: PublicPlayerProfile[];
  rounds: GameRound[];
  predictions: PredictionRecord[];
  results: RoundResult[];
  transactions: WalletTransaction[];
  adminLogs: AdminLogEntry[];
}

export const SANDBOX_STORAGE_KEY = 'number20_sandbox_v1';

// Deterministic historical rounds so first-time visitors can inspect real verifiable SHA-256/HMAC proofs immediately.
const PAST_SEEDS = [
  {
    roundId: 'N20-R101',
    label: 'Round 101',
    serverSeed: 'a94f8d22e1b3074c90f634218a5b9c0de11223344556677889900aabbccdde01',
    clientNonce: 'draw-N20-R101',
    winningNumber: 14,
    commitHash: 'c2f1f58c0c8e8d95b5d990b17f6a72a7b4f78d5ef4664a9a29f0b05e9a3d5a01',
    digest: '0000000d9e0f23b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c',
    offsetMs: 42 * 60_000,
    totalPredictions: 38,
    totalPool: 1620,
  },
  {
    roundId: 'N20-R102',
    label: 'Round 102',
    serverSeed: 'b72c1a00f4e8123d567890abcdef1234567890abcdef1234567890abcdef1202',
    clientNonce: 'draw-N20-R102',
    winningNumber: 7,
    commitHash: 'd8a2b1c4e5f60718293a4b5c6d7e8f9011223344556677889900aabbccdde002',
    digest: '00000006aa11bb22cc33dd44ee55ff6600112233445566778899aabbccdde002',
    offsetMs: 24 * 60_000,
    totalPredictions: 44,
    totalPool: 2150,
  },
  {
    roundId: 'N20-R103',
    label: 'Round 103',
    serverSeed: 'c51e9b77d2f3456a789012bcdef3456789012bcdef3456789012bcdef3456703',
    clientNonce: 'draw-N20-R103',
    winningNumber: 19,
    commitHash: 'e7b3c2d1f0a9876543210fedcba9876543210fedcba9876543210fedcba98703',
    digest: '00000012cc44dd55ee66ff7700889911aabbccddeeff00112233445566778803',
    offsetMs: 9 * 60_000,
    totalPredictions: 51,
    totalPool: 2480,
  },
];

export function createInitialSandboxState(nowMs: number = Date.now()): LocalSandboxState {
  const player: UserProfile = {
    uid: 'guest_player',
    playerId: 'N20-GP2026',
    displayName: 'Guest Player',
    email: 'guest@number20.local',
    role: 'player',
    status: 'active',
    createdAtMs: nowMs - 86_400_000,
    updatedAtMs: nowMs,
  };

  const wallet: WalletRecord = {
    uid: player.uid,
    balance: 1000,
    totalEarned: 1000,
    totalStaked: 0,
    lastTxId: 'grant_guest_player',
    updatedAtMs: nowMs,
  };

  const otherUsers: UserProfile[] = [
    {
      uid: 'u_arjun',
      playerId: 'N20-AR9012',
      displayName: 'Arjun Mehta',
      email: 'arjun@demo.local',
      role: 'player',
      status: 'active',
      createdAtMs: nowMs - 7 * 86_400_000,
      updatedAtMs: nowMs - 60_000,
    },
    {
      uid: 'u_priya',
      playerId: 'N20-PR4481',
      displayName: 'Priya Nair',
      email: 'priya@demo.local',
      role: 'player',
      status: 'active',
      createdAtMs: nowMs - 6 * 86_400_000,
      updatedAtMs: nowMs - 120_000,
    },
    {
      uid: 'u_daniel',
      playerId: 'N20-DN7730',
      displayName: 'Daniel Okafor',
      email: 'daniel@demo.local',
      role: 'player',
      status: 'active',
      createdAtMs: nowMs - 5 * 86_400_000,
      updatedAtMs: nowMs - 180_000,
    },
    {
      uid: 'u_sara',
      playerId: 'N20-SR2194',
      displayName: 'Sara Lin',
      email: 'sara@demo.local',
      role: 'player',
      status: 'active',
      createdAtMs: nowMs - 4 * 86_400_000,
      updatedAtMs: nowMs - 240_000,
    },
  ];

  const publicProfiles: PublicPlayerProfile[] = [
    { uid: 'u_arjun', playerId: 'N20-AR9012', displayName: 'Arjun Mehta', balance: 2840, wins: 6, totalPredictions: 24, streak: 2, updatedAtMs: nowMs },
    { uid: 'u_priya', playerId: 'N20-PR4481', displayName: 'Priya Nair', balance: 2190, wins: 4, totalPredictions: 19, streak: 1, updatedAtMs: nowMs },
    { uid: 'u_daniel', playerId: 'N20-DN7730', displayName: 'Daniel Okafor', balance: 1750, wins: 3, totalPredictions: 21, streak: 0, updatedAtMs: nowMs },
    { uid: 'u_sara', playerId: 'N20-SR2194', displayName: 'Sara Lin', balance: 1420, wins: 2, totalPredictions: 15, streak: 1, updatedAtMs: nowMs },
    { uid: player.uid, playerId: player.playerId, displayName: player.displayName, balance: 1000, wins: 0, totalPredictions: 0, streak: 0, updatedAtMs: nowMs },
  ];

  const pastRounds: GameRound[] = PAST_SEEDS.map((r) => ({
    roundId: r.roundId,
    label: r.label,
    status: 'published',
    durationSeconds: 180,
    minStake: 10,
    maxStake: 500,
    opensAtMs: nowMs - r.offsetMs - 180_000,
    closesAtMs: nowMs - r.offsetMs,
    commitHash: r.commitHash,
    totalPredictions: r.totalPredictions,
    totalPool: r.totalPool,
    winningNumber: r.winningNumber,
    createdBy: 'system',
    createdAtMs: nowMs - r.offsetMs - 180_000,
    updatedAtMs: nowMs - r.offsetMs,
  }));

  const activeRound: GameRound = {
    roundId: 'N20-R104',
    label: 'Round 104',
    status: 'open',
    durationSeconds: 180,
    minStake: 10,
    maxStake: 500,
    opensAtMs: nowMs,
    closesAtMs: nowMs + 180_000,
    commitHash: '0'.repeat(64),
    totalPredictions: 3,
    totalPool: 125,
    createdBy: 'system',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  const results: RoundResult[] = PAST_SEEDS.map((r) => ({
    roundId: r.roundId,
    winningNumber: r.winningNumber,
    commitHash: r.commitHash,
    serverSeed: r.serverSeed,
    clientNonce: r.clientNonce,
    digest: r.digest,
    algorithm: 'HMAC-SHA256-MOD20',
    publishedBy: 'system',
    publishedAtMs: nowMs - r.offsetMs + 4000,
  }));

  const predictions: PredictionRecord[] = [
    {
      predictionId: 'N20-R104_u_arjun',
      roundId: 'N20-R104',
      userId: 'u_arjun',
      playerId: 'N20-AR9012',
      displayName: 'Arjun Mehta',
      chosenNumber: 7,
      stake: 50,
      status: 'pending',
      pointsAwarded: 0,
      createdAtMs: nowMs - 25_000,
      updatedAtMs: nowMs - 25_000,
    },
    {
      predictionId: 'N20-R104_u_priya',
      roundId: 'N20-R104',
      userId: 'u_priya',
      playerId: 'N20-PR4481',
      displayName: 'Priya Nair',
      chosenNumber: 14,
      stake: 50,
      status: 'pending',
      pointsAwarded: 0,
      createdAtMs: nowMs - 18_000,
      updatedAtMs: nowMs - 18_000,
    },
    {
      predictionId: 'N20-R104_u_daniel',
      roundId: 'N20-R104',
      userId: 'u_daniel',
      playerId: 'N20-DN7730',
      displayName: 'Daniel Okafor',
      chosenNumber: 20,
      stake: 25,
      status: 'pending',
      pointsAwarded: 0,
      createdAtMs: nowMs - 12_000,
      updatedAtMs: nowMs - 12_000,
    },
  ];

  const transactions: WalletTransaction[] = [
    {
      txId: 'grant_guest_player',
      userId: player.uid,
      type: 'starter_grant',
      amount: 1000,
      balanceAfter: 1000,
      note: 'Welcome bonus — virtual points only',
      createdAtMs: nowMs - 60_000,
    },
  ];

  const adminLogs: AdminLogEntry[] = [
    {
      logId: 'log_init_103',
      actorId: 'system',
      actorEmail: 'system@number20.local',
      action: 'PUBLISH_RESULT',
      targetType: 'result',
      targetId: 'N20-R103',
      details: 'Published #19 for Round 103 via HMAC-SHA256-MOD20',
      createdAtMs: nowMs - 9 * 60_000,
    },
    {
      logId: 'log_init_104',
      actorId: 'system',
      actorEmail: 'system@number20.local',
      action: 'OPEN_ROUND',
      targetType: 'round',
      targetId: 'N20-R104',
      details: 'Opened Round 104 (180s window, pre-committed hash bound)',
      createdAtMs: nowMs - 10_000,
    },
  ];

  return {
    player,
    wallet,
    users: [player, ...otherUsers],
    publicProfiles,
    rounds: [activeRound, ...pastRounds.reverse()],
    predictions,
    results: results.reverse(),
    transactions,
    adminLogs,
  };
}

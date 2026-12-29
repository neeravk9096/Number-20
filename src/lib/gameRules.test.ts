import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePayout,
  canSubmitPrediction,
  digestHexToWinningNumber,
  formatCountdown,
  generatePlayerIdFromUid,
  isValidPick,
  makePredictionId,
  PLAYER_ID_PATTERN,
  summarizeDistribution,
  validateStake,
} from './gameRules';

test('isValidPick allows integers 1..20 only', () => {
  assert.equal(isValidPick(1), true);
  assert.equal(isValidPick(20), true);
  assert.equal(isValidPick(0), false);
  assert.equal(isValidPick(21), false);
  assert.equal(isValidPick(7.5), false);
});

test('calculatePayout awards 18x exact, 2x adjacent, 0x miss', () => {
  assert.deepEqual(calculatePayout(12, 12, 50), {
    status: 'won',
    multiplier: 18,
    pointsAwarded: 900,
  });
  assert.deepEqual(calculatePayout(11, 12, 50), {
    status: 'adjacent',
    multiplier: 2,
    pointsAwarded: 100,
  });
  assert.deepEqual(calculatePayout(13, 12, 25), {
    status: 'adjacent',
    multiplier: 2,
    pointsAwarded: 50,
  });
  assert.deepEqual(calculatePayout(5, 12, 50), {
    status: 'lost',
    multiplier: 0,
    pointsAwarded: 0,
  });
});

test('validateStake enforces whole numbers, round bounds, and balance', () => {
  assert.equal(validateStake(25, 1000, 10, 500), null);
  assert.ok(validateStake(5, 1000, 10, 500));
  assert.ok(validateStake(600, 1000, 10, 500));
  assert.ok(validateStake(100, 50, 10, 500));
  assert.ok(validateStake(12.5, 1000, 10, 500));
});

test('canSubmitPrediction prevents duplicate, closed, expired, or suspended entries', () => {
  const now = 1_000_000;
  assert.equal(
    canSubmitPrediction({
      roundStatus: 'open',
      closesAtMs: now + 60_000,
      nowMs: now,
      hasExistingPrediction: false,
      accountStatus: 'active',
    }).allowed,
    true,
  );
  assert.equal(
    canSubmitPrediction({
      roundStatus: 'open',
      closesAtMs: now + 60_000,
      nowMs: now,
      hasExistingPrediction: true,
      accountStatus: 'active',
    }).allowed,
    false,
  );
  assert.equal(
    canSubmitPrediction({
      roundStatus: 'locked',
      closesAtMs: now + 60_000,
      nowMs: now,
      hasExistingPrediction: false,
      accountStatus: 'active',
    }).allowed,
    false,
  );
  assert.equal(
    canSubmitPrediction({
      roundStatus: 'open',
      closesAtMs: now - 1000,
      nowMs: now,
      hasExistingPrediction: false,
      accountStatus: 'active',
    }).allowed,
    false,
  );
  assert.equal(
    canSubmitPrediction({
      roundStatus: 'open',
      closesAtMs: now + 60_000,
      nowMs: now,
      hasExistingPrediction: false,
      accountStatus: 'suspended',
    }).allowed,
    false,
  );
});

test('digestHexToWinningNumber deterministically maps hex digest to 1..20', () => {
  assert.equal(digestHexToWinningNumber('00000000abcdef12'), 1);
  assert.equal(digestHexToWinningNumber('00000013abcdef12'), 20);
  assert.equal(digestHexToWinningNumber('00000014abcdef12'), 1);
  const sample = digestHexToWinningNumber('deadbeef12345678');
  assert.equal(sample >= 1 && sample <= 20, true);
});

test('generatePlayerIdFromUid matches blueprint pattern', () => {
  const id = generatePlayerIdFromUid('abc12345xyz');
  assert.equal(PLAYER_ID_PATTERN.test(id), true);
  assert.equal(generatePlayerIdFromUid('abc12345xyz'), id);
});

test('formatCountdown formats mm:ss and hh:mm:ss', () => {
  assert.equal(formatCountdown(95_000), '01:35');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(3_665_000), '01:01:05');
});

test('makePredictionId creates deterministic composite key', () => {
  assert.equal(makePredictionId('R-2026-01', 'user_abc'), 'R-2026-01_user_abc');
});

test('summarizeDistribution tallies picks across 1..20', () => {
  const dist = summarizeDistribution([
    {
      predictionId: 'a',
      roundId: 'R1',
      userId: 'u1',
      playerId: 'N20-AA1111',
      displayName: 'One',
      chosenNumber: 7,
      stake: 25,
      status: 'pending',
      pointsAwarded: 0,
      createdAtMs: 0,
      updatedAtMs: 0,
    },
    {
      predictionId: 'b',
      roundId: 'R1',
      userId: 'u2',
      playerId: 'N20-BB2222',
      displayName: 'Two',
      chosenNumber: 7,
      stake: 50,
      status: 'pending',
      pointsAwarded: 0,
      createdAtMs: 0,
      updatedAtMs: 0,
    },
  ]);
  assert.equal(dist[7], 2);
  assert.equal(dist[8], 0);
});

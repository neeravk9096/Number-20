import type { ProofVerificationResult, RoundResult } from './types';

export interface CommitResponse {
  roundId: string;
  commitHash: string;
  algorithm: 'HMAC-SHA256-MOD20';
}

export interface DrawResponse {
  roundId: string;
  winningNumber: number;
  commitHash: string;
  serverSeed: string;
  clientNonce: string;
  digest: string;
  algorithm: 'HMAC-SHA256-MOD20';
  drawnAtIso: string;
}

export async function requestRoundCommit(roundId: string): Promise<CommitResponse> {
  const res = await fetch('/api/rng/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roundId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to generate round commitment.');
  }
  return data as CommitResponse;
}

export async function requestServerDraw(params: {
  roundId: string;
  clientNonce?: string;
  expectedCommitHash?: string;
}): Promise<DrawResponse> {
  const res = await fetch('/api/rng/draw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to execute verifiable draw.');
  }
  return data as DrawResponse;
}

export async function verifyProofViaServer(
  result: Pick<RoundResult, 'roundId' | 'commitHash' | 'serverSeed' | 'clientNonce' | 'digest' | 'winningNumber'>,
): Promise<ProofVerificationResult> {
  const res = await fetch('/api/rng/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Verification failed.');
  }
  return data as ProofVerificationResult;
}

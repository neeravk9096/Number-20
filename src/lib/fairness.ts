import { digestHexToWinningNumber } from './gameRules';
import type { ProofVerificationResult, RoundResult } from './types';

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return bufferToHex(digest);
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const keyBytes = new TextEncoder().encode(secret);
  const msgBytes = new TextEncoder().encode(message);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, msgBytes);
  return bufferToHex(sig);
}

/**
 * Independently verifies a published draw right in the player's browser
 * using Web Crypto API — proving the server never altered the seed after committing.
 */
export async function verifyRoundProofInBrowser(result: Pick<
  RoundResult,
  'roundId' | 'commitHash' | 'serverSeed' | 'clientNonce' | 'digest' | 'winningNumber'
>): Promise<ProofVerificationResult> {
  const computedCommitHash = await sha256Hex(`${result.serverSeed}:${result.roundId}`);
  const computedDigest = await hmacSha256Hex(result.serverSeed, `${result.roundId}:${result.clientNonce}`);
  const computedWinningNumber = digestHexToWinningNumber(computedDigest);

  const valid =
    computedCommitHash === result.commitHash.toLowerCase() &&
    computedDigest === result.digest.toLowerCase() &&
    computedWinningNumber === result.winningNumber;

  return {
    valid,
    computedCommitHash,
    computedDigest,
    computedWinningNumber,
  };
}

import crypto from 'node:crypto';

const MASTER_SECRET = process.env.RNG_HMAC_SECRET || '';
const ROUND_ID_RE = /^[a-zA-Z0-9_-]{4,40}$/;
const HEX_64_RE = /^[a-f0-9]{64}$/;
const NONCE_RE = /^[a-zA-Z0-9_.:-]{1,64}$/;
const ALGORITHM = 'HMAC-SHA256-MOD20';

function getSecret(): string {
  if (MASTER_SECRET.trim().length < 16) {
    throw new Error('Configure RNG_HMAC_SECRET (>= 16 characters) in Netlify environment variables.');
  }
  return MASTER_SECRET.trim();
}

function deriveServerSeed(roundId: string): string {
  return crypto.createHmac('sha256', getSecret()).update(`n20-seed:${roundId}`).digest('hex');
}

function computeCommitHash(serverSeed: string, roundId: string): string {
  return crypto.createHash('sha256').update(`${serverSeed}:${roundId}`).digest('hex');
}

function computeDrawDigest(serverSeed: string, roundId: string, clientNonce: string): string {
  return crypto.createHmac('sha256', serverSeed).update(`${roundId}:${clientNonce}`).digest('hex');
}

function digestToWinningNumber(digestHex: string): number {
  return ((Number.parseInt(digestHex.slice(0, 8), 16) >>> 0) % 20) + 1;
}

export async function handler(event: { path: string; httpMethod: string; body: string | null }) {
  const headers = { 'content-type': 'application/json' };
  const route = event.path.split('/').pop() || '';
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let body: Record<string, unknown> = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON payload' }) };
  }

  try {
    if (route === 'commit') {
      const roundId = typeof body.roundId === 'string' ? body.roundId.trim() : '';
      if (!ROUND_ID_RE.test(roundId)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid roundId' }) };
      }
      const serverSeed = deriveServerSeed(roundId);
      const commitHash = computeCommitHash(serverSeed, roundId);
      return { statusCode: 200, headers, body: JSON.stringify({ roundId, commitHash, algorithm: ALGORITHM }) };
    }

    if (route === 'draw') {
      const roundId = typeof body.roundId === 'string' ? body.roundId.trim() : '';
      const clientNonce =
        typeof body.clientNonce === 'string' && body.clientNonce.trim() ? body.clientNonce.trim() : `draw-${roundId}`;
      const expectedCommitHash =
        typeof body.expectedCommitHash === 'string' && body.expectedCommitHash.trim()
          ? body.expectedCommitHash.trim().toLowerCase()
          : undefined;
      if (!ROUND_ID_RE.test(roundId) || !NONCE_RE.test(clientNonce)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid parameters' }) };
      }
      const serverSeed = deriveServerSeed(roundId);
      const commitHash = computeCommitHash(serverSeed, roundId);
      if (expectedCommitHash && HEX_64_RE.test(expectedCommitHash) && expectedCommitHash !== commitHash) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: 'Commit hash mismatch' }) };
      }
      const digest = computeDrawDigest(serverSeed, roundId, clientNonce);
      const winningNumber = digestToWinningNumber(digest);
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          roundId,
          winningNumber,
          commitHash,
          serverSeed,
          clientNonce,
          digest,
          algorithm: ALGORITHM,
          drawnAtIso: new Date().toISOString(),
        }),
      };
    }

    if (route === 'verify') {
      const roundId = typeof body.roundId === 'string' ? body.roundId.trim() : '';
      const serverSeed = typeof body.serverSeed === 'string' ? body.serverSeed.trim().toLowerCase() : '';
      const clientNonce = typeof body.clientNonce === 'string' ? body.clientNonce.trim() : '';
      const commitHash = typeof body.commitHash === 'string' ? body.commitHash.trim().toLowerCase() : '';
      const winningNumber = Number(body.winningNumber);
      const computedCommitHash = computeCommitHash(serverSeed, roundId);
      const computedDigest = computeDrawDigest(serverSeed, roundId, clientNonce);
      const computedWinningNumber = digestToWinningNumber(computedDigest);
      const valid = computedCommitHash === commitHash && computedWinningNumber === winningNumber;
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ valid, computedCommitHash, computedDigest, computedWinningNumber }),
      };
    }

    return { statusCode: 404, headers, body: JSON.stringify({ error: 'Unknown RNG endpoint' }) };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err instanceof Error ? err.message : 'RNG error' }),
    };
  }
}

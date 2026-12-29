import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const RNG_MASTER_SECRET =
  process.env.RNG_HMAC_SECRET && process.env.RNG_HMAC_SECRET.trim().length >= 16
    ? process.env.RNG_HMAC_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const ROUND_ID_RE = /^[a-zA-Z0-9_-]{4,40}$/;
const HEX_64_RE = /^[a-f0-9]{64}$/;
const NONCE_RE = /^[a-zA-Z0-9_.:-]{1,64}$/;
const ALGORITHM = 'HMAC-SHA256-MOD20' as const;

const committedRounds = new Map<string, { serverSeed: string; commitHash: string; createdAt: number }>();

function deriveServerSeed(roundId: string): string {
  const existing = committedRounds.get(roundId);
  if (existing) return existing.serverSeed;
  const seed = crypto
    .createHmac('sha256', RNG_MASTER_SECRET)
    .update(`n20-seed:${roundId}`)
    .digest('hex');
  return seed;
}

function computeCommitHash(serverSeed: string, roundId: string): string {
  return crypto
    .createHash('sha256')
    .update(`${serverSeed}:${roundId}`)
    .digest('hex');
}

function computeDrawDigest(serverSeed: string, roundId: string, clientNonce: string): string {
  return crypto
    .createHmac('sha256', serverSeed)
    .update(`${roundId}:${clientNonce}`)
    .digest('hex');
}

function digestToWinningNumber(digestHex: string): number {
  const uint32 = Number.parseInt(digestHex.slice(0, 8), 16) >>> 0;
  return (uint32 % 20) + 1;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'number-20-rng', algorithm: ALGORITHM });
  });

  app.post('/api/rng/commit', (req, res) => {
    const rawRoundId = typeof req.body?.roundId === 'string' ? req.body.roundId.trim() : '';
    if (!ROUND_ID_RE.test(rawRoundId)) {
      res.status(400).json({ error: 'Invalid roundId format. Use 4-40 alphanumeric, dash, or underscore characters.' });
      return;
    }

    const serverSeed = deriveServerSeed(rawRoundId);
    const commitHash = computeCommitHash(serverSeed, rawRoundId);
    committedRounds.set(rawRoundId, {
      serverSeed,
      commitHash,
      createdAt: Date.now(),
    });

    res.json({
      roundId: rawRoundId,
      commitHash,
      algorithm: ALGORITHM,
    });
  });

  app.post('/api/rng/draw', (req, res) => {
    const rawRoundId = typeof req.body?.roundId === 'string' ? req.body.roundId.trim() : '';
    const rawNonce =
      typeof req.body?.clientNonce === 'string' && req.body.clientNonce.trim().length > 0
        ? req.body.clientNonce.trim()
        : `draw-${rawRoundId}`;
    const expectedCommitHash =
      typeof req.body?.expectedCommitHash === 'string' && req.body.expectedCommitHash.trim().length > 0
        ? req.body.expectedCommitHash.trim().toLowerCase()
        : undefined;

    if (!ROUND_ID_RE.test(rawRoundId)) {
      res.status(400).json({ error: 'Invalid roundId.' });
      return;
    }
    if (!NONCE_RE.test(rawNonce)) {
      res.status(400).json({ error: 'Invalid clientNonce format.' });
      return;
    }
    if (expectedCommitHash && !HEX_64_RE.test(expectedCommitHash)) {
      res.status(400).json({ error: 'Invalid expectedCommitHash format.' });
      return;
    }

    const serverSeed = deriveServerSeed(rawRoundId);
    const commitHash = computeCommitHash(serverSeed, rawRoundId);

    if (expectedCommitHash && expectedCommitHash !== commitHash) {
      res.status(409).json({
        error: 'Commit hash mismatch. This round was committed under a different server secret; refusing to regenerate a manipulated seed.',
      });
      return;
    }

    const digest = computeDrawDigest(serverSeed, rawRoundId, rawNonce);
    const winningNumber = digestToWinningNumber(digest);

    res.json({
      roundId: rawRoundId,
      winningNumber,
      commitHash,
      serverSeed,
      clientNonce: rawNonce,
      digest,
      algorithm: ALGORITHM,
      drawnAtIso: new Date().toISOString(),
    });
  });

  app.post('/api/rng/verify', (req, res) => {
    const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId.trim() : '';
    const serverSeed = typeof req.body?.serverSeed === 'string' ? req.body.serverSeed.trim().toLowerCase() : '';
    const clientNonce = typeof req.body?.clientNonce === 'string' ? req.body.clientNonce.trim() : '';
    const commitHash = typeof req.body?.commitHash === 'string' ? req.body.commitHash.trim().toLowerCase() : '';
    const winningNumber = Number(req.body?.winningNumber);

    if (
      !ROUND_ID_RE.test(roundId) ||
      !/^[a-f0-9]{32,128}$/.test(serverSeed) ||
      !NONCE_RE.test(clientNonce) ||
      !HEX_64_RE.test(commitHash) ||
      !Number.isInteger(winningNumber) ||
      winningNumber < 1 ||
      winningNumber > 20
    ) {
      res.status(400).json({ valid: false, error: 'Invalid proof parameters.' });
      return;
    }

    const computedCommitHash = computeCommitHash(serverSeed, roundId);
    const computedDigest = computeDrawDigest(serverSeed, roundId, clientNonce);
    const computedWinningNumber = digestToWinningNumber(computedDigest);

    const valid =
      computedCommitHash === commitHash &&
      computedWinningNumber === winningNumber;

    res.json({
      valid,
      computedCommitHash,
      computedDigest,
      computedWinningNumber,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NUMBER 20 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NUMBER 20 server:', err);
  process.exit(1);
});

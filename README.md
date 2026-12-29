# NUMBER 20 — Predict. Play. Score.

A standalone, mobile-first number prediction game built with React, TypeScript, Tailwind CSS, Express, and Firebase Firestore.

> **Important Notice**: NUMBER 20 is an independent project. It has no connection with R.K. Cards Store. This version operates exclusively with **virtual points**—no real-money deposits, cash betting, cash prizes, or withdrawals.

## Key Features
- **Black, Purple & Gold Luxury Interface**: Mobile-first responsive layout across Android phones, tablets, and desktop screens with synthesized Web Audio cues and compositor-only animations.
- **Number Prediction Game (1–20)**: Live countdown rounds, one prediction per player per round (enforced via deterministic `{roundId}_{userId}` document IDs), instant lock state, and published rules:
  - **Exact Match**: `18×` virtual points stake
  - **Adjacent (±1)**: `2×` virtual points stake
  - **Starter Balance**: `1,000` virtual points
- **Provably Fair Server-Side Draws**:
  - Round creation commits `commitHash = SHA-256(serverSeed + ":" + roundId)` before any prediction is accepted.
  - Drawing computes `digest = HMAC-SHA256(serverSeed, roundId + ":" + clientNonce)` and maps the first 8 hex chars to `(uint32 % 20) + 1`.
  - After publishing, the seed and digest are stored immutably in Firestore (`results/{roundId}`) so any player can verify the result independently in their browser.
- **Protected Admin Dashboard**: Create, open, and lock rounds; inspect prediction distribution; generate verifiable results; publish immutable outcomes; manage player account statuses; view append-only audit logs (`admin_logs`).

## Firestore Collections
| Collection | Purpose |
| :--- | :--- |
| `users` | Private player profiles (`email` isolated to owner & admin) |
| `public_profiles` | Non-PII leaderboard projections |
| `wallets` | Virtual point balances and totals |
| `rounds` | Prediction rounds with pre-committed SHA-256 hashes |
| `predictions` | One prediction per player per round (`{roundId}_{userId}`) |
| `results` | Immutable published winning numbers and cryptographic proofs |
| `transactions` | Append-only virtual point ledger |
| `admin_logs` | Immutable audit trail of administrative actions |

## Local Development
```bash
npm install
npm run dev
```
The Express server runs on `http://localhost:3000` and serves both the `/api/rng/*` endpoints and the Vite SPA.

### Unit Tests
```bash
npx tsx --test src/lib/gameRules.test.ts
```

### Lint Security Rules
```bash
npm run lint:rules
```

## Firebase Configuration Guide
1. In the Firebase Console, open your project (`atomic-solstice-7ds98` or your own standalone project).
2. Enable **Authentication → Sign-in method → Google** (and add your Netlify domain under Authorized domains).
   - *Optional*: To enable Email/Password registration in addition to Google Sign-In, enable **Email/Password** in Firebase Auth → Sign-in method.
3. Ensure Cloud Firestore is active and deploy security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Set your admin email inside `firestore.rules` (`isAdmin()`) or add your UID to the server-managed `admins/{uid}` collection.
5. For standalone Netlify deployments without `firebase-applet-config.json`, define the `VITE_FIREBASE_*` keys listed in `.env.example`.

## Netlify Deployment Instructions
1. Push this repository to GitHub / GitLab.
2. In Netlify, choose **Add new site → Import an existing project**.
3. Netlify automatically detects `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Add Environment Variables under **Site configuration → Environment variables**:
   - `RNG_HMAC_SECRET`: a strong random string (`>= 32` characters, e.g. `openssl rand -hex 32`)
   - Optional `VITE_FIREBASE_*` variables if deploying to a separate Firebase project.
5. Deploy! `/api/rng/*` routes are automatically proxied to `netlify/functions/rng.ts`.
6. Remember to add your new `https://<your-site>.netlify.app` hostname to **Firebase Authentication → Settings → Authorized domains**.
7. **Before sharing publicly**: review and tighten `firestore.rules` for your production requirements and keep `RNG_HMAC_SECRET` strictly server-side.

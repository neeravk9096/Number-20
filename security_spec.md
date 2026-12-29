# NUMBER 20 — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: Player `email` exists only inside `users/{userId}`. Only the owner or a verified admin may `get` it; only admins may `list` `users`. Public leaderboard reads come exclusively from `public_profiles/{userId}` (no email).
2. **One Prediction Per Player Per Round**: Prediction document ID must strictly equal `{roundId}_{userId}`, preventing duplicates atomically.
3. **Closed Round Lock**: Predictions can only be created when the parent `rounds/{roundId}` document exists and `status == 'open'`.
4. **Immutable Published Results**: Once `results/{roundId}` is created, neither players nor admins can update or delete it. Once `rounds/{roundId}.status == 'published'`, the round document is permanently frozen.
5. **Immutable Audit & Ledger**: `admin_logs` and `transactions` are append-only (`update` and `delete` always denied).
6. **Zero Self-Assigned Privilege**: Players cannot create or modify `role` to `'admin'`, cannot edit `admins/*`, and cannot arbitrarily mint virtual points in `wallets/{userId}`.
7. **Server-Validated Timestamps**: All `createdAt`, `updatedAt`, and `publishedAt` fields must equal `request.time`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Assigned Admin**: `users/u1` create with `{ role: "admin" }`. -> DENIED
2. **Unverified Admin Spoof**: Token `{ email: "nirmalk9097@gmail.com", email_verified: false }` attempting round creation. -> DENIED
3. **Initial Balance Inflation**: `wallets/u1` create with `{ balance: 999999 }`. -> DENIED (must equal `1000`)
4. **Shadow Field Injection**: `predictions/R1_u1` create with extra field `{ isWinner: true }`. -> DENIED (`hasOnly` check)
5. **Out-of-Bounds Number**: `predictions/R1_u1` create with `{ chosenNumber: 25 }` or `{ chosenNumber: 0 }`. -> DENIED
6. **Duplicate / Spoofed Prediction ID**: `predictions/arbitrary_id` create with `{ roundId: "R1", userId: "u1" }`. -> DENIED (ID must equal `roundId + '_' + request.auth.uid`)
7. **Late Prediction on Locked Round**: `predictions/R2_u1` create when `rounds/R2.status == 'locked'`. -> DENIED
8. **Mutating Published Result**: Admin attempting `update` on `results/R1` changing `winningNumber`. -> DENIED
9. **Deleting Audit Log**: Admin attempting `delete` on `admin_logs/L1`. -> DENIED
10. **Other User PII Read**: User `u2` attempting `get` on `users/u1`. -> DENIED
11. **Unscoped Predictions List**: User `u2` attempting `list` on `/predictions` without `where('userId', '==', 'u2')`. -> DENIED
12. **Client-Side Point Minting**: User `u1` attempting `update` on `wallets/u1` raising `balance` from `1000` to `5000`. -> DENIED

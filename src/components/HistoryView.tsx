import { useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { verifyRoundProofInBrowser } from '../lib/fairness';
import type { PredictionRecord, ProofVerificationResult, RoundResult } from '../lib/types';

interface HistoryViewProps {
  predictions: PredictionRecord[];
  results: RoundResult[];
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryView({ predictions, results }: HistoryViewProps) {
  const [tab, setTab] = useState<'predictions' | 'results'>('predictions');
  const [verifications, setVerifications] = useState<Record<string, ProofVerificationResult>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const handleVerify = async (result: RoundResult) => {
    setVerifyingId(result.roundId);
    try {
      const check = await verifyRoundProofInBrowser(result);
      setVerifications((prev) => ({ ...prev, [result.roundId]: check }));
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5DF96]">
            History & Proofs
          </h1>
          <p className="text-sm text-[#9D93B2] mt-1">
            Track your submitted picks and independently verify every published draw.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#14101D] border border-white/8" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'predictions'}
            onClick={() => setTab('predictions')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'predictions'
                ? 'bg-[#6D28D9] text-white'
                : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
            }`}
          >
            My Predictions ({predictions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'results'}
            onClick={() => setTab('results')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'results'
                ? 'bg-[#6D28D9] text-white'
                : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
            }`}
          >
            Published Draws ({results.length})
          </button>
        </div>
      </div>

      {tab === 'predictions' ? (
        <section className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
          {predictions.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm text-[#EFEAF8]">No predictions submitted yet.</p>
              <p className="text-xs text-[#8D83A1]">Pick a number from 1 to 20 in the Play arena to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-xs text-[#9D93B2]">
                    <th className="py-3.5 px-4 font-medium">Round</th>
                    <th className="py-3.5 px-4 font-medium">Pick</th>
                    <th className="py-3.5 px-4 font-medium">Stake</th>
                    <th className="py-3.5 px-4 font-medium">Outcome</th>
                    <th className="py-3.5 px-4 font-medium">Awarded</th>
                    <th className="py-3.5 px-4 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {predictions.map((pred) => {
                    const outcomeText =
                      pred.status === 'won'
                        ? 'Exact Win'
                        : pred.status === 'adjacent'
                          ? 'Adjacent Win'
                          : pred.status === 'lost'
                            ? 'No Match'
                            : 'Pending Draw';
                    const outcomeClass =
                      pred.status === 'won'
                        ? 'text-[#F5DF96]'
                        : pred.status === 'adjacent'
                          ? 'text-[#C4B5FD]'
                          : pred.status === 'lost'
                            ? 'text-[#8D83A1]'
                            : 'text-[#B8B0C8]';

                    return (
                      <tr key={pred.predictionId} className="hover:bg-[#181422]/60 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs text-[#E8C964]">{pred.roundId}</td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#F5F2FA] tabular-nums">
                          #{pred.chosenNumber}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#C4B9D6] tabular-nums">
                          {pred.stake} pts
                        </td>
                        <td className={`py-3.5 px-4 text-xs font-medium ${outcomeClass}`}>{outcomeText}</td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[#E8C964]">
                          {pred.pointsAwarded > 0 ? `+${pred.pointsAwarded} pts` : '0 pts'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#8D83A1] text-right whitespace-nowrap">
                          {formatDateTime(pred.createdAtMs)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {results.length === 0 ? (
            <div className="rounded-2xl bg-[#110E18] border border-white/8 p-10 text-center text-sm text-[#9D93B2]">
              No published results yet.
            </div>
          ) : (
            results.map((res) => {
              const check = verifications[res.roundId];
              return (
                <article
                  key={res.roundId}
                  className="rounded-2xl bg-[#110E18] border border-white/8 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-xl bg-[#1B132B] border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                        <span className="font-display text-2xl font-bold text-[#F5DF96] tabular-nums">
                          {res.winningNumber}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="font-mono text-sm text-[#E8C964] font-medium">{res.roundId}</div>
                        <div className="text-xs text-[#9D93B2]">
                          {res.algorithm} · Published {formatDateTime(res.publishedAtMs)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={verifyingId === res.roundId}
                      onClick={() => handleVerify(res)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#8B5CF6]/45 bg-[#1A1329] text-xs font-medium text-[#EDE9FE] hover:border-[#D4AF37]/60 hover:text-[#F5DF96] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#A78BFA]" />
                      {verifyingId === res.roundId ? 'Verifying…' : 'Verify Proof'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono bg-[#0B0911] border border-white/6 rounded-xl p-3.5 text-[#9D93B2]">
                    <div className="min-w-0">
                      <div className="text-[#6F6685] font-sans mb-0.5">Commit Hash (SHA-256)</div>
                      <div className="truncate text-[#C4B9D6]">{res.commitHash}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[#6F6685] font-sans mb-0.5">Revealed Server Seed</div>
                      <div className="truncate text-[#C4B9D6]">{res.serverSeed}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[#6F6685] font-sans mb-0.5">Client Nonce</div>
                      <div className="truncate text-[#C4B9D6]">{res.clientNonce}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[#6F6685] font-sans mb-0.5">Result Digest (HMAC-SHA256)</div>
                      <div className="truncate text-[#C4B9D6]">{res.digest}</div>
                    </div>
                  </div>

                  {check && (
                    <div
                      className={`flex items-center gap-2 text-xs px-3.5 py-2.5 rounded-lg border ${
                        check.valid
                          ? 'bg-[#13261E]/70 border-[#34D399]/30 text-[#A7F3D0]'
                          : 'bg-[#3B1520]/70 border-[#F87171]/30 text-[#FECACA]'
                      }`}
                    >
                      {check.valid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Cryptographic proof verified in browser: commit hash matches revealed seed and derives winning number #{check.computedWinningNumber}.
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>
                            Proof mismatch detected. Computed number #{check.computedWinningNumber} does not match stored proof.
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}

import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import type { GameRound, PredictionRecord, RoundResult } from '../lib/types';

interface RevealModalProps {
  round: GameRound;
  result: RoundResult;
  prediction?: PredictionRecord;
  onClose: () => void;
  onVerify: () => void;
}

const MEDALLION_SRC = '/src/assets/images/trophy_crest_1798548350673.jpg';

export function RevealModal({ round, result, prediction, onClose, onVerify }: RevealModalProps) {
  const didWinExact = prediction?.status === 'won';
  const didWinAdj = prediction?.status === 'adjacent';
  const didWin = didWinExact || didWinAdj;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-[#110E18] border border-[#D4AF37]/35 p-6 sm:p-7 text-center n20-reveal-pop space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close result dialog"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#9D93B2] hover:text-[#F5F2FA] hover:bg-[#1E182D] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-xs text-[#A79CB9] tracking-wide">
          {round.label} · {round.roundId}
        </div>

        <div className="relative mx-auto w-32 h-32 rounded-full overflow-hidden border border-[#D4AF37]/50 bg-[#09080D]">
          <img
            src={MEDALLION_SRC}
            alt="Brushed gold winning medallion"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="font-display text-5xl font-bold text-[#09080D] drop-shadow-[0_1px_2px_rgba(255,245,200,0.8)] tabular-nums">
              {result.winningNumber}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <h2 id="reveal-title" className="font-display text-2xl font-bold text-[#F5DF96]">
            {didWinExact
              ? 'Exact Match'
              : didWinAdj
                ? 'Adjacent Hit'
                : prediction
                  ? 'Round Settled'
                  : 'Winning Number Drawn'}
          </h2>
          {prediction ? (
            <p className="text-sm text-[#C4B9D6]">
              Your pick <strong className="font-mono text-[#F5F2FA]">#{prediction.chosenNumber}</strong>
              <span className="mx-2 text-[#6B6180]">·</span>
              {didWin ? (
                <span className="text-[#E8C964] font-semibold font-mono tabular-nums">
                  +{prediction.pointsAwarded} pts
                </span>
              ) : (
                <span className="text-[#9D93B2]">0 pts returned</span>
              )}
            </p>
          ) : (
            <p className="text-sm text-[#9D93B2]">Published immutably with verifiable proof.</p>
          )}
        </div>

        <div className="rounded-xl bg-[#0B0911] border border-white/8 p-3 text-left space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#C4B5FD]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>HMAC-SHA256-MOD20 proof</span>
          </div>
          <p className="font-mono text-[11px] text-[#8D83A1] truncate">
            Commit: {result.commitHash}
          </p>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onVerify();
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#8B5CF6]/45 text-sm font-medium text-[#EDE9FE] hover:bg-[#231838] transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-[#A78BFA]" />
            Verify Proof
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

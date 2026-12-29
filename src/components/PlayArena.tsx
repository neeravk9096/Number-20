import { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Volume2, VolumeX, Clock, Trophy, CheckCircle2, Sparkles } from 'lucide-react';
import {
  ADJACENT_MULTIPLIER,
  ALL_NUMBERS,
  canSubmitPrediction,
  EXACT_MULTIPLIER,
  formatCountdown,
  STAKE_PRESETS,
  validateStake,
} from '../lib/gameRules';
import { isSoundMuted, playLockTone, playSelectTone, setSoundMuted } from '../lib/sound';
import type { GameRound, PredictionRecord, RoundResult, UserProfile, WalletRecord } from '../lib/types';

interface PlayArenaProps {
  player: UserProfile;
  wallet: WalletRecord;
  activeRound: GameRound | null;
  currentPrediction?: PredictionRecord;
  recentResults: RoundResult[];
  nowMs: number;
  isCloudMode: boolean;
  busyAction: string | null;
  onSubmitPrediction: (num: number, stake: number) => Promise<boolean>;
  onOpenHistory: () => void;
  onSignIn: () => void;
}

const ARENA_TEX_SRC = '/src/assets/images/arena_backdrop_1798548340745.jpg';

export function PlayArena({
  player,
  wallet,
  activeRound,
  currentPrediction,
  recentResults,
  nowMs,
  isCloudMode,
  busyAction,
  onSubmitPrediction,
  onOpenHistory,
  onSignIn,
}: PlayArenaProps) {
  const [selectedNumber, setSelectedNumber] = useState<number | null>(
    currentPrediction?.chosenNumber ?? null,
  );
  const [stake, setStake] = useState<number>(25);
  const [customStake, setCustomStake] = useState<string>('25');
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (currentPrediction) {
      setSelectedNumber(currentPrediction.chosenNumber);
    }
  }, [currentPrediction]);

  useEffect(() => {
    if (!activeRound) return;
    if (stake < activeRound.minStake) {
      setStake(activeRound.minStake);
      setCustomStake(String(activeRound.minStake));
    }
  }, [activeRound, stake]);

  const remainingMs = activeRound ? Math.max(0, activeRound.closesAtMs - nowMs) : 0;
  const isUrgent = Boolean(activeRound && activeRound.status === 'open' && remainingMs > 0 && remainingMs <= 15_000);

  const gate = activeRound
    ? canSubmitPrediction({
        roundStatus: activeRound.status,
        closesAtMs: activeRound.closesAtMs,
        nowMs,
        hasExistingPrediction: Boolean(currentPrediction),
        accountStatus: player.status,
      })
    : { allowed: false, reason: 'No round is scheduled yet.' };

  const stakeValidationError = activeRound
    ? validateStake(stake, wallet.balance, activeRound.minStake, activeRound.maxStake)
    : null;

  const handleSelectNumber = (num: number) => {
    if (!gate.allowed) return;
    setSelectedNumber(num);
    setFormError(null);
    playSelectTone(num);
  };

  const handlePresetStake = (val: number) => {
    setStake(val);
    setCustomStake(String(val));
    setFormError(null);
  };

  const handleCustomStakeChange = (val: string) => {
    setCustomStake(val);
    const parsed = Number(val);
    if (Number.isInteger(parsed) && parsed > 0) {
      setStake(parsed);
      setFormError(null);
    }
  };

  const handleLockPrediction = async () => {
    setFormError(null);
    if (!activeRound) return;
    if (selectedNumber === null) {
      setFormError('Pick a number between 1 and 20 first.');
      return;
    }
    const parsedStake = Number(customStake);
    if (!Number.isInteger(parsedStake) || parsedStake <= 0) {
      setFormError('Enter a valid whole-number stake.');
      return;
    }
    const err = validateStake(parsedStake, wallet.balance, activeRound.minStake, activeRound.maxStake);
    if (err) {
      setFormError(err);
      return;
    }
    const ok = await onSubmitPrediction(selectedNumber, parsedStake);
    if (ok) {
      playLockTone();
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const roundStateLabel = !activeRound
    ? 'No Active Round'
    : activeRound.status === 'open' && remainingMs > 0
      ? 'Open for Predictions'
      : activeRound.status === 'open' && remainingMs <= 0
        ? 'Closing'
        : activeRound.status === 'locked'
          ? 'Locked · Awaiting Draw'
          : activeRound.status === 'drawn'
            ? 'Draw Ready'
            : activeRound.status === 'published'
              ? 'Published'
              : 'Scheduled';

  return (
    <div className="space-y-6 pb-8">
      {/* Compact Arena Status Strip */}
      <section className="rounded-2xl bg-[#110E18] border border-white/8 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A79CB9]">
              <span className="font-mono text-[#E8C964] font-medium">
                {activeRound ? activeRound.roundId : '—'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeRound ? activeRound.label : 'Standby'}</span>
              <span aria-hidden="true">·</span>
              <span className={activeRound?.status === 'open' && remainingMs > 0 ? 'text-[#C4B5FD]' : 'text-[#E8C964]'}>
                {roundStateLabel}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5DF96] tracking-wide">
              Pick Your Number
            </h1>
          </div>

          <div className="flex items-center gap-5 sm:gap-7">
            <div className="text-right">
              <div className="text-[11px] text-[#9D93B2]">Countdown</div>
              <div
                className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums flex items-center justify-end gap-1.5 ${
                  isUrgent ? 'text-[#F5DF96] n20-soft-pulse' : 'text-[#F5F2FA]'
                }`}
              >
                <Clock className="w-4 h-4 text-[#A78BFA]" />
                {activeRound ? formatCountdown(remainingMs) : '00:00'}
              </div>
            </div>

            <div className="h-9 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

            <div className="text-right">
              <div className="text-[11px] text-[#9D93B2]">Balance</div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#E8C964] tabular-nums">
                {wallet.balance.toLocaleString()}
                <span className="text-xs font-sans font-normal text-[#9D93B2] ml-1">pts</span>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="p-2.5 rounded-lg border border-white/10 bg-[#181422] text-[#C4B9D6] hover:text-[#F5DF96] hover:border-[#D4AF37]/40 transition-colors cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!isCloudMode && (
          <div className="mt-4 pt-3 border-t border-white/6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9D93B2]">
            <span>
              Preview mode active (saved locally on this device with live server-side random draws).
            </span>
            <button
              type="button"
              onClick={onSignIn}
              className="text-[#C4B5FD] hover:text-[#F5DF96] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Sign in with Google for cloud sync
            </button>
          </div>
        )}
      </section>

      {/* Main Arena Grid + Controls Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Number 1-20 Board */}
        <section className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#0F0C16] p-4 sm:p-6">
          <img
            src={ARENA_TEX_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-18"
          />
          <div className="relative z-10 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8B0C8]">
              <span>Select 1 card per round · Numbers 1 through 20</span>
              <span className="font-mono tabular-nums">
                {activeRound ? `${activeRound.totalPredictions} picks · ${activeRound.totalPool.toLocaleString()} pts pool` : '—'}
              </span>
            </div>

            <div
              className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 sm:gap-3.5"
              data-testid="number-grid"
            >
              {ALL_NUMBERS.map((num) => {
                const isSelected = selectedNumber === num;
                const isLockedPick = currentPrediction?.chosenNumber === num;
                const isWinning = activeRound?.status === 'published' && activeRound.winningNumber === num;
                const disabled = !gate.allowed && !isLockedPick && !isWinning;

                return (
                  <button
                    key={num}
                    type="button"
                    aria-label={`Select number ${num}`}
                    aria-pressed={isSelected || isLockedPick}
                    disabled={disabled && !isLockedPick}
                    onClick={() => handleSelectNumber(num)}
                    className={`group relative min-h-[60px] sm:min-h-[76px] rounded-xl border transition-all duration-150 flex flex-col items-center justify-center tabular-nums select-none ${
                      isWinning
                        ? 'bg-[#D4AF37] border-[#F5DF96] text-[#09080D] scale-[1.03] shadow-[0_0_24px_rgba(212,175,55,0.45)]'
                        : isLockedPick
                          ? 'bg-[#5B21B6] border-[#D4AF37] text-[#F5DF96] shadow-[0_0_18px_rgba(124,58,237,0.38)] cursor-default'
                          : isSelected
                            ? 'bg-[#4C1D95] border-[#D4AF37] text-[#F5DF96] -translate-y-0.5 shadow-[0_8px_20px_rgba(91,33,182,0.4)] cursor-pointer'
                            : disabled
                              ? 'bg-[#14101D]/80 border-white/6 text-[#6B6180] cursor-not-allowed'
                              : 'bg-[#171324]/92 border-[#8B5CF6]/25 text-[#EFEAF8] hover:border-[#D4AF37]/75 hover:bg-[#221A36] hover:-translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    <span className="font-display text-2xl sm:text-3xl font-bold leading-none">
                      {num}
                    </span>
                    <span
                      className={`mt-1 text-[10px] tracking-wide ${
                        isWinning
                          ? 'text-[#09080D]/80 font-semibold'
                          : isLockedPick
                            ? 'text-[#F5DF96]'
                            : isSelected
                              ? 'text-[#E8C964]'
                              : 'text-[#847A9B] group-hover:text-[#C4B5FD]'
                      }`}
                    >
                      {isWinning
                        ? 'Winner'
                        : isLockedPick
                          ? 'Locked'
                          : num % 2 === 0
                            ? 'Even'
                            : 'Odd'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Pre-commit fairness strip */}
            {activeRound && (
              <div className="pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9D93B2]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                  <span className="truncate font-mono">
                    {/^0+$/.test(activeRound.commitHash)
                      ? 'SHA-256 commit: Generating…'
                      : `SHA-256 commit: ${activeRound.commitHash.slice(0, 24)}…`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="text-[#E8C964] hover:text-[#F5DF96] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Inspect past proofs
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: Prediction Slip & Rules */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl bg-[#110E18] border border-white/10 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F5DF96]">
                Prediction Slip
              </h2>
              <span className="text-xs font-mono text-[#A79CB9]">{player.playerId}</span>
            </div>

            {currentPrediction ? (
              <div className="rounded-xl bg-[#191328] border border-[#D4AF37]/35 p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#F5DF96] text-sm font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                  <span>Prediction Locked</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#B8B0C8]">Chosen number</span>
                  <span className="font-display text-3xl font-bold text-[#F5DF96] tabular-nums">
                    #{currentPrediction.chosenNumber}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-[#B8B0C8]">Virtual stake</span>
                  <span className="font-mono text-[#EFEAF8] tabular-nums">{currentPrediction.stake} pts</span>
                </div>
                <div className="flex items-baseline justify-between text-sm pt-2 border-t border-white/8">
                  <span className="text-[#B8B0C8]">Potential exact win</span>
                  <span className="font-mono text-[#E8C964] font-semibold tabular-nums">
                    {(currentPrediction.stake * EXACT_MULTIPLIER).toLocaleString()} pts
                  </span>
                </div>
                <p className="text-xs text-[#9D93B2]">
                  One prediction per player per round. Wait for the draw result to see your payout.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between py-2 border-b border-white/8">
                  <span className="text-sm text-[#B8B0C8]">Selected number</span>
                  <span className="font-display text-3xl font-bold text-[#F5DF96] tabular-nums">
                    {selectedNumber !== null ? `#${selectedNumber}` : '—'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <label htmlFor="stake-input" className="block text-xs text-[#B8B0C8]">
                    Virtual points stake
                    {activeRound && (
                      <span className="text-[#8D83A1] ml-1">
                        ({activeRound.minStake}–{activeRound.maxStake} pts)
                      </span>
                    )}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {STAKE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={!gate.allowed}
                        onClick={() => handlePresetStake(preset)}
                        className={`py-2 rounded-lg text-xs font-mono font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          stake === preset
                            ? 'bg-[#6D28D9] text-white border border-[#A78BFA]/60'
                            : 'bg-[#181422] text-[#C4B9D6] border border-white/8 hover:border-[#8B5CF6]/50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    id="stake-input"
                    type="number"
                    min={activeRound?.minStake ?? 1}
                    max={activeRound?.maxStake ?? 500}
                    step={1}
                    disabled={!gate.allowed}
                    value={customStake}
                    onChange={(e) => handleCustomStakeChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 text-sm font-mono text-[#F5F2FA] tabular-nums focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                    placeholder="Enter virtual points"
                  />
                </div>

                <div className="space-y-1.5 text-xs pt-1">
                  <div className="flex justify-between text-[#B8B0C8]">
                    <span>Exact match ({EXACT_MULTIPLIER}×)</span>
                    <span className="font-mono text-[#E8C964] tabular-nums">
                      {(Math.max(0, stake) * EXACT_MULTIPLIER).toLocaleString()} pts
                    </span>
                  </div>
                  <div className="flex justify-between text-[#B8B0C8]">
                    <span>Adjacent ±1 ({ADJACENT_MULTIPLIER}×)</span>
                    <span className="font-mono text-[#C4B5FD] tabular-nums">
                      {(Math.max(0, stake) * ADJACENT_MULTIPLIER).toLocaleString()} pts
                    </span>
                  </div>
                </div>

                {(formError || (!gate.allowed && gate.reason) || (gate.allowed && stakeValidationError)) && (
                  <p className="text-xs text-[#F3B4B4] bg-[#3B1520]/60 border border-[#F87171]/25 rounded-lg px-3 py-2">
                    {formError || (!gate.allowed ? gate.reason : stakeValidationError)}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!gate.allowed || busyAction === 'predict' || selectedNumber === null}
                  onClick={handleLockPrediction}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#D4AF37] text-[#09080D] text-sm font-semibold hover:bg-[#E8C964] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {gate.allowed ? <Sparkles className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  {busyAction === 'predict'
                    ? 'Locking…'
                    : selectedNumber !== null
                      ? `Lock Prediction #${selectedNumber}`
                      : 'Select a Number'}
                </button>
              </>
            )}
          </div>

          {/* Published Game Rules */}
          <div className="rounded-2xl bg-[#110E18] border border-white/8 p-5 space-y-2.5 text-xs text-[#B8B0C8]">
            <div className="flex items-center gap-2 text-[#EFEAF8] font-semibold text-sm">
              <Trophy className="w-4 h-4 text-[#D4AF37]" />
              <span>Published Scoring Rules</span>
            </div>
            <p className="leading-relaxed">
              One selection per player per round. Exact match awards <strong className="text-[#F5DF96] font-mono">18×</strong> virtual points; adjacent numbers (±1) award <strong className="text-[#C4B5FD] font-mono">2×</strong>.
            </p>
            <p className="leading-relaxed text-[#9D93B2]">
              Virtual points only. No real-money deposits, cash wagers, or withdrawals. Results use server-side HMAC-SHA256 draws bound to the round commitment hash.
            </p>
          </div>
        </aside>
      </div>

      {/* Recent Winning Numbers Strip */}
      <section className="rounded-2xl bg-[#110E18] border border-white/8 p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#EFEAF8]">Recent Winning Numbers</h2>
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-xs text-[#C4B5FD] hover:text-[#F5DF96] transition-colors cursor-pointer"
          >
            View full archive
          </button>
        </div>
        {recentResults.length === 0 ? (
          <p className="text-xs text-[#8D83A1]">No published results yet.</p>
        ) : (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {recentResults.slice(0, 10).map((res) => (
              <div
                key={res.roundId}
                className="shrink-0 w-24 rounded-xl bg-[#181422] border border-white/8 p-3 text-center"
              >
                <div className="text-[10px] font-mono text-[#9D93B2] truncate">{res.roundId}</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#F5DF96] tabular-nums">
                  {res.winningNumber}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

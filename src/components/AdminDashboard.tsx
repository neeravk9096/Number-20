import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Dices,
  Lock,
  Play,
  Plus,
  RefreshCw,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { ALL_NUMBERS, summarizeDistribution } from '../lib/gameRules';
import type { DrawResponse } from '../lib/rngClient';
import type {
  AccountStatus,
  AdminLogEntry,
  DonationRecord,
  GameRound,
  PredictionRecord,
  PublicPlayerProfile,
  UserProfile,
} from '../lib/types';

interface AdminDashboardProps {
  isCloudMode: boolean;
  isAdmin: boolean;
  rounds: GameRound[];
  users: UserProfile[];
  publicProfiles: PublicPlayerProfile[];
  predictions: PredictionRecord[];
  adminLogs: AdminLogEntry[];
  donations: DonationRecord[];
  pendingDraw: DrawResponse | null;
  busyAction: string | null;
  onRefreshAdmin: (roundId?: string) => void;
  onCreateRound: (params: {
    roundId: string;
    label: string;
    durationSeconds: number;
    minStake: number;
    maxStake: number;
    openImmediately: boolean;
  }) => Promise<boolean>;
  onSetRoundStatus: (round: GameRound, status: 'open' | 'locked') => Promise<boolean>;
  onGenerateDraw: (round: GameRound) => Promise<DrawResponse | null>;
  onPublishResult: (round: GameRound, draw: DrawResponse) => Promise<boolean>;
  onToggleUserStatus: (target: UserProfile, status: AccountStatus) => Promise<void>;
  onAdjustPoints: (target: UserProfile, amount: number, note: string) => Promise<void>;
  onUpdateDonationStatus: (donation: DonationRecord, nextStatus: 'verified' | 'not_received') => Promise<void>;
}

type AdminSection = 'rounds' | 'players' | 'donations' | 'logs';

export function AdminDashboard({
  isCloudMode,
  isAdmin,
  rounds,
  users,
  publicProfiles,
  predictions,
  adminLogs,
  donations,
  pendingDraw,
  busyAction,
  onRefreshAdmin,
  onCreateRound,
  onSetRoundStatus,
  onGenerateDraw,
  onPublishResult,
  onToggleUserStatus,
  onAdjustPoints,
  onUpdateDonationStatus,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('rounds');
  const [selectedRoundId, setSelectedRoundId] = useState<string>(rounds[0]?.roundId || '');

  // Create Round form state
  const nextSeq = rounds.length + 101;
  const [newRoundId, setNewRoundId] = useState(`N20-R${nextSeq}`);
  const [newLabel, setNewLabel] = useState(`Round ${nextSeq}`);
  const [newDuration, setNewDuration] = useState('180');
  const [newMinStake, setNewMinStake] = useState('10');
  const [newMaxStake, setNewMaxStake] = useState('500');
  const [openImmediately, setOpenImmediately] = useState(true);

  const [grantAmount, setGrantAmount] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedRoundId && rounds[0]) {
      setSelectedRoundId(rounds[0].roundId);
    }
  }, [rounds, selectedRoundId]);

  useEffect(() => {
    if (isCloudMode && isAdmin) {
      onRefreshAdmin(selectedRoundId || undefined);
    }
  }, [isCloudMode, isAdmin, selectedRoundId, onRefreshAdmin]);

  const selectedRound = rounds.find((r) => r.roundId === selectedRoundId) || rounds[0] || null;
  const selectedRoundPreds = useMemo(
    () => (selectedRound ? predictions.filter((p) => p.roundId === selectedRound.roundId) : []),
    [predictions, selectedRound],
  );
  const distribution = useMemo(() => summarizeDistribution(selectedRoundPreds), [selectedRoundPreds]);
  const maxDistCount = Math.max(1, ...Object.values(distribution));

  const balanceMap = useMemo(() => {
    const map = new Map<string, number>();
    publicProfiles.forEach((p) => map.set(p.uid, p.balance));
    return map;
  }, [publicProfiles]);

  // Defense-in-depth check; primary guard is AdminRouteGuard on /admin.
  if (!isCloudMode || !isAdmin) {
    return null;
  }

  const activeRoundCount = rounds.filter((r) => r.status === 'open').length;
  const activePlayerCount = users.filter((u) => u.status === 'active').length;

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onCreateRound({
      roundId: newRoundId,
      label: newLabel,
      durationSeconds: Math.max(15, Math.min(86400, Number(newDuration) || 180)),
      minStake: Math.max(1, Number(newMinStake) || 10),
      maxStake: Math.max(10, Number(newMaxStake) || 500),
      openImmediately,
    });
    if (ok) {
      setSelectedRoundId(newRoundId.trim());
      const bumped = nextSeq + 1;
      setNewRoundId(`N20-R${bumped}`);
      setNewLabel(`Round ${bumped}`);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5DF96]">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[#9D93B2] mt-1">
            Control round lifecycles, trigger verifiable server-side draws, and audit every action.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRefreshAdmin(selectedRound?.roundId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/12 bg-[#181422] text-xs font-medium text-[#C4B9D6] hover:text-[#F5F2FA] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Overview KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Registered Users</div>
          <div className="font-mono text-2xl font-semibold text-[#F5F2FA] tabular-nums">{users.length}</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Active Players</div>
          <div className="font-mono text-2xl font-semibold text-[#C4B5FD] tabular-nums">{activePlayerCount}</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Open Rounds</div>
          <div className="font-mono text-2xl font-semibold text-[#E8C964] tabular-nums">{activeRoundCount}</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Audit Entries</div>
          <div className="font-mono text-2xl font-semibold text-[#F5F2FA] tabular-nums">{adminLogs.length}</div>
        </div>
      </section>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#14101D] border border-white/8 w-fit" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={section === 'rounds'}
          onClick={() => setSection('rounds')}
          className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            section === 'rounds' ? 'bg-[#6D28D9] text-white' : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
          }`}
        >
          Rounds &amp; Draws
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'players'}
          onClick={() => setSection('players')}
          className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            section === 'players' ? 'bg-[#6D28D9] text-white' : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
          }`}
        >
          Players ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'donations'}
          onClick={() => setSection('donations')}
          className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            section === 'donations' ? 'bg-[#6D28D9] text-white' : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
          }`}
        >
          Donations ({donations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'logs'}
          onClick={() => setSection('logs')}
          className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            section === 'logs' ? 'bg-[#6D28D9] text-white' : 'text-[#B8B0C8] hover:text-[#F5F2FA]'
          }`}
        >
          Audit Logs ({adminLogs.length})
        </button>
      </div>

      {section === 'rounds' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Round Form */}
          <form
            onSubmit={handleCreateSubmit}
            className="lg:col-span-4 rounded-2xl bg-[#110E18] border border-white/8 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-[#F5DF96] font-display text-lg font-semibold">
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              <span>Create New Round</span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="new-round-id" className="block text-[#B8B0C8] mb-1">
                  Round ID
                </label>
                <input
                  id="new-round-id"
                  type="text"
                  required
                  value={newRoundId}
                  onChange={(e) => setNewRoundId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-[#F5F2FA] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-round-label" className="block text-[#B8B0C8] mb-1">
                  Display Label
                </label>
                <input
                  id="new-round-label"
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0911] border border-white/12 text-[#F5F2FA] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="new-round-dur" className="block text-[#B8B0C8] mb-1">
                    Seconds
                  </label>
                  <input
                    id="new-round-dur"
                    type="number"
                    min={15}
                    max={86400}
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-[#F5F2FA] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="new-round-min" className="block text-[#B8B0C8] mb-1">
                    Min Pts
                  </label>
                  <input
                    id="new-round-min"
                    type="number"
                    min={1}
                    value={newMinStake}
                    onChange={(e) => setNewMinStake(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-[#F5F2FA] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="new-round-max" className="block text-[#B8B0C8] mb-1">
                    Max Pts
                  </label>
                  <input
                    id="new-round-max"
                    type="number"
                    min={10}
                    value={newMaxStake}
                    onChange={(e) => setNewMaxStake(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0911] border border-white/12 font-mono text-[#F5F2FA] tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[#C4B9D6] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={openImmediately}
                  onChange={(e) => setOpenImmediately(e.target.checked)}
                  className="accent-[#D4AF37]"
                />
                Open immediately with server SHA-256 commit
              </label>
            </div>

            <button
              type="submit"
              disabled={busyAction === 'create-round'}
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#09080D] text-xs font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'create-round' ? 'Creating…' : 'Create Round'}
            </button>

            <p className="text-[11px] text-[#8D83A1] leading-relaxed">
              The server derives a random seed and returns only its SHA-256 commitment hash before any predictions arrive. Admins cannot change or choose the winning number.
            </p>
          </form>

          {/* Round Controls & Verifiable Draw */}
          <div className="lg:col-span-8 space-y-5">
            <section className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#EFEAF8]">Round Manager</h2>
                <span className="text-xs text-[#9D93B2] tabular-nums">{rounds.length} total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-[#9D93B2]">
                      <th className="py-3 px-4 font-medium">Round</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Picks</th>
                      <th className="py-3 px-4 font-medium text-right">Winner</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {rounds.map((r) => {
                      const isSel = selectedRound?.roundId === r.roundId;
                      return (
                        <tr
                          key={r.roundId}
                          onClick={() => setSelectedRoundId(r.roundId)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-[#1F1733]/75' : 'hover:bg-[#181422]/60'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-mono text-[#E8C964] font-medium">{r.roundId}</div>
                            <div className="text-[11px] text-[#8D83A1]">{r.label}</div>
                          </td>
                          <td className="py-3 px-4 capitalize text-[#C4B5FD]">{r.status}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F2FA]">
                            {r.totalPredictions}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5DF96]">
                            {r.winningNumber ? `#${r.winningNumber}` : '—'}
                          </td>
                          <td
                            className="py-3 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              {r.status === 'scheduled' && (
                                <button
                                  type="button"
                                  disabled={busyAction === `status-${r.roundId}`}
                                  onClick={() => onSetRoundStatus(r, 'open')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#6D28D9] text-white hover:bg-[#7C3AED] cursor-pointer"
                                >
                                  <Play className="w-3 h-3" />
                                  Open
                                </button>
                              )}
                              {r.status === 'open' && (
                                <button
                                  type="button"
                                  disabled={busyAction === `status-${r.roundId}`}
                                  onClick={() => onSetRoundStatus(r, 'locked')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D4AF37]/45 text-[#F5DF96] hover:bg-[#241B35] cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  Lock
                                </button>
                              )}
                              {(r.status === 'locked' || r.status === 'drawn') && (
                                <button
                                  type="button"
                                  disabled={busyAction === `draw-${r.roundId}`}
                                  onClick={() => {
                                    setSelectedRoundId(r.roundId);
                                    onGenerateDraw(r);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#D4AF37] text-[#09080D] font-semibold hover:bg-[#E8C964] cursor-pointer"
                                >
                                  <Dices className="w-3 h-3" />
                                  Draw
                                </button>
                              )}
                              {r.status === 'published' && (
                                <span className="text-[11px] text-[#8D83A1]">Immutable</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Pending Verifiable Draw Confirmation */}
            {pendingDraw && selectedRound && pendingDraw.roundId === selectedRound.roundId && (
              <section className="rounded-2xl bg-[#19122B] border border-[#D4AF37]/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#D4AF37] text-[#09080D] flex items-center justify-center font-display text-2xl font-bold tabular-nums">
                      {pendingDraw.winningNumber}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#F5DF96]">
                        Verifiable Draw Ready · {selectedRound.label}
                      </div>
                      <div className="text-xs text-[#C4B9D6]">
                        Generated server-side via {pendingDraw.algorithm}. Publishing locks this result forever.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === `publish-${selectedRound.roundId}`}
                    onClick={() => onPublishResult(selectedRound, pendingDraw)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#09080D] text-xs font-semibold hover:bg-[#E8C964] cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {busyAction === `publish-${selectedRound.roundId}` ? 'Publishing…' : 'Publish Immutable Result'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-[#9D93B2] bg-[#0B0911] p-3 rounded-lg">
                  <div className="truncate">Commit: {pendingDraw.commitHash}</div>
                  <div className="truncate">Seed: {pendingDraw.serverSeed}</div>
                </div>
              </section>
            )}

            {/* Distribution & Submitted Predictions for Selected Round */}
            {selectedRound && (
              <section className="rounded-2xl bg-[#110E18] border border-white/8 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#EFEAF8]">
                    Predictions in {selectedRound.label} ({selectedRoundPreds.length})
                  </h3>
                  <span className="font-mono text-xs text-[#9D93B2] truncate max-w-xs">
                    {/^0+$/.test(selectedRound.commitHash)
                      ? 'Hash: Generating…'
                      : `Hash: ${selectedRound.commitHash.slice(0, 16)}…`}
                  </span>
                </div>

                {/* Compact Distribution Bars across 1-20 */}
                <div className="grid grid-cols-10 sm:grid-cols-20 gap-1 items-end h-20 pt-2 border-b border-white/6 pb-2">
                  {ALL_NUMBERS.map((n) => {
                    const count = distribution[n] || 0;
                    const heightPct = count > 0 ? Math.max(18, Math.round((count / maxDistCount) * 100)) : 6;
                    return (
                      <div key={n} className="flex flex-col items-center gap-1 h-full justify-end" title={`#${n}: ${count} pick(s)`}>
                        <div
                          className={`w-full rounded-sm transition-all ${
                            count > 0 ? 'bg-[#8B5CF6]' : 'bg-white/8'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[9px] font-mono text-[#8D83A1] tabular-nums">{n}</span>
                      </div>
                    );
                  })}
                </div>

                {selectedRoundPreds.length === 0 ? (
                  <p className="text-xs text-[#8D83A1]">No player predictions submitted for this round yet.</p>
                ) : (
                  <div className="overflow-x-auto max-h-56">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="text-[#9D93B2] border-b border-white/8">
                          <th className="py-2 pr-3 font-medium">Player</th>
                          <th className="py-2 px-3 font-medium">Pick</th>
                          <th className="py-2 px-3 font-medium">Stake</th>
                          <th className="py-2 pl-3 font-medium text-right">Outcome</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {selectedRoundPreds.map((p) => (
                          <tr key={p.predictionId}>
                            <td className="py-2 pr-3 text-[#EFEAF8]">
                              {p.displayName}{' '}
                              <span className="font-mono text-[10px] text-[#8D83A1]">{p.playerId}</span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[#F5DF96]">#{p.chosenNumber}</td>
                            <td className="py-2 px-3 font-mono tabular-nums text-[#C4B9D6]">{p.stake} pts</td>
                            <td className="py-2 pl-3 text-right capitalize text-[#9D93B2]">
                              {p.status}
                              {p.pointsAwarded > 0 ? ` (+${p.pointsAwarded})` : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {section === 'players' && (
        <section className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/8 text-[#9D93B2]">
                  <th className="py-3.5 px-4 font-medium">Player</th>
                  <th className="py-3.5 px-4 font-medium">Player ID</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Balance</th>
                  <th className="py-3.5 px-4 font-medium text-right">Virtual Pts Adjustment</th>
                  <th className="py-3.5 px-4 font-medium text-right">Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {users.map((u) => {
                  const bal = balanceMap.get(u.uid) ?? 0;
                  const amtVal = grantAmount[u.uid] ?? '100';
                  return (
                    <tr key={u.uid} className="hover:bg-[#181422]/60">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#F5F2FA]">{u.displayName}</div>
                        <div className="text-[11px] text-[#7D7394]">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#9D93B2]">{u.playerId}</td>
                      <td className={`py-3 px-4 capitalize font-medium ${u.status === 'active' ? 'text-[#C4B5FD]' : 'text-[#FCA5A5]'}`}>
                        {u.status}
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums text-[#E8C964]">
                        {bal.toLocaleString()} pts
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            aria-label={`Adjustment amount for ${u.displayName}`}
                            value={amtVal}
                            onChange={(e) => setGrantAmount((prev) => ({ ...prev, [u.uid]: e.target.value }))}
                            className="w-20 px-2 py-1 rounded bg-[#0B0911] border border-white/12 font-mono text-right text-[#F5F2FA] tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={busyAction === `grant-${u.uid}`}
                            onClick={() => onAdjustPoints(u, Number(amtVal), 'Admin virtual points grant')}
                            className="px-2.5 py-1 rounded bg-[#6D28D9] text-white hover:bg-[#7C3AED] cursor-pointer"
                          >
                            Apply
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyAction === `user-${u.uid}`}
                          onClick={() => onToggleUserStatus(u, u.status === 'active' ? 'suspended' : 'active')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border cursor-pointer ${
                            u.status === 'active'
                              ? 'border-[#F87171]/35 text-[#FCA5A5] hover:bg-[#3B1520]/60'
                              : 'border-[#34D399]/35 text-[#A7F3D0] hover:bg-[#13261E]/60'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <UserX className="w-3 h-3" /> Suspend
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3 h-3" /> Activate
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {section === 'donations' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
              <div className="text-xs text-[#9D93B2]">Pending Verification</div>
              <div className="font-mono text-2xl font-semibold text-[#E8C964] tabular-nums">
                {donations.filter((d) => d.status === 'pending_verification').length}
              </div>
            </div>
            <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
              <div className="text-xs text-[#9D93B2]">Verified Total (INR)</div>
              <div className="font-mono text-2xl font-semibold text-[#A7F3D0] tabular-nums">
                ₹
                {donations
                  .filter((d) => d.status === 'verified')
                  .reduce((sum, d) => sum + d.amountInr, 0)
                  .toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
              <div className="text-xs text-[#9D93B2]">Total Donor Notes</div>
              <div className="font-mono text-2xl font-semibold text-[#F5F2FA] tabular-nums">
                {donations.length}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
            {donations.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#9D93B2]">
                No donor record notes submitted yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-[#9D93B2]">
                      <th className="py-3 px-4 font-medium">Donor</th>
                      <th className="py-3 px-4 font-medium">Amount</th>
                      <th className="py-3 px-4 font-medium">UTR / Ref ID</th>
                      <th className="py-3 px-4 font-medium">Note</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium">Submitted</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {donations.map((d) => (
                      <tr key={d.donationId} className="hover:bg-[#181422]/60">
                        <td className="py-3 px-4 text-[#F5F2FA] font-medium whitespace-nowrap">
                          {d.donorName}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#F5DF96] whitespace-nowrap tabular-nums">
                          ₹{d.amountInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#C4B5FD] whitespace-nowrap">
                          {d.utrReference}
                        </td>
                        <td className="py-3 px-4 text-[#B8B0C8] max-w-[200px] truncate">
                          {d.note || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block font-mono text-[11px] px-2 py-0.5 rounded-md border ${
                              d.status === 'verified'
                                ? 'bg-[#13261E] border-[#34D399]/35 text-[#A7F3D0]'
                                : d.status === 'not_received'
                                  ? 'bg-[#3B1520] border-[#F87171]/35 text-[#FCA5A5]'
                                  : 'bg-[#261E0F] border-[#D4AF37]/40 text-[#F5DF96]'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#8D83A1] whitespace-nowrap">
                          {new Date(d.createdAtMs).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyAction === `donation-${d.donationId}` || d.status === 'verified'}
                              onClick={() => onUpdateDonationStatus(d, 'verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#34D399]/35 text-[#A7F3D0] hover:bg-[#13261E]/70 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Verify
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `donation-${d.donationId}` || d.status === 'not_received'}
                              onClick={() => onUpdateDonationStatus(d, 'not_received')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#F87171]/35 text-[#FCA5A5] hover:bg-[#3B1520]/70 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <XCircle className="w-3 h-3" />
                              Not received
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-[#7D7394]">
            Donation records are strictly separate from game wallets, predictions, and rankings. Every status change is recorded in Audit Logs.
          </p>
        </section>
      )}

      {section === 'logs' && (
        <section className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
          {adminLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9D93B2]">No audit logs yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-[#9D93B2]">
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-4 font-medium">Details</th>
                    <th className="py-3 px-4 font-medium">Actor</th>
                    <th className="py-3 px-4 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {adminLogs.map((log) => (
                    <tr key={log.logId} className="hover:bg-[#181422]/60">
                      <td className="py-3 px-4 font-mono text-[#E8C964] whitespace-nowrap">{log.action}</td>
                      <td className="py-3 px-4 font-mono text-[#C4B5FD] whitespace-nowrap">{log.targetId}</td>
                      <td className="py-3 px-4 text-[#EFEAF8]">{log.details}</td>
                      <td className="py-3 px-4 text-[#8D83A1] whitespace-nowrap">{log.actorEmail}</td>
                      <td className="py-3 px-4 text-[#8D83A1] text-right whitespace-nowrap">
                        {new Date(log.createdAtMs).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

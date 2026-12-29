import { useState, type FormEvent } from 'react';
import { LogIn, LogOut, RotateCcw, Save, Shield } from 'lucide-react';
import type { PredictionRecord, UserProfile, WalletRecord, WalletTransaction } from '../lib/types';

interface ProfileViewProps {
  player: UserProfile;
  wallet: WalletRecord;
  predictions: PredictionRecord[];
  transactions: WalletTransaction[];
  isCloudMode: boolean;
  isAdmin: boolean;
  authBusy: boolean;
  busyAction: string | null;
  onUpdateDisplayName: (name: string) => Promise<boolean>;
  onSignIn: () => void;
  onLogout: () => void;
  onResetSandbox: () => void;
}

export function ProfileView({
  player,
  wallet,
  predictions,
  transactions,
  isCloudMode,
  isAdmin,
  authBusy,
  busyAction,
  onUpdateDisplayName,
  onSignIn,
  onLogout,
  onResetSandbox,
}: ProfileViewProps) {
  const [nameInput, setNameInput] = useState(player.displayName);

  const exactWins = predictions.filter((p) => p.status === 'won').length;
  const adjacentWins = predictions.filter((p) => p.status === 'adjacent').length;

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdateDisplayName(nameInput);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5DF96]">
            Player Profile
          </h1>
          <p className="text-sm text-[#9D93B2] mt-1">
            Manage your account, inspect your Player ID, and review virtual point transactions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isCloudMode ? (
            <>
              <button
                type="button"
                onClick={onResetSandbox}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/12 bg-[#181422] text-xs font-medium text-[#C4B9D6] hover:text-[#F5F2FA] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Preview
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09080D] text-xs font-semibold hover:bg-[#E8C964] transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Connecting…' : 'Sign in with Google'}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/12 bg-[#181422] text-xs font-medium text-[#EFEAF8] hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Virtual Balance</div>
          <div className="font-mono text-2xl font-semibold text-[#E8C964] tabular-nums">
            {wallet.balance.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#7D7394]">points available</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Total Earned</div>
          <div className="font-mono text-2xl font-semibold text-[#F5F2FA] tabular-nums">
            {wallet.totalEarned.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#7D7394]">lifetime virtual credits</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Total Staked</div>
          <div className="font-mono text-2xl font-semibold text-[#C4B5FD] tabular-nums">
            {wallet.totalStaked.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#7D7394]">{predictions.length} predictions</div>
        </div>
        <div className="rounded-2xl bg-[#110E18] border border-white/8 p-4 space-y-1">
          <div className="text-xs text-[#9D93B2]">Winning Picks</div>
          <div className="font-mono text-2xl font-semibold text-[#F5DF96] tabular-nums">
            {exactWins}
            <span className="text-xs text-[#9D93B2] font-sans font-normal ml-1.5">
              exact · {adjacentWins} adj
            </span>
          </div>
          <div className="text-[11px] text-[#7D7394]">settled rounds</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Details */}
        <section className="lg:col-span-5 rounded-2xl bg-[#110E18] border border-white/8 p-5 space-y-5">
          <div className="space-y-1 pb-4 border-b border-white/8">
            <div className="text-xs text-[#9D93B2]">Player ID</div>
            <div className="font-mono text-xl font-semibold text-[#F5DF96]">{player.playerId}</div>
            <div className="text-xs text-[#8D83A1] pt-1">
              {isCloudMode ? `Cloud account · ${player.email}` : 'Local preview account · Not synced to Firestore'}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#C4B5FD] pt-1">
              <Shield className="w-3.5 h-3.5" />
              <span>
                Role: {isAdmin ? 'Administrator' : 'Player'} · Status: {player.status}
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveName} className="space-y-3">
            <label htmlFor="display-name-input" className="block text-xs text-[#B8B0C8]">
              Display name (visible on leaderboard)
            </label>
            <input
              id="display-name-input"
              type="text"
              minLength={2}
              maxLength={40}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0911] border border-white/12 text-sm text-[#F5F2FA] focus:border-[#D4AF37] focus:outline-none"
              placeholder="Your player name"
            />
            <button
              type="submit"
              disabled={busyAction === 'profile'}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#7C3AED] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {busyAction === 'profile' ? 'Saving…' : 'Save Display Name'}
            </button>
          </form>

          <p className="text-xs text-[#8D83A1] leading-relaxed pt-2 border-t border-white/8">
            Independent prototype notice: NUMBER 20 uses virtual points only. No real-money deposits, cash prizes, or withdrawals exist in this application.
          </p>
        </section>

        {/* Wallet Transactions Ledger */}
        <section className="lg:col-span-7 rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
          <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5DF96]">
              Points Ledger
            </h2>
            <span className="text-xs text-[#9D93B2] tabular-nums">{transactions.length} entries</span>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9D93B2]">No transactions recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-xs text-[#9D93B2]">
                    <th className="py-3 px-4 font-medium">Description</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                    <th className="py-3 px-4 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-xs">
                  {transactions.map((tx) => (
                    <tr key={tx.txId} className="hover:bg-[#181422]/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="text-[#EFEAF8] font-medium">{tx.note}</div>
                        <div className="text-[11px] text-[#7D7394] mt-0.5">
                          {tx.type.replace(/_/g, ' ')} ·{' '}
                          {new Date(tx.createdAtMs).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-4 font-mono font-medium text-right tabular-nums whitespace-nowrap ${
                          tx.amount >= 0 ? 'text-[#E8C964]' : 'text-[#C4B9D6]'
                        }`}
                      >
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} pts
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums text-[#9D93B2] whitespace-nowrap">
                        {tx.balanceAfter.toLocaleString()} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

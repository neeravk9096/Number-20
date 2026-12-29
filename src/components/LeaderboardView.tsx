import { Trophy } from 'lucide-react';
import type { PublicPlayerProfile } from '../lib/types';

interface LeaderboardViewProps {
  profiles: PublicPlayerProfile[];
  currentUserId: string;
}

export function LeaderboardView({ profiles, currentUserId }: LeaderboardViewProps) {
  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5DF96]">
          Leaderboard
        </h1>
        <p className="text-sm text-[#9D93B2] mt-1">
          Top players ranked by virtual points balance. Public player IDs only—email addresses are never shown.
        </p>
      </div>

      <section className="rounded-2xl bg-[#110E18] border border-white/8 overflow-hidden">
        {profiles.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9D93B2]">
            No leaderboard rankings recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/8 text-xs text-[#9D93B2]">
                  <th className="py-3.5 px-4 font-medium w-16">Rank</th>
                  <th className="py-3.5 px-4 font-medium">Player</th>
                  <th className="py-3.5 px-4 font-medium">Player ID</th>
                  <th className="py-3.5 px-4 font-medium text-right">Exact Wins</th>
                  <th className="py-3.5 px-4 font-medium text-right">Picks</th>
                  <th className="py-3.5 px-4 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {profiles.map((entry, idx) => {
                  const rank = idx + 1;
                  const isYou = entry.uid === currentUserId;
                  return (
                    <tr
                      key={entry.uid}
                      className={`transition-colors ${
                        isYou ? 'bg-[#211636]/75' : 'hover:bg-[#181422]/60'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            rank === 1
                              ? 'text-[#F5DF96]'
                              : rank === 2
                                ? 'text-[#E0D9EE]'
                                : rank === 3
                                  ? 'text-[#C99B63]'
                                  : 'text-[#8D83A1]'
                          }`}
                        >
                          {rank === 1 && <Trophy className="w-3.5 h-3.5 text-[#D4AF37]" />}
                          #{rank}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#F5F2FA]">
                        {entry.displayName}
                        {isYou && <span className="ml-2 text-xs text-[#C4B5FD]">(You)</span>}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#9D93B2]">{entry.playerId}</td>
                      <td className="py-3.5 px-4 font-mono text-right tabular-nums text-[#C4B5FD]">
                        {entry.wins}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-right tabular-nums text-[#9D93B2]">
                        {entry.totalPredictions}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-right tabular-nums text-[#E8C964]">
                        {entry.balance.toLocaleString()} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

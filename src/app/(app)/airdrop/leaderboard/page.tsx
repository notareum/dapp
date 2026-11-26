'use client';

import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import { useAirdrop, useLeaderboard } from '@/hooks/useAirdrop';
import { formatCount, formatPoints } from '@/lib/airdrop/text';

export default function LeaderboardPage() {
  const { member } = useAirdrop();
  const leaderboard = useLeaderboard();
  const rows = leaderboard.data ?? [];

  if (!member) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Leaderboard" description="The top members by points. Ties go to whoever joined first. Updated every minute." />

      <div className="glass-panel p-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="stat-label mb-1">You</div>
          <div className="font-mono text-sm truncate" style={{ color: 'var(--text)' }}>
            {member.wallet_short}
            {member.x_handle ? ` · @${member.x_handle}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-6 flex-shrink-0 text-right">
          <div>
            <div className="stat-label mb-1">Rank</div>
            <div className="text-lg font-bold" style={{ color: 'var(--text)' }}>
              {member.rank ? `#${formatCount(member.rank)}` : '—'}
            </div>
          </div>
          <div>
            <div className="stat-label mb-1">Points</div>
            <div className="text-lg font-bold font-mono" style={{ color: 'var(--brand)' }}>
              {formatPoints(member.points.total)}
            </div>
          </div>
        </div>
      </div>

      {leaderboard.isError && <Notice message={{ kind: 'err', text: 'The leaderboard could not be loaded. Refresh to try again.' }} />}

      <div className="glass-panel overflow-hidden">
        {leaderboard.isLoading ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Nobody has points yet. The first verified request takes the top spot.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Rank', 'Member', 'Invitations', 'Points'].map((heading, index) => (
                    <th key={heading} className={`stat-label font-medium px-4 sm:px-5 py-3 ${index >= 2 ? 'text-right' : 'text-left'}`}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const mine = row.rank === member.rank && row.wallet === member.wallet_short;
                  return (
                    <tr
                      key={row.rank}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        background: mine ? 'color-mix(in srgb, var(--brand) 8%, transparent)' : undefined,
                      }}
                    >
                      <td className="px-4 sm:px-5 py-3 font-mono font-semibold w-16" style={{ color: row.rank <= 3 ? 'var(--brand)' : 'var(--text-muted)' }}>
                        {row.rank}
                      </td>
                      <td className="px-4 sm:px-5 py-3">
                        <span className="font-mono" style={{ color: 'var(--text)' }}>
                          {row.wallet}
                        </span>
                        {row.x_handle && (
                          <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                            @{row.x_handle}
                          </span>
                        )}
                        {mine && (
                          <span className="ml-2 text-xs font-semibold" style={{ color: 'var(--brand)' }}>
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-right font-mono" style={{ color: 'var(--text-muted)' }}>
                        {formatCount(row.referrals)}
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-right font-mono font-semibold" style={{ color: 'var(--text)' }}>
                        {formatPoints(row.points)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

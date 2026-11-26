'use client';

import { useQuery } from '@tanstack/react-query';
import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import Chip from '@/components/airdrop/Chip';
import Meter from '@/components/airdrop/Meter';
import ReferralStrip from '@/components/airdrop/ReferralStrip';
import { useAirdrop } from '@/hooks/useAirdrop';
import { api } from '@/lib/airdrop/api';
import { formatCount, formatDate, formatPoints } from '@/lib/airdrop/text';

export default function ReferralsPage() {
  const { member, token, address } = useAirdrop();

  const referrals = useQuery({
    queryKey: ['airdrop', 'member', 'referrals', address],
    queryFn: () => api.referrals(token as string),
    enabled: Boolean(token),
    staleTime: 30_000,
  });

  if (!member) return null;

  const data = referrals.data?.data;
  const rules = data?.rules;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invitations"
        description="Invite people who will actually take part. An invitation pays when the person becomes an active member, which is what keeps this from being a numbers game."
      />

      <ReferralStrip member={member} compact />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatTile label="Joined with your link" value={data ? formatCount(data.invited) : '—'} />
        <StatTile label="Active members" value={data ? formatCount(data.qualified) : '—'} hint="Reached the points threshold" />
        <StatTile label="Points from invitations" value={data ? formatPoints(data.points_earned) : '—'} />
      </div>

      {rules && (
        <div className="glass-panel p-5 sm:p-6">
          <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--text)' }}>
            How invitations pay
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <Rule
              value={`${formatPoints(rules.qualify_points)} pts`}
              text="What someone you invited has to earn from tasks before the invitation counts."
            />
            <Rule
              value={`+${formatPoints(rules.referrer_bonus)}`}
              text={`Paid to you once when they get there. They receive +${formatPoints(rules.welcome_bonus)} at the same moment.`}
            />
            <Rule value={`${rules.share_percent}%`} text="Of the task points they earn after that, added to yours. Theirs are not reduced." />
          </div>
        </div>
      )}

      {referrals.isError && <Notice message={{ kind: 'err', text: 'Your invitations could not be loaded. Refresh to try again.' }} />}

      <div className="glass-panel p-5 sm:p-6">
        <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--text)' }}>
          People you invited
        </h2>
        {referrals.isLoading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading…
          </p>
        ) : !data || data.members.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Nobody has joined with your link yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.members.map((invited, index) => (
              <li key={`${invited.wallet}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] gap-3 sm:gap-5 items-center">
                <div className="min-w-0">
                  <div className="font-mono text-sm truncate" style={{ color: 'var(--text)' }}>
                    {invited.wallet}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Joined {formatDate(invited.joined_at)}
                  </div>
                </div>
                <div className="hidden sm:block">
                  <Meter value={invited.qualified ? 1 : invited.progress} label="Progress toward becoming an active member" />
                </div>
                {invited.qualified ? <Chip tone="ok">Active</Chip> : <Chip>{Math.round(invited.progress * 100)}% there</Chip>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Rule({ value, text }: { value: string; text: string }) {
  return (
    <div className="rounded-xl p-4" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
      <div className="text-lg font-bold font-mono" style={{ color: 'var(--brand)' }}>
        {value}
      </div>
      <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {text}
      </p>
    </div>
  );
}

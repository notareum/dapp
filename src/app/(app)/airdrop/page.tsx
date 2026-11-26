'use client';

import { useState } from 'react';
import Link from 'next/link';
import Notice, { type NoticeMessage } from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import Meter from '@/components/airdrop/Meter';
import ReferralStrip from '@/components/airdrop/ReferralStrip';
import TaskCard from '@/components/airdrop/TaskCard';
import { useAirdrop, useExchanges, useTasks } from '@/hooks/useAirdrop';
import { ApiError, api, type Task } from '@/lib/airdrop/api';
import { formatCount, formatPoints, untilLabel } from '@/lib/airdrop/text';

export default function AirdropPage() {
  const { member, signOut } = useAirdrop();
  const tasks = useTasks();
  const exchanges = useExchanges();

  if (!member) return null;

  const all = tasks.data ?? [];
  const checkin = all.find((task) => task.type === 'checkin');
  const setup = all.filter((task) => task.category === 'onboarding' && !task.per_exchange);
  const ongoing = all.filter((task) => ['social', 'creator'].includes(task.category) && !task.per_exchange);
  const campaign = all.filter((task) => task.per_exchange);
  const open = (exchanges.data ?? []).filter((exchange) => exchange.accepts_requests);
  const firstUnfinishedSetup = setup.find((task) => task.me?.submission?.status !== 'approved');

  return (
    <div className="space-y-8">
      <PageHeader
        title="Airdrop"
        description="Earn points by asking the exchanges you use to support .nota, and by bringing in people who will do the same. Points set your share of the airdrop."
        actions={
          <>
            {member.is_admin && (
              <Link href="/airdrop/review" className="btn-secondary text-sm">
                Review queue
              </Link>
            )}
            <button type="button" onClick={signOut} className="text-xs font-medium px-3 py-2" style={{ color: 'var(--text-muted)' }}>
              Sign out of program
            </button>
          </>
        }
      />

      {member.status === 'flagged' && (
        <Notice
          message={{
            kind: 'info',
            text: 'Your membership is under review. You can keep earning; your points count once the review clears.',
          }}
        />
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Points"
          value={formatPoints(member.points.total)}
          hint={`${formatPoints(member.points.tasks)} from tasks · ${formatPoints(member.points.referrals)} from invitations`}
        />
        <StatTile
          label="Rank"
          value={member.rank ? `#${formatCount(member.rank)}` : '—'}
          hint={
            <Link href="/airdrop/leaderboard" className="underline" style={{ color: 'var(--brand)' }}>
              See the leaderboard
            </Link>
          }
        />
        <CheckinTile task={checkin} streak={member.checkin.streak} doneToday={member.checkin.done_today} />
        <StatTile
          label="Active invitations"
          value={formatCount(member.referral.qualified)}
          hint={
            <Link href="/airdrop/referrals" className="underline" style={{ color: 'var(--brand)' }}>
              How invitations pay
            </Link>
          }
        />
      </div>

      {tasks.isError && <Notice message={{ kind: 'err', text: 'Tasks could not be loaded. Refresh to try again.' }} />}

      {campaign.length > 0 && (
        <section>
          <SectionTitle title="The campaign" note="Where most points are" />
          <div className="glass-panel p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 lg:items-center">
            <div>
              <h3 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                Ask {open.length || 'the'} exchanges to accept .nota files
              </h3>
              <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                A support request from a customer and a public post both reach the people who decide what gets built. Each
                exchange counts separately, so you can do this once for every exchange you use.
              </p>
              <Link href="/airdrop/campaign" className="btn-primary text-sm mt-4 inline-flex">
                Open the campaign board
              </Link>
            </div>
            <div className="space-y-4">
              {campaign.map((task) => {
                const done = task.me?.completed ?? 0;
                return (
                  <div key={task.slug}>
                    <div className="flex items-baseline justify-between gap-3 mb-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-medium" style={{ color: 'var(--text)' }}>
                        {task.type === 'support_ticket' ? 'Help-desk requests' : 'Posts on X'}
                      </span>
                      <span className="font-mono">
                        {done} of {open.length} · +{formatPoints(task.points)} each
                      </span>
                    </div>
                    <Meter value={open.length ? done / open.length : 0} label={`${task.title}: ${done} of ${open.length} exchanges`} />
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {setup.length > 0 && (
        <section>
          <SectionTitle title="Get set up" />
          <div className="space-y-3">
            {setup.map((task) => (
              <TaskCard key={task.slug} task={task} defaultOpen={task.slug === firstUnfinishedSetup?.slug} />
            ))}
          </div>
        </section>
      )}

      {ongoing.length > 0 && (
        <section>
          <SectionTitle title="Keep it going" />
          <div className="space-y-3">
            {ongoing.map((task) => (
              <TaskCard key={task.slug} task={task} />
            ))}
          </div>
        </section>
      )}

      <ReferralStrip member={member} />
    </div>
  );
}

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-4">
      <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
        {title}
      </h2>
      {note && (
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {note}
        </span>
      )}
    </div>
  );
}

function CheckinTile({ task, streak, doneToday }: { task: Task | undefined; streak: number; doneToday: boolean }) {
  const { token, refresh } = useAirdrop();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  async function checkIn() {
    if (!task || !token) return;
    setMessage(null);
    setBusy(true);
    try {
      const result = await api.submit(token, task.slug);
      setMessage({ kind: 'ok', text: `+${formatPoints(result.points_awarded)} points.` });
      await refresh();
    } catch (error) {
      setMessage({ kind: 'err', text: error instanceof ApiError ? error.message : 'Try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel p-5 min-w-0 flex flex-col">
      <div className="stat-label mb-2">Daily streak</div>
      <div className="stat-value">
        {streak} {streak === 1 ? 'day' : 'days'}
      </div>
      <div className="mt-auto pt-3">
        {message ? (
          <Notice message={message} />
        ) : !task ? (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Check-ins are closed.
          </span>
        ) : doneToday ? (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Checked in today. Next one {untilLabel(task.resets_at)}.
          </span>
        ) : (
          <button
            type="button"
            onClick={checkIn}
            disabled={busy}
            className="text-xs font-semibold px-3 py-2 rounded-lg w-full"
            style={{ background: 'var(--brand)', color: '#ffffff', opacity: busy ? 0.6 : 1, cursor: busy ? 'wait' : 'pointer' }}
          >
            {busy ? 'Saving…' : 'Check in'}
          </button>
        )}
      </div>
    </div>
  );
}

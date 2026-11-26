'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import Chip from '@/components/airdrop/Chip';
import { useAirdrop } from '@/hooks/useAirdrop';
import { api, type LedgerEntry, type Submission } from '@/lib/airdrop/api';
import { formatDate, formatPoints } from '@/lib/airdrop/text';

type Tab = 'submissions' | 'points';

const TYPE_LABEL: Record<string, string> = {
  task: 'Task',
  checkin: 'Check-in',
  referral_bonus: 'Invitation bonus',
  referral_welcome: 'Welcome bonus',
  referral_share: 'Invitation share',
  adjustment: 'Adjustment',
  reversal: 'Reversal',
};

export default function ActivityPage() {
  const { member, token, address } = useAirdrop();
  const [tab, setTab] = useState<Tab>('submissions');
  const [page, setPage] = useState(1);

  const submissions = useQuery({
    queryKey: ['airdrop', 'member', 'submissions', address, page],
    queryFn: () => api.submissions(token as string, page),
    enabled: Boolean(token) && tab === 'submissions',
  });

  const points = useQuery({
    queryKey: ['airdrop', 'member', 'points', address, page],
    queryFn: () => api.points(token as string, page),
    enabled: Boolean(token) && tab === 'points',
  });

  if (!member) return null;

  const active = tab === 'submissions' ? submissions : points;
  const hasMore = Boolean(
    tab === 'submissions'
      ? (submissions.data as { links?: { next?: string | null } } | undefined)?.links?.next
      : points.data?.meta?.has_more,
  );

  function switchTo(next: Tab) {
    setTab(next);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Activity" description="Everything you have submitted and every change to your points." />

      <div className="segmented-nav" style={{ width: 'fit-content', maxWidth: '100%' }}>
        <button type="button" data-active={tab === 'submissions'} onClick={() => switchTo('submissions')}>
          Submissions
        </button>
        <button type="button" data-active={tab === 'points'} onClick={() => switchTo('points')}>
          Points
        </button>
      </div>

      {active.isError && <Notice message={{ kind: 'err', text: 'This could not be loaded. Refresh to try again.' }} />}

      <div className="glass-panel">
        {active.isLoading ? (
          <Empty text="Loading…" />
        ) : tab === 'submissions' ? (
          (submissions.data?.data.length ?? 0) === 0 ? (
            <Empty text="Nothing submitted yet." />
          ) : (
            <ul>
              {submissions.data?.data.map((submission) => <SubmissionLine key={submission.id} submission={submission} />)}
            </ul>
          )
        ) : (points.data?.data.length ?? 0) === 0 ? (
          <Empty text="No points yet." />
        ) : (
          <ul>
            {points.data?.data.map((entry) => <LedgerLine key={entry.id} entry={entry} />)}
          </ul>
        )}
      </div>

      {(page > 1 || hasMore) && (
        <div className="flex items-center justify-between">
          <button type="button" className="btn-secondary text-sm" disabled={page === 1} style={{ opacity: page === 1 ? 0.4 : 1 }} onClick={() => setPage((value) => Math.max(1, value - 1))}>
            Newer
          </button>
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            Page {page}
          </span>
          <button type="button" className="btn-secondary text-sm" disabled={!hasMore} style={{ opacity: hasMore ? 1 : 0.4 }} onClick={() => setPage((value) => value + 1)}>
            Older
          </button>
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
      {text}
    </div>
  );
}

function SubmissionLine({ submission }: { submission: Submission }) {
  const proof = submission.proof;

  return (
    <li className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm" style={{ color: 'var(--text)' }}>
          {submission.task?.title ?? 'Task'}
          {submission.exchange ? ` · ${submission.exchange.name}` : ''}
        </div>
        <div className="text-xs mt-1 space-x-2" style={{ color: 'var(--text-muted)' }}>
          <span>{formatDate(submission.submitted_at)}</span>
          {proof?.url && (
            <a href={proof.url} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: 'var(--brand)' }}>
              View proof
            </a>
          )}
          {proof?.ticket_ref && <span className="font-mono">Ref {proof.ticket_ref}</span>}
        </div>
        {submission.status === 'rejected' && submission.review_note && (
          <p className="text-xs mt-2" style={{ color: '#dc2626' }}>
            {submission.review_note}
            {submission.can_retry ? ' You can fix it and send it again.' : ''}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        {submission.status === 'approved' && (
          <span className="text-sm font-bold font-mono" style={{ color: '#059669' }}>
            +{formatPoints(submission.points_awarded)}
          </span>
        )}
        <Chip status={submission.status} />
      </div>
    </li>
  );
}

function LedgerLine({ entry }: { entry: LedgerEntry }) {
  const positive = entry.amount >= 0;

  return (
    <li className="p-4 sm:p-5 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
          {entry.description ?? TYPE_LABEL[entry.type] ?? entry.type}
        </div>
        <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {TYPE_LABEL[entry.type] ?? entry.type} · {formatDate(entry.at)}
        </div>
      </div>
      <span className="text-sm font-bold font-mono flex-shrink-0" style={{ color: positive ? '#059669' : '#dc2626' }}>
        {positive ? '+' : '−'}
        {formatPoints(Math.abs(entry.amount))}
      </span>
    </li>
  );
}

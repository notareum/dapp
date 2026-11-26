'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Notice, { type NoticeMessage } from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import Chip from '@/components/airdrop/Chip';
import { useAirdrop } from '@/hooks/useAirdrop';
import { ApiError, api, type Submission, type SubmissionStatus, type TaskType } from '@/lib/airdrop/api';
import { formatCount, formatDate, formatPoints } from '@/lib/airdrop/text';

const STATUSES: { value: SubmissionStatus; label: string }[] = [
  { value: 'pending', label: 'Waiting for review' },
  { value: 'verifying', label: 'Being checked on X' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const TYPES: { value: TaskType | ''; label: string }[] = [
  { value: '', label: 'All task types' },
  { value: 'support_ticket', label: 'Help-desk requests' },
  { value: 'x_post', label: 'Posts on X' },
  { value: 'x_link', label: 'X account links' },
  { value: 'manual', label: 'Content' },
];

export default function ReviewPage() {
  const { member, token } = useAirdrop();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<SubmissionStatus>('pending');
  const [type, setType] = useState<TaskType | ''>('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  const isAdmin = member?.is_admin === true;

  const overview = useQuery({
    queryKey: ['airdrop', 'admin', 'overview'],
    queryFn: () => api.admin.overview(token as string),
    enabled: isAdmin && Boolean(token),
  });

  const queue = useQuery({
    queryKey: ['airdrop', 'admin', 'submissions', status, type, page],
    queryFn: () => api.admin.submissions(token as string, { status, type: type || undefined, page }),
    enabled: isAdmin && Boolean(token),
  });

  if (!member) return null;

  if (!isAdmin) {
    return (
      <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        This page is for program reviewers.
      </div>
    );
  }

  const rows = queue.data?.data ?? [];
  const lastPage = queue.data?.meta?.last_page ?? 1;
  const reviewable = status === 'pending' || status === 'verifying';

  async function act(run: () => Promise<unknown>, done: string) {
    setMessage(null);
    setBusy(true);
    try {
      await run();
      setMessage({ kind: 'ok', text: done });
      setSelected(new Set());
      await queryClient.invalidateQueries({ queryKey: ['airdrop'] });
    } catch (error) {
      setMessage({ kind: 'err', text: error instanceof ApiError ? error.message : 'That did not work. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function changeFilter(apply: () => void) {
    apply();
    setPage(1);
    setSelected(new Set());
    setMessage(null);
  }

  const counts = overview.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review queue"
        description="Help-desk requests and content cannot be checked by machine, so a person approves them. Rejecting something that was already approved takes the points back."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile label="Waiting for review" value={counts ? formatCount(counts.submissions.pending) : '—'} />
        <StatTile label="Members" value={counts ? formatCount(counts.members.total) : '—'} hint={counts ? `${formatCount(counts.members.last_24h)} in the last 24 hours` : undefined} />
        <StatTile label="Flagged members" value={counts ? formatCount(counts.members.flagged) : '—'} hint="Left out of snapshots until cleared" />
        <StatTile label="Points issued" value={counts ? formatCount(counts.points_issued) : '—'} />
      </div>

      <div className="glass-panel p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <label className="label-field" htmlFor="review-status">
            Showing
          </label>
          <select id="review-status" className="input" value={status} onChange={(event) => changeFilter(() => setStatus(event.target.value as SubmissionStatus))}>
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="label-field" htmlFor="review-type">
            Task type
          </label>
          <select id="review-type" className="input" value={type} onChange={(event) => changeFilter(() => setType(event.target.value as TaskType | ''))}>
            {TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {reviewable && (
          <button
            type="button"
            className="btn-primary text-sm"
            disabled={busy || selected.size === 0}
            style={{ opacity: busy || selected.size === 0 ? 0.5 : 1 }}
            onClick={() => act(() => api.admin.bulk(token as string, 'approve', [...selected]), `Approved ${selected.size}.`)}
          >
            Approve selected ({selected.size})
          </button>
        )}
      </div>

      <Notice message={message} />
      {queue.isError && <Notice message={{ kind: 'err', text: 'The queue could not be loaded. Refresh to try again.' }} />}

      {queue.isLoading ? (
        <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Nothing here.
        </div>
      ) : (
        <div className="space-y-3">
          {reviewable && (
            <label className="flex items-center gap-2 text-xs px-1 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
              <input
                type="checkbox"
                checked={selected.size === rows.length}
                onChange={(event) => setSelected(event.target.checked ? new Set(rows.map((row) => row.id)) : new Set())}
              />
              Select all {rows.length} on this page
            </label>
          )}
          {rows.map((submission) => (
            <ReviewCard
              key={submission.id}
              submission={submission}
              selectable={reviewable}
              selected={selected.has(submission.id)}
              busy={busy}
              onToggle={() => toggle(submission.id)}
              onApprove={() => act(() => api.admin.approve(token as string, submission.id), 'Approved.')}
              onReject={(note) => act(() => api.admin.reject(token as string, submission.id, note), 'Rejected.')}
            />
          ))}
        </div>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-between">
          <button type="button" className="btn-secondary text-sm" disabled={page === 1} style={{ opacity: page === 1 ? 0.4 : 1 }} onClick={() => setPage((value) => value - 1)}>
            Previous
          </button>
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            Page {page} of {lastPage}
          </span>
          <button type="button" className="btn-secondary text-sm" disabled={page >= lastPage} style={{ opacity: page >= lastPage ? 0.4 : 1 }} onClick={() => setPage((value) => value + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewCard({
  submission,
  selectable,
  selected,
  busy,
  onToggle,
  onApprove,
  onReject,
}: {
  submission: Submission;
  selectable: boolean;
  selected: boolean;
  busy: boolean;
  onToggle: () => void;
  onApprove: () => void;
  onReject: (note: string) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const proof = submission.proof;
  const who = submission.member;

  return (
    <div className="glass-panel p-4 sm:p-5 space-y-3">
      <div className="flex items-start gap-3">
        {selectable && <input type="checkbox" className="mt-1.5" checked={selected} onChange={onToggle} aria-label={`Select submission ${submission.id}`} />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              {submission.task?.title ?? 'Task'}
              {submission.exchange ? ` · ${submission.exchange.name}` : ''}
            </span>
            <Chip status={submission.status} />
            {submission.attempts > 1 && <Chip tone="warn">Attempt {submission.attempts}</Chip>}
            {submission.status === 'approved' && <Chip>{submission.auto_verified ? 'Checked by machine' : 'Approved by a reviewer'}</Chip>}
          </div>
          <div className="text-xs mt-1 font-mono break-all" style={{ color: 'var(--text-muted)' }}>
            {who?.wallet}
            {who?.x_handle ? ` · @${who.x_handle}` : ''}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {who ? `${formatPoints(who.points)} points · joined ${formatDate(who.joined_at)} · ` : ''}
            sent {formatDate(submission.submitted_at)}
            {who && who.status !== 'active' ? ` · member is ${who.status}` : ''}
          </div>
        </div>
        <span className="text-sm font-bold font-mono flex-shrink-0" style={{ color: 'var(--brand)' }}>
          +{formatPoints(submission.task?.points ?? 0)}
        </span>
      </div>

      {proof && (
        <div className="rounded-lg p-3 text-xs space-y-1.5" style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-body)' }}>
          {proof.ticket_ref && (
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Reference </span>
              <span className="font-mono font-semibold">{proof.ticket_ref}</span>
              {proof.channel ? <span style={{ color: 'var(--text-muted)' }}> · {proof.channel.replace('_', ' ')}</span> : null}
            </div>
          )}
          {proof.url && (
            <a href={proof.url} target="_blank" rel="noopener noreferrer" className="underline break-all block" style={{ color: 'var(--brand)' }}>
              {proof.url}
            </a>
          )}
          {proof.note && <p className="leading-relaxed">{proof.note}</p>}
        </div>
      )}

      {submission.review_note && (
        <p className="text-xs" style={{ color: '#dc2626' }}>
          Reason given: {submission.review_note}
        </p>
      )}

      {rejecting ? (
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onReject(note);
          }}
        >
          <input
            className="input flex-1"
            placeholder="Reason, shown to the member"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={255}
            autoFocus
          />
          <button type="submit" className="btn-primary text-sm" disabled={busy || note.trim().length < 3} style={{ opacity: busy || note.trim().length < 3 ? 0.5 : 1 }}>
            Reject
          </button>
          <button type="button" className="btn-secondary text-sm" onClick={() => setRejecting(false)}>
            Cancel
          </button>
        </form>
      ) : (
        submission.status !== 'rejected' && (
          <div className="flex gap-2">
            {submission.status !== 'approved' && (
              <button type="button" className="btn-primary text-sm" disabled={busy} style={{ opacity: busy ? 0.5 : 1 }} onClick={onApprove}>
                Approve
              </button>
            )}
            <button type="button" className="btn-secondary text-sm" disabled={busy} onClick={() => setRejecting(true)}>
              {submission.status === 'approved' ? 'Reject and take points back' : 'Reject'}
            </button>
          </div>
        )
      )}
    </div>
  );
}

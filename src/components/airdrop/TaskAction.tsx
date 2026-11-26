'use client';

import { useState } from 'react';
import Link from 'next/link';
import Notice, { type NoticeMessage } from '@/components/Notice';
import { useAirdrop } from '@/hooks/useAirdrop';
import { ApiError, api, type Exchange, type Progress, type Task, type TicketChannel } from '@/lib/airdrop/api';
import { composeUrl, formatPoints, requiredMentions, untilLabel } from '@/lib/airdrop/text';
import CopyButton from './CopyButton';

const CHANNELS: { value: TicketChannel; label: string }[] = [
  { value: 'ticket', label: 'Support ticket' },
  { value: 'live_chat', label: 'Live chat' },
  { value: 'email', label: 'Email' },
  { value: 'community', label: 'Feedback forum' },
];

interface TaskActionProps {
  task: Task;
  /** The exchange this is for, when the task is done once per exchange. */
  exchange?: Exchange;
  progress: Progress | null | undefined;
}

/**
 * Everything a member does to complete one task: the button or proof form for
 * its type, and what happened to what they sent.
 */
export default function TaskAction({ task, exchange, progress }: TaskActionProps) {
  const { token, member, refresh } = useAirdrop();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);
  const [opened, setOpened] = useState(false);

  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [ticketRef, setTicketRef] = useState('');
  const [channel, setChannel] = useState<TicketChannel>('ticket');
  const [attest, setAttest] = useState(false);

  if (!token || !member) return null;

  async function send(body: Record<string, unknown> = {}) {
    setMessage(null);
    setBusy(true);
    try {
      const result = await api.submit(token as string, task.slug, exchange ? { ...body, exchange: exchange.slug } : body);
      if (result.status === 'approved') {
        setMessage({ kind: 'ok', text: `+${formatPoints(result.points_awarded)} points.` });
      } else if (result.status === 'rejected') {
        setMessage({ kind: 'err', text: result.review_note ?? 'This was not accepted.' });
      } else if (result.status === 'verifying') {
        setMessage({ kind: 'info', text: 'Received. We are checking the post on X; this page updates when it is done.' });
      } else {
        setMessage({ kind: 'info', text: 'Received. A reviewer will check it and your points follow.' });
      }
      setUrl('');
      setNote('');
      setTicketRef('');
      setAttest(false);
      await refresh();
    } catch (error) {
      setMessage({ kind: 'err', text: error instanceof ApiError ? error.message : 'Something went wrong. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  // ── Settled states ───────────────────────────────────────────────────────
  if (progress?.status === 'approved') {
    return (
      <div className="space-y-2">
        <Notice message={message} />
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Done, +{formatPoints(progress.points_awarded)} points.
          {task.repeat !== 'once' && task.resets_at ? ` Opens again ${untilLabel(task.resets_at)}.` : ''}
        </p>
      </div>
    );
  }

  if (progress?.status === 'pending' || progress?.status === 'verifying') {
    return (
      <div className="space-y-2">
        <Notice message={message} />
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {progress.status === 'verifying'
            ? 'Checking your post on X. This usually takes under a minute.'
            : 'Waiting for a reviewer. Points are added when it is approved.'}
        </p>
      </div>
    );
  }

  if (progress?.status === 'rejected' && !progress.can_retry) {
    return (
      <Notice
        message={{ kind: 'err', text: `Not accepted: ${progress.review_note ?? 'no reason given'}. This one cannot be sent again.` }}
      />
    );
  }

  const rejection: NoticeMessage | null =
    progress?.status === 'rejected' && !message
      ? { kind: 'err', text: `Not accepted: ${progress.review_note ?? 'no reason given'}. Fix it and send again.` }
      : null;

  const disabledStyle = (disabled: boolean) => ({ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' });

  // ── Posting tasks are locked until X is linked ───────────────────────────
  if (task.type === 'x_post' && !member.x_handle) {
    return (
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        <Link href="/airdrop/#link-x" className="font-semibold underline" style={{ color: 'var(--brand)' }}>
          Link your X account
        </Link>{' '}
        first, so we can tell the post is yours.
      </p>
    );
  }

  // ── Instant tasks ────────────────────────────────────────────────────────
  if (task.type === 'auto' || task.type === 'checkin') {
    const mustOpenFirst = Boolean(task.action_url) && !opened;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {task.action_url && (
            <a
              href={task.action_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpened(true)}
              className="btn-secondary text-sm"
            >
              {task.action_label ?? 'Open'}
            </a>
          )}
          <button
            type="button"
            onClick={() => send()}
            disabled={busy || mustOpenFirst}
            className="btn-primary text-sm"
            style={disabledStyle(busy || mustOpenFirst)}
          >
            {busy ? 'Saving…' : task.type === 'checkin' ? 'Check in' : `Claim ${formatPoints(task.points)} points`}
          </button>
        </div>
        <Notice message={message ?? rejection} />
      </div>
    );
  }

  // ── A post on X ──────────────────────────────────────────────────────────
  if (task.type === 'x_link' || task.type === 'x_post') {
    const mentions = requiredMentions(task, exchange);
    const isLink = task.type === 'x_link';
    const code = member.referral.code;

    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          send({ url });
        }}
      >
        <div className="rounded-lg p-3 text-xs space-y-2" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-muted)' }}>Your post must include</div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono" style={{ color: 'var(--text)' }}>
            {mentions.map((mention) => (
              <span key={mention} className="px-2 py-0.5 rounded" style={{ background: 'var(--brand-fog)' }}>
                @{mention}
              </span>
            ))}
            {task.keywords.map((keyword) => (
              <span key={keyword} className="px-2 py-0.5 rounded" style={{ background: 'var(--brand-fog)' }}>
                {keyword}
              </span>
            ))}
            {isLink && (
              <span className="px-2 py-0.5 rounded" style={{ background: 'var(--brand-fog)' }}>
                {code}
              </span>
            )}
          </div>
          {!isLink && (
            <div style={{ color: 'var(--text-muted)' }}>
              and at least a sentence of your own. A post that repeats another member&apos;s words is not accepted.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={composeUrl(mentions, isLink ? [`My Notareum member code: ${code}`] : task.keywords)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary text-sm"
          >
            Write the post
          </a>
          {isLink && <CopyButton value={code} label="Copy code" />}
        </div>

        <div>
          <label className="label-field" htmlFor={`url-${task.slug}-${exchange?.slug ?? 'any'}`}>
            Link to your post
          </label>
          <input
            id={`url-${task.slug}-${exchange?.slug ?? 'any'}`}
            className="input input-mono"
            placeholder="https://x.com/you/status/…"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            inputMode="url"
            autoComplete="off"
          />
        </div>

        <Notice message={message ?? rejection} />

        <button type="submit" disabled={busy || !url.trim()} className="btn-primary text-sm" style={disabledStyle(busy || !url.trim())}>
          {busy ? 'Checking…' : `Submit for ${formatPoints(task.points)} points`}
        </button>
      </form>
    );
  }

  // ── A request through an exchange's help desk ────────────────────────────
  if (task.type === 'support_ticket') {
    const incomplete = !ticketRef.trim() || !attest;
    const id = `${task.slug}-${exchange?.slug ?? 'any'}`;

    return (
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          send({ ticket_ref: ticketRef, channel, note: note || null, attest });
        }}
      >
        {exchange?.support_url && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={exchange.support_url} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm">
              Open {exchange.name} support
            </a>
            {exchange.support_hint && (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {exchange.support_hint}
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label-field" htmlFor={`ref-${id}`}>
              Ticket or case reference
            </label>
            <input
              id={`ref-${id}`}
              className="input input-mono"
              placeholder="e.g. #1234567"
              value={ticketRef}
              onChange={(event) => setTicketRef(event.target.value)}
              maxLength={64}
              autoComplete="off"
            />
          </div>
          <div>
            <label className="label-field" htmlFor={`channel-${id}`}>
              How you sent it
            </label>
            <select id={`channel-${id}`} className="input" value={channel} onChange={(event) => setChannel(event.target.value as TicketChannel)}>
              {CHANNELS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label-field" htmlFor={`note-${id}`}>
            What you asked for (optional)
          </label>
          <textarea
            id={`note-${id}`}
            className="input"
            rows={2}
            maxLength={500}
            placeholder="A line or two helps the reviewer."
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text-body)' }}>
          <input type="checkbox" className="mt-0.5" checked={attest} onChange={(event) => setAttest(event.target.checked)} />
          <span>
            I have an account with {exchange?.name ?? 'this exchange'} and I wrote and sent this request myself.
          </span>
        </label>

        <Notice message={message ?? rejection} />

        <button type="submit" disabled={busy || incomplete} className="btn-primary text-sm" style={disabledStyle(busy || incomplete)}>
          {busy ? 'Sending…' : `Submit for ${formatPoints(task.points)} points`}
        </button>
      </form>
    );
  }

  // ── Anything else with a link as proof ───────────────────────────────────
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        send({ url, note: note || null });
      }}
    >
      <div>
        <label className="label-field" htmlFor={`url-${task.slug}`}>
          Public link to your work
        </label>
        <input
          id={`url-${task.slug}`}
          className="input input-mono"
          placeholder="https://"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          inputMode="url"
          autoComplete="off"
        />
      </div>
      <div>
        <label className="label-field" htmlFor={`note-${task.slug}`}>
          Note for the reviewer (optional)
        </label>
        <textarea id={`note-${task.slug}`} className="input" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
      <Notice message={message ?? rejection} />
      <button type="submit" disabled={busy || !url.trim()} className="btn-primary text-sm" style={disabledStyle(busy || !url.trim())}>
        {busy ? 'Sending…' : `Submit for ${formatPoints(task.points)} points`}
      </button>
    </form>
  );
}

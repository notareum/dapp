'use client';

import { useEffect, useState } from 'react';
import Notice, { type NoticeMessage } from '@/components/Notice';
import { useAirdrop, useCampaignStats } from '@/hooks/useAirdrop';
import { ApiError } from '@/lib/airdrop/api';
import { normalizeReferralCode, storedReferralCode } from '@/lib/airdrop/session';
import { formatCount } from '@/lib/airdrop/text';
import type { PendingSignIn } from './AirdropProvider';

const RULES = [
  'One person, one wallet, one X account.',
  'Ask only exchanges where you hold an account, and in your own words.',
  'No bots, bought accounts or copied posts. Points earned that way are removed.',
  'Points are not tokens and cannot be sold or transferred. Eligibility can depend on where you live.',
];

const STEPS = [
  { title: 'Sign in with your wallet', body: 'A free signature, no transaction. Your wallet is your account.' },
  { title: 'Ask the exchanges you use', body: 'Post on X and open a request with their help desk asking for .nota in deposits and transfers.' },
  { title: 'Earn points for what counts', body: 'Verified requests, invitations that turn into active members, and showing up.' },
];

/**
 * Shown on the airdrop routes to a connected wallet that has not signed in:
 * what the program is, and the two-step sign-in (get a message, sign it).
 */
export default function JoinPanel() {
  const { begin, complete } = useAirdrop();
  const stats = useCampaignStats();

  const [pending, setPending] = useState<PendingSignIn | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [referral, setReferral] = useState('');

  useEffect(() => {
    setReferral(storedReferralCode() ?? '');
  }, []);

  function fail(error: unknown) {
    // An expired or used message cannot be signed again: start over.
    if (error instanceof ApiError && error.fields.nonce) setPending(null);
    setMessage({ kind: 'err', text: error instanceof ApiError ? error.message : 'Something went wrong. Try again.' });
  }

  async function start() {
    setMessage(null);
    setBusy(true);
    try {
      const issued = await begin();
      if (issued.registered) {
        await complete(issued);
      } else {
        setPending(issued);
      }
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function join() {
    if (!pending) return;
    setMessage(null);
    setBusy(true);
    try {
      await complete(pending, { referralCode: normalizeReferralCode(referral), acceptTerms: true });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  const referralInvalid = referral.trim() !== '' && normalizeReferralCode(referral) === null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
      <div className="space-y-6">
        <div>
          <span className="label mb-3 block">Notareum airdrop</span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: 'var(--text)', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            Get .nota into the exchanges you already use.
          </h1>
          <p className="text-sm sm:text-base mt-4 max-w-xl leading-relaxed" style={{ color: 'var(--text-body)' }}>
            Exchanges build what their customers ask for. This program rewards members who ask, publicly and through the
            official help desk, for .nota support in deposit and transfer flows. Points set your share of the airdrop.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-xl">
          {[
            { label: 'Members', value: stats.data?.members },
            { label: 'Requests sent', value: stats.data ? stats.data.posts + stats.data.tickets : undefined },
            { label: 'Exchanges', value: stats.data?.exchanges },
          ].map((item) => (
            <div key={item.label} className="glass-panel p-4">
              <div className="stat-label mb-1">{item.label}</div>
              <div className="stat-value">{item.value === undefined ? '—' : formatCount(item.value)}</div>
            </div>
          ))}
        </div>

        <ol className="space-y-3 max-w-xl">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mt-0.5"
                style={{ background: 'var(--brand)' }}
              >
                {index + 1}
              </span>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  {step.title}
                </div>
                <div className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {step.body}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="glass-panel p-6 sm:p-7 space-y-5">
        {pending === null ? (
          <>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                Sign in to the program
              </h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                Your wallet will ask you to sign a short message. It costs nothing and cannot move funds.
              </p>
            </div>
            <Notice message={message} />
            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="btn-primary text-sm w-full justify-center"
              style={{ opacity: busy ? 0.6 : 1, cursor: busy ? 'wait' : 'pointer' }}
            >
              {busy ? 'Waiting for your wallet…' : 'Sign in with wallet'}
            </button>
          </>
        ) : (
          <>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                Join the program
              </h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                This wallet is new here. Read the rules, then sign to join.
              </p>
            </div>

            <ul className="space-y-2">
              {RULES.map((rule) => (
                <li key={rule} className="flex items-start gap-2 text-xs sm:text-sm" style={{ color: 'var(--text-body)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>

            <div>
              <label className="label-field" htmlFor="join-referral">
                Invitation code (optional)
              </label>
              <input
                id="join-referral"
                className="input input-mono"
                placeholder="8 characters"
                value={referral}
                onChange={(event) => setReferral(event.target.value.toUpperCase())}
                maxLength={8}
                autoComplete="off"
              />
              {referralInvalid && (
                <p className="text-xs mt-1.5" style={{ color: '#d97706' }}>
                  That does not look like a code. Leave it empty to join without one; it cannot be added later.
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--text-body)' }}>
              <input type="checkbox" className="mt-1" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
              <span>I have read the rules above and agree to them.</span>
            </label>

            <Notice message={message} />

            <button
              type="button"
              onClick={join}
              disabled={busy || !agreed || referralInvalid}
              className="btn-primary text-sm w-full justify-center"
              style={{ opacity: busy || !agreed || referralInvalid ? 0.5 : 1, cursor: busy || !agreed || referralInvalid ? 'not-allowed' : 'pointer' }}
            >
              {busy ? 'Waiting for your wallet…' : 'Sign and join'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

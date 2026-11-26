'use client';

import { useState } from 'react';
import { formatEther } from 'viem';
import { useWallet } from '@/hooks/useWallet';
import Notice, { type NoticeMessage } from '@/components/Notice';
import TxNotice from '@/components/TxNotice';
import { useNotareumFactory } from '@/hooks/useNotareum';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatTokenExact } from '@/lib/format';
import { isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

// Fees, quorums and thresholds are constants of NotareumVerificationEngine.
const LEVELS = [
  { value: 0, label: 'Basic', fee: 100n * 10n ** 18n, description: 'Community check: 3 attestations, 67% approval.' },
  { value: 1, label: 'Enhanced', fee: 500n * 10n ** 18n, description: 'Higher assurance: 7 attestations, 75% approval.' },
  { value: 2, label: 'Institutional', fee: 2000n * 10n ** 18n, description: 'Enterprise grade: 15 attestations, 75% approval.' },
];

/** Requests verification of a registered resource. The fee is paid in NOTA. */
export default function RequestVerificationForm() {
  const { address } = useWallet();
  const getNtm = useNotareumFactory();
  const token = useNotaToken(CONTRACTS.verificationEngine);
  const approval = useTx();

  const [resourceId, setResourceId] = useState('');
  const [level, setLevel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  const fee = LEVELS[level].fee;
  const shortOfFee = token.balance !== undefined && token.balance < fee;

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    approval.reset();
    if (!isBytes32(resourceId)) {
      setMessage({ kind: 'err', text: 'Resource ID must be a 32-byte hex string.' });
      return;
    }
    setBusy(true);
    try {
      // The engine pulls the fee with transferFrom, so it needs an allowance first.
      const approved = await ensureAllowance(approval, CONTRACTS.verificationEngine, fee, token.allowance);
      if (!approved) return;
      const ntm = await getNtm();
      const hash = await ntm.verification.requestVerification(resourceId.trim(), level);
      setMessage({ kind: 'ok', text: `Request submitted: ${hash.slice(0, 10)}…${hash.slice(-6)}` });
      setResourceId('');
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'Request failed.') });
    } finally {
      token.refetch();
      setBusy(false);
    }
  }

  const disabled = busy || !address || shortOfFee;

  return (
    <div className="space-y-6">
      {/* Level selector cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {LEVELS.map((l) => (
          <button
            key={l.value}
            type="button"
            onClick={() => setLevel(l.value)}
            className="glass-panel p-5 text-left transition-all"
            style={{
              borderColor: level === l.value ? 'var(--brand)' : 'var(--card-border)',
              boxShadow: level === l.value ? '0 0 0 3px color-mix(in srgb, var(--brand) 18%, transparent)' : undefined,
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="font-semibold text-base" style={{ color: 'var(--text)' }}>
                {l.label}
              </div>
              <div className="text-xs font-mono" style={{ color: 'var(--brand)' }}>
                {formatEther(l.fee)} NOTA
              </div>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {l.description}
            </p>
          </button>
        ))}
      </div>

      <form onSubmit={handleRequest} className="glass-panel p-6 space-y-4 max-w-2xl">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Request Verification
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Selected level:{' '}
            <span className="font-semibold" style={{ color: 'var(--brand)' }}>
              {LEVELS[level].label}
            </span>
            . Fee: <span className="font-mono">{formatEther(fee)} NOTA</span>, approved and paid from your wallet (
            {token.balance === undefined ? '…' : formatTokenExact(token.balance, 'NOTA')}).
          </p>
        </div>

        <div>
          <label className="label-field" htmlFor="vri">
            Resource ID
          </label>
          <input
            id="vri"
            className="input input-mono"
            placeholder="0x...32 bytes"
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
          />
        </div>

        {shortOfFee && (
          <p className="text-xs" style={{ color: '#dc2626' }}>
            The wallet does not hold enough NOTA for this level&apos;s fee.
          </p>
        )}

        <TxNotice tx={approval} />
        <Notice message={message} />

        <button
          type="submit"
          disabled={disabled}
          className="btn-primary text-sm"
          style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          {busy ? 'Submitting…' : 'Submit request'}
        </button>
      </form>
    </div>
  );
}

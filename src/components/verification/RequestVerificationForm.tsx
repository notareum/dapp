'use client';

import { useState } from 'react';
import { NotareumVerificationEngineABI } from '@notareum/sdk';
import { formatEther } from 'viem';
import Notice from '@/components/Notice';
import ResourceCard from '@/components/ResourceCard';
import TxNotice from '@/components/TxNotice';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { useVerificationTarget } from '@/hooks/useVerificationTarget';
import { useWallet } from '@/hooks/useWallet';
import { CONTRACTS } from '@/lib/contracts';
import { formatTokenExact } from '@/lib/format';
import { LEVEL_LABEL } from '@/lib/resources';

// Fees, quorums and thresholds are constants of NotareumVerificationEngine.
const LEVELS = [
  { value: 0, label: 'Basic', fee: 100n * 10n ** 18n, description: 'Community check: 3 attestations, 67% approval.' },
  { value: 1, label: 'Enhanced', fee: 500n * 10n ** 18n, description: 'Higher assurance: 7 attestations, 75% approval.' },
  { value: 2, label: 'Institutional', fee: 2000n * 10n ** 18n, description: 'Enterprise grade: 15 attestations, 75% approval.' },
];

/**
 * Requests social verification of a minted .nota file, identified by its
 * notaId. Any account may request and pay; it need not be the issuer.
 */
export default function RequestVerificationForm() {
  const { address } = useWallet();
  const token = useNotaToken(CONTRACTS.verificationEngine);
  const tx = useTx();
  const { query, setQuery, complete, target, busy: loading, error, refresh } = useVerificationTarget();

  const [level, setLevel] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const fee = LEVELS[level].fee;
  const shortOfFee = token.balance !== undefined && token.balance < fee;
  const record = target?.found.record;

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!record || !target?.verifiable) return;
    tx.reset();
    setSubmitting(true);
    try {
      // The engine pulls the fee with transferFrom, so it needs an allowance first.
      const approved = await ensureAllowance(tx, CONTRACTS.verificationEngine, fee, token.allowance);
      if (!approved) return;
      await tx.send('Request verification', {
        address: CONTRACTS.verificationEngine,
        abi: NotareumVerificationEngineABI,
        functionName: 'requestVerification',
        args: [record.notaId, level],
      });
    } finally {
      token.refetch();
      refresh();
      setSubmitting(false);
    }
  }

  const disabled = submitting || tx.busy || loading || !address || shortOfFee || !target?.verifiable;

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
          <label className="label-field" htmlFor="verify-nota">
            File (notaId or alias)
          </label>
          <input
            id="verify-nota"
            className="input input-mono"
            placeholder="0x… (32 bytes) or alice.nota"
            value={query}
            onChange={(e) => {
              tx.reset();
              setQuery(e.target.value.trim());
            }}
            autoComplete="off"
            spellCheck={false}
          />
          {query && !complete && (
            <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
              Enter the file&apos;s full notaId, or its alias ending in .nota.
            </p>
          )}
        </div>

        {loading && !target && (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Looking the file up on the registry…
          </p>
        )}
        <Notice message={error ? { kind: 'err', text: error } : null} />

        {target && record && (
          <>
            <ResourceCard record={record} resource={target.found.resource} alias={target.found.alias} canonical={target.found.canonical} now={target.found.now} />
            {target.request && (
              <Notice
                message={{
                  kind: 'info',
                  text: `Request #${target.request.requestId} is open at the ${LEVEL_LABEL[target.request.level] ?? 'Basic'} level: ${target.request.approvals} approvals and ${target.request.rejections} rejections so far. It resolves at ${target.request.quorum} attestations.`,
                }}
              />
            )}
            {!target.verifiable && !target.request && target.reason && <Notice message={{ kind: 'info', text: target.reason }} />}
            <button type="button" className="text-xs underline" style={{ color: 'var(--text-muted)' }} disabled={loading} onClick={refresh}>
              {loading ? 'Refreshing…' : 'Refresh from the registry'}
            </button>
          </>
        )}

        {shortOfFee && (
          <p className="text-xs" style={{ color: '#dc2626' }}>
            The wallet does not hold enough NOTA for this level&apos;s fee.
          </p>
        )}

        <TxNotice tx={tx} />

        <button
          type="submit"
          disabled={disabled}
          className="btn-primary text-sm"
          style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          {submitting || tx.busy ? 'Submitting…' : 'Submit request'}
        </button>
      </form>
    </div>
  );
}

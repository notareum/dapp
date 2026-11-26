'use client';

import { useState } from 'react';
import { NotareumVerificationEngineABI } from '@notareum/sdk';
import Notice from '@/components/Notice';
import ResourceCard from '@/components/ResourceCard';
import TxNotice from '@/components/TxNotice';
import { useRebuildNota } from '@/hooks/useRebuildNota';
import { useTx } from '@/hooks/useTx';
import { useVerificationTarget } from '@/hooks/useVerificationTarget';
import { useWallet } from '@/hooks/useWallet';
import { CONTRACTS } from '@/lib/contracts';
import { LEVEL_LABEL } from '@/lib/resources';

/**
 * Lets an active validator approve or reject the open verification request of
 * a minted .nota file, identified by its notaId.
 */
export default function AttestPanel({ onAttested }: { onAttested?: () => void }) {
  const { address } = useWallet();
  const tx = useTx();
  const download = useRebuildNota();
  const { query, setQuery, complete, target, busy: loading, error, refresh } = useVerificationTarget();
  const [submitting, setSubmitting] = useState(false);

  const record = target?.found.record;
  const request = target?.request ?? null;

  async function handleAttest(approved: boolean) {
    if (!record || !request) return;
    tx.reset();
    setSubmitting(true);
    try {
      await tx.send(approved ? 'Approve' : 'Reject', {
        address: CONTRACTS.verificationEngine,
        abi: NotareumVerificationEngineABI,
        functionName: 'submitAttestation',
        args: [record.notaId, approved],
      });
    } finally {
      refresh();
      onAttested?.();
      setSubmitting(false);
    }
  }

  const disabled = submitting || tx.busy || loading || !address || !request;

  return (
    <div className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Submit Attestation
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Approve or reject the open verification request for a file. Each validator can attest once per request, and
          every attestation counts against the daily limit of your tier.
        </p>
      </div>

      <div>
        <label className="label-field" htmlFor="attest-nota">
          File (notaId or alias)
        </label>
        <input
          id="attest-nota"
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
          <ResourceCard
            record={record}
            resource={target.found.resource}
            alias={target.found.alias}
            canonical={target.found.canonical}
            now={target.found.now}
            actions={
              <button type="button" className="btn-secondary text-sm" disabled={download.busy} onClick={() => void download.rebuild(record.notaId)}>
                {download.busy ? 'Rebuilding…' : 'Download the file to review it'}
              </button>
            }
          />
          <Notice message={download.message} />
          <Notice
            message={
              request
                ? {
                    kind: 'info',
                    text: `Request #${request.requestId}, ${LEVEL_LABEL[request.level] ?? 'Basic'} level: ${request.approvals} approvals and ${request.rejections} rejections so far. It resolves at ${request.quorum} attestations.`,
                  }
                : { kind: 'info', text: 'There is no open verification request for this file, so there is nothing to attest to.' }
            }
          />
        </>
      )}

      {target && (
        <button type="button" className="text-xs underline" style={{ color: 'var(--text-muted)' }} disabled={loading} onClick={refresh}>
          {loading ? 'Refreshing…' : 'Refresh from the registry'}
        </button>
      )}

      <TxNotice tx={tx} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleAttest(true)}
          disabled={disabled}
          className="btn-primary text-sm flex-1 justify-center"
          style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          {submitting || tx.busy ? '…' : 'Approve'}
        </button>
        <button
          type="button"
          onClick={() => void handleAttest(false)}
          disabled={disabled}
          className="btn-secondary text-sm flex-1 justify-center"
          style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          Reject
        </button>
      </div>
    </div>
  );
}

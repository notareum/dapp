'use client';

import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import Notice, { type NoticeMessage } from '@/components/Notice';
import { useNotareumFactory } from '@/hooks/useNotareum';
import { isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

/** Lets an active validator approve or reject a pending verification request. */
export default function AttestPanel() {
  const { address } = useWallet();
  const getNtm = useNotareumFactory();

  const [resourceId, setResourceId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  async function handleAttest(approved: boolean) {
    setMessage(null);
    if (!isBytes32(resourceId)) {
      setMessage({ kind: 'err', text: 'Resource ID must be a 32-byte hex string.' });
      return;
    }
    setBusy(true);
    try {
      const ntm = await getNtm();
      const hash = await ntm.verification.submitAttestation(resourceId.trim(), approved);
      setMessage({ kind: 'ok', text: `${approved ? 'Approval' : 'Rejection'} submitted: ${hash.slice(0, 10)}…${hash.slice(-6)}` });
      setResourceId('');
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'Attestation failed.') });
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || !address;

  return (
    <div className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Submit Attestation
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Approve or reject the pending verification request for a resource. Each validator can attest once per request,
          and every attestation counts against the daily limit of your tier.
        </p>
      </div>

      <div>
        <label className="label-field" htmlFor="ari">
          Resource ID
        </label>
        <input
          id="ari"
          className="input input-mono"
          placeholder="0x...32 bytes"
          value={resourceId}
          onChange={(e) => setResourceId(e.target.value)}
        />
      </div>

      <Notice message={message} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => handleAttest(true)}
          disabled={disabled}
          className="btn-primary text-sm flex-1 justify-center"
          style={{ opacity: disabled ? 0.5 : 1 }}
        >
          {busy ? '…' : 'Approve'}
        </button>
        <button
          type="button"
          onClick={() => handleAttest(false)}
          disabled={disabled}
          className="btn-secondary text-sm flex-1 justify-center"
          style={{ opacity: disabled ? 0.5 : 1 }}
        >
          Reject
        </button>
      </div>
    </div>
  );
}

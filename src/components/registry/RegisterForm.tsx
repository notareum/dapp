'use client';

import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { keccak256, toHex } from 'viem';
import Notice, { type NoticeMessage } from '@/components/Notice';
import { useNotareumFactory } from '@/hooks/useNotareum';
import { RESOURCE_CHAINS, RESOURCE_TYPES, isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

const CHAIN_OPTIONS = [...RESOURCE_CHAINS.map((c) => ({ value: c.chainId, label: c.label })), { value: 0, label: 'Non-EVM' }];

/** Submits a new resource to the on-chain registry. */
export default function RegisterForm() {
  const { address } = useWallet();
  const getNtm = useNotareumFactory();

  const [resourceType, setResourceType] = useState(0);
  const [chainId, setChainId] = useState(1);
  const [identifier, setIdentifier] = useState('');
  const [alias, setAlias] = useState('');
  const [proofHash, setProofHash] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!identifier.trim()) {
      setMessage({ kind: 'err', text: 'Identifier is required.' });
      return;
    }
    if (proofHash.trim() && !isBytes32(proofHash)) {
      setMessage({ kind: 'err', text: 'Proof hash must be a 32-byte hex value, or left blank.' });
      return;
    }
    setBusy(true);
    try {
      const ntm = await getNtm();
      const ph = proofHash.trim() ? proofHash.trim() : keccak256(toHex(identifier.trim()));
      const hash = await ntm.registry.registerResource(resourceType, BigInt(chainId), identifier.trim(), ph, alias.trim());
      setMessage({ kind: 'ok', text: `Registration submitted: ${hash.slice(0, 10)}…${hash.slice(-6)}` });
      setIdentifier('');
      setAlias('');
      setProofHash('');
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'Registration failed.') });
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || !address;

  return (
    <form onSubmit={handleRegister} className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Register Resource
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Submit a new resource to the registry.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="rt">
            Type
          </label>
          <select id="rt" className="input" value={resourceType} onChange={(e) => setResourceType(Number(e.target.value))}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-field" htmlFor="ch">
            Chain
          </label>
          <select id="ch" className="input" value={chainId} onChange={(e) => setChainId(Number(e.target.value))}>
            {CHAIN_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label-field" htmlFor="id">
          Identifier
        </label>
        <input
          id="id"
          className="input input-mono"
          placeholder="0x... or CID or tx hash"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </div>

      <div>
        <label className="label-field" htmlFor="al">
          Alias (optional)
        </label>
        <input id="al" className="input" placeholder="alice.nota" value={alias} onChange={(e) => setAlias(e.target.value)} />
      </div>

      <div>
        <label className="label-field" htmlFor="ph">
          Proof hash (optional)
        </label>
        <input
          id="ph"
          className="input input-mono"
          placeholder="0x... (32-byte hex, computed from identifier if blank)"
          value={proofHash}
          onChange={(e) => setProofHash(e.target.value)}
        />
      </div>

      <Notice message={message} />

      <button
        type="submit"
        disabled={disabled}
        className="btn-primary text-sm"
        style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
      >
        {busy ? 'Submitting…' : address ? 'Register resource' : 'Connect wallet'}
      </button>
    </form>
  );
}

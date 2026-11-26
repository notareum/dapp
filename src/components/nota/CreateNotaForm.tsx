'use client';

import { useMemo, useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { NotaFileClient, type CreateNotaOptions } from '@notareum/sdk';
import Notice, { type NoticeMessage } from '@/components/Notice';
import { useEthersSigner } from '@/hooks/useNotareum';
import { RESOURCE_CHAINS, RESOURCE_TYPES } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

/** Builds a .nota file and signs it with the connected wallet. Nothing is sent on-chain. */
export default function CreateNotaForm() {
  const { address } = useWallet();
  const signerProvider = useEthersSigner();
  const nota = useMemo(() => new NotaFileClient(), []);

  const [type, setType] = useState<string>('address');
  const [chainIdx, setChainIdx] = useState(0);
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  // SDK 1.0.0 accepts an `alias` option but does not write it into the file, so
  // this screen only asks for a file name.
  const [fileName, setFileName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [createdJson, setCreatedJson] = useState<string | null>(null);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setCreatedJson(null);
    if (!identifier.trim()) {
      setMessage({ kind: 'err', text: 'Identifier is required.' });
      return;
    }
    if (!signerProvider) {
      setMessage({ kind: 'err', text: 'Wallet not connected.' });
      return;
    }
    setBusy(true);
    try {
      const chain = RESOURCE_CHAINS[chainIdx];
      const opts: CreateNotaOptions = {
        type,
        chainId: chain.chainId,
        chainName: chain.chainName,
        identifier: identifier.trim(),
        name: name || undefined,
        description: description || undefined,
      };
      const signer = await signerProvider.getSigner();
      const signed = await nota.create(opts).sign(signer);
      signed.validate();
      setCreatedJson(signed.serialize());
      setMessage({ kind: 'ok', text: 'Signed .nota file created. Review and download below.' });
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'Failed to sign .nota file.') });
    } finally {
      setBusy(false);
    }
  }

  function handleDownload() {
    if (!createdJson) return;
    const blob = new Blob([createdJson], { type: 'application/vnd.notareum.nota+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = fileName.trim().replace(/\.nota$/i, '').replace(/[^a-zA-Z0-9._-]/g, '-');
    a.download = `${base || identifier.trim().slice(0, 12) || 'resource'}.nota`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const disabled = busy || !address;

  return (
    <form onSubmit={handleCreate} className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Create .nota
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Build and sign a .nota file with your connected wallet. Signing is free and happens off-chain.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="nt">
            Type
          </label>
          <select id="nt" className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-field" htmlFor="nc">
            Chain
          </label>
          <select id="nc" className="input" value={chainIdx} onChange={(e) => setChainIdx(Number(e.target.value))}>
            {RESOURCE_CHAINS.map((c, i) => (
              <option key={c.chainId} value={i}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label-field" htmlFor="ni">
          Identifier
        </label>
        <input
          id="ni"
          className="input input-mono"
          placeholder="0x... or CID"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="nn">
            Name (optional)
          </label>
          <input id="nn" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label-field" htmlFor="na">
            File name (optional)
          </label>
          <input id="na" className="input" placeholder="my-wallet" value={fileName} onChange={(e) => setFileName(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="label-field" htmlFor="nd">
          Description (optional)
        </label>
        <textarea id="nd" className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      <Notice message={message} />

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={disabled}
          className="btn-primary text-sm"
          style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          {busy ? 'Signing…' : 'Sign .nota'}
        </button>
        {createdJson && (
          <button type="button" className="btn-secondary text-sm" onClick={handleDownload}>
            Download
          </button>
        )}
      </div>

      {createdJson && <pre className="text-xs max-h-64 overflow-auto">{createdJson}</pre>}
    </form>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import type { LegacyImport, NotaFile, NotaStanding } from '@notareum/sdk';
import LegacyDraftView from '@/components/nota/LegacyDraftView';
import NotaFileView from '@/components/nota/NotaFileView';
import { notareum } from '@/hooks/useNotareum';
import { useNetworkLabel } from '@/hooks/useNetwork';
import { stashDraft } from '@/lib/notaFile';
import { describeSdkError } from '@/lib/sdkErrors';

type Opened =
  | { kind: 'nota'; fileName: string; bytes: Uint8Array; file: NotaFile; standing: NotaStanding }
  | { kind: 'legacy'; fileName: string; imported: LegacyImport }
  | { kind: 'invalid'; fileName: string; reason: string };

/**
 * Opens a .nota file and shows the state a reader is allowed to show for it.
 *
 * A v1.1 container is read strictly, its identifiers and signature are
 * recomputed, its registry is checked against the one this app trusts, and
 * the registry is asked for the record. A v1.0 JSON document is not a .nota
 * file any more: it is imported as a draft that can be minted.
 */
export default function ImportNotaPanel() {
  const network = useNetworkLabel();
  const router = useRouter();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function open(fileName: string, bytes: Uint8Array) {
    setBusy(true);
    try {
      const { nota } = notareum();
      if (nota.isLegacy(bytes)) {
        setOpened({ kind: 'legacy', fileName, imported: nota.importLegacy(bytes) });
      } else {
        const { file, standing } = await nota.verify(bytes);
        setOpened({ kind: 'nota', fileName, bytes, file, standing });
      }
    } catch (err) {
      setOpened({ kind: 'invalid', fileName, reason: describeSdkError(err, 'The file could not be read.') });
    } finally {
      setBusy(false);
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Allow choosing the same file again.
    e.target.value = '';
    if (!file) return;
    setOpened(null);
    await open(file.name, new Uint8Array(await file.arrayBuffer()));
  }

  function continueToMint(imported: LegacyImport, fileName: string) {
    const { content, metadata } = imported.draft;
    stashDraft({
      type: content.type,
      chainName: content.chain.name,
      chainId: content.chain.chainId,
      network: content.chain.network,
      identifier: content.resource.identifier,
      name: content.resource.name,
      alias: content.resource.alias,
      description: content.resource.description,
      issuerName: content.issuer.name,
      issuerEntityType: content.issuer.entityType,
      metadata: metadata ? new TextDecoder().decode(metadata) : '',
      source: `Filled in from the v1.0 document ${fileName}.`,
    });
    router.push('/nota');
  }

  return (
    <div className="glass-panel p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Open a .nota file
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          The file is read in your browser and is not uploaded anywhere. It is then checked against the registry on{' '}
          {network}.
        </p>
      </div>

      <div>
        <input ref={fileInputRef} type="file" accept=".nota,application/vnd.notareum.nota,application/json" className="hidden" onChange={handleImport} />
        <button
          type="button"
          className="btn-secondary btn-secondary-fill-hover text-sm w-full justify-center"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          {busy ? 'Reading…' : 'Choose a .nota file'}
        </button>
      </div>

      {!opened && !busy && (
        <div
          className="text-xs rounded-lg p-6 text-center"
          style={{ background: 'var(--bg)', border: '1px dashed var(--border)', color: 'var(--text-muted)' }}
        >
          No file selected.
        </div>
      )}

      {opened?.kind === 'invalid' && (
        <div className="rounded-lg px-4 py-3" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#dc2626' }} role="alert">
          <div className="text-sm font-semibold">Invalid. This file was refused.</div>
          <div className="text-xs mt-1 font-mono break-all">{opened.fileName}</div>
          <p className="text-xs mt-2">{opened.reason}</p>
          <p className="text-xs mt-2">
            Nothing from the file is shown, because a file that fails these checks cannot be trusted to say what it
            appears to say.
          </p>
        </div>
      )}

      {opened?.kind === 'legacy' && <LegacyDraftView fileName={opened.fileName} imported={opened.imported} onContinue={continueToMint} />}

      {opened?.kind === 'nota' && (
        <NotaFileView
          fileName={opened.fileName}
          file={opened.file}
          standing={opened.standing}
          busy={busy}
          onRecheck={() => void open(opened.fileName, opened.bytes)}
        />
      )}
    </div>
  );
}

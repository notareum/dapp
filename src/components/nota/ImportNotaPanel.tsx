'use client';

import { useMemo, useRef, useState } from 'react';
import { NotaFileClient } from '@notareum/sdk';

interface Imported {
  fileName: string;
  valid: boolean;
  parsed: unknown;
}

/**
 * Reads a .nota file from disk, parses it and reports whether it is well-formed.
 *
 * The SDK's `isValid` is a structural check only: it does not recover the
 * signer from the signature or consult the registry, and the copy says so.
 */
export default function ImportNotaPanel() {
  const nota = useMemo(() => new NotaFileClient(), []);
  const [imported, setImported] = useState<Imported | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    try {
      const parsed = nota.parse(raw);
      setImported({ fileName: file.name, parsed, valid: nota.isValid(parsed) });
    } catch (err) {
      setImported({ fileName: file.name, parsed: { error: (err as Error).message }, valid: false });
    }
    // Allow choosing the same file again.
    e.target.value = '';
  }

  return (
    <div className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Import &amp; Verify
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Upload a .nota file to inspect its contents and check that it is well-formed. The file is read in your
          browser and is not uploaded anywhere.
        </p>
      </div>

      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".nota,application/json,application/vnd.notareum.nota+json"
          className="hidden"
          onChange={handleImport}
        />
        <button
          type="button"
          className="btn-secondary btn-secondary-fill-hover text-sm w-full justify-center"
          onClick={() => fileInputRef.current?.click()}
        >
          Upload .nota file
        </button>
      </div>

      {imported ? (
        <div className="space-y-3">
          <div
            className="rounded-lg px-3 py-2 text-xs flex items-center gap-2"
            style={{
              background: imported.valid ? 'rgba(5, 150, 105, 0.12)' : 'rgba(220, 38, 38, 0.12)',
              color: imported.valid ? '#059669' : '#dc2626',
            }}
          >
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: 'currentColor' }} />
            <span className="font-mono truncate">{imported.fileName}</span>
            <span>{imported.valid ? 'is well-formed' : 'is not a well-formed .nota file'}</span>
          </div>
          {imported.valid && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              This confirms the file has every required field in the right shape. It does not yet check the signature
              against the issuer or look the resource up in the registry, so treat the contents as unverified.
            </p>
          )}
          <pre className="text-xs max-h-96 overflow-auto">{JSON.stringify(imported.parsed, null, 2)}</pre>
        </div>
      ) : (
        <div
          className="text-xs rounded-lg p-6 text-center"
          style={{ background: 'var(--bg)', border: '1px dashed var(--border)', color: 'var(--text-muted)' }}
        >
          No file selected.
        </div>
      )}
    </div>
  );
}

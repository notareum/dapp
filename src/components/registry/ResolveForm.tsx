'use client';

import Link from 'next/link';
import { useState } from 'react';
import { NotaStatus } from '@notareum/sdk';
import Notice from '@/components/Notice';
import ResourceCard from '@/components/ResourceCard';
import { useRebuildNota } from '@/hooks/useRebuildNota';
import { useRegistryLookup } from '@/hooks/useRegistryLookup';

/** Looks a minted file up by notaId, alias or resource ID and shows its registry record. */
export default function ResolveForm() {
  const { lookup, result, busy, error } = useRegistryLookup();
  const download = useRebuildNota();
  const [query, setQuery] = useState('');

  return (
    <div className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Look up a file
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Enter a notaId, an alias such as <span className="font-mono">alice.nota</span>, or a resource ID.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(query);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          className="input input-mono flex-1"
          placeholder="0x… or alice.nota"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="btn-secondary text-sm justify-center" disabled={busy}>
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>

      <Notice message={error ? { kind: 'err', text: error } : null} />

      {result ? (
        <>
          {result.via === 'resourceId' && (
            <Notice
              message={{
                kind: 'info',
                text: result.canonical
                  ? 'That is a resource ID. Showing the canonical file for the resource.'
                  : 'That is a resource ID. The resource has no verified file, so this is your own file for it.',
              }}
            />
          )}
          <ResourceCard
            record={result.record}
            resource={result.resource}
            alias={result.alias}
            canonical={result.canonical}
            now={result.now}
            actions={
              <>
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  disabled={download.busy}
                  onClick={() => void download.rebuild(result.record.notaId)}
                >
                  {download.busy ? 'Rebuilding…' : 'Download .nota'}
                </button>
                {result.record.status === NotaStatus.REGISTERED && (
                  <Link href={`/verification/#${result.record.notaId}`} className="btn-secondary text-sm">
                    Request verification
                  </Link>
                )}
              </>
            }
          />
          <Notice message={download.message} />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            The download is rebuilt from the registry&apos;s NotaMinted event and is identical, byte for byte, to the
            file the issuer received.
          </p>
        </>
      ) : (
        !error && (
          <div
            className="text-xs rounded-lg p-6 text-center"
            style={{ background: 'var(--bg)', border: '1px dashed var(--border)', color: 'var(--text-muted)' }}
          >
            Enter a notaId, alias or resource ID to fetch the record.
          </div>
        )
      )}
    </div>
  );
}

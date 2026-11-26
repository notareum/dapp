'use client';

import { useState } from 'react';
import Notice from '@/components/Notice';
import ResourceCard from '@/components/ResourceCard';
import { useResolveResource } from '@/hooks/useResolveResource';

/** Looks up a registry record by resource ID or alias and shows it. */
export default function ResolveForm() {
  const { resolve, result, busy, error } = useResolveResource();
  const [query, setQuery] = useState('');

  return (
    <div className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Resolve
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Look up a resource by ID (bytes32) or alias.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void resolve(query);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          className="input input-mono flex-1"
          placeholder="0x... or alice.nota"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn-secondary text-sm justify-center" disabled={busy}>
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>

      <Notice message={error ? { kind: 'err', text: error } : null} />

      {result ? (
        <ResourceCard {...result} />
      ) : (
        !error && (
          <div
            className="text-xs rounded-lg p-6 text-center"
            style={{ background: 'var(--bg)', border: '1px dashed var(--border)', color: 'var(--text-muted)' }}
          >
            Enter a resource ID or alias to fetch its record.
          </div>
        )
      )}
    </div>
  );
}

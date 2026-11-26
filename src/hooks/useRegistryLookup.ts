'use client';

import { useCallback, useState } from 'react';
import type { NotaRecord, ResourceRecord } from '@notareum/sdk';
import { notareum } from './useNotareum';
import { useWallet } from './useWallet';
import { ZERO_HASH, isAlias, isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

export interface RegistryLookup {
  /** How the query was understood. */
  via: 'notaId' | 'alias' | 'resourceId';
  record: NotaRecord;
  resource: ResourceRecord | null;
  /** True when the file is the canonical file for its resource. */
  canonical: boolean;
  /** The alias the query was, when it was one. */
  alias?: string;
  /** The registry chain's time in seconds, to tell whether the file has expired. */
  now: number;
}

/**
 * Looks a minted .nota file up on the registry: by its `notaId`, by an alias,
 * or by a `resourceId`. A resource can have many files, so a `resourceId`
 * leads to its canonical (socially verified) file, or failing that to the
 * connected wallet's own file for the resource.
 */
export async function lookupNota(query: string, account?: string): Promise<RegistryLookup> {
  const { registry } = notareum();
  const q = query.trim();
  let via: RegistryLookup['via'];
  let notaId: string;

  if (isAlias(q)) {
    via = 'alias';
    notaId = await registry.resolveAlias(q);
    if (notaId === ZERO_HASH) throw new Error(`No file is registered under the alias "${q}".`);
  } else if (isBytes32(q)) {
    const id = q.toLowerCase();
    if ((await registry.getNota(id)) !== null) {
      via = 'notaId';
      notaId = id;
    } else {
      const resource = await registry.getResource(id);
      if (resource === null) throw new Error('Nothing on the registry has that ID.');
      via = 'resourceId';
      notaId = resource.canonical;
      if (notaId === ZERO_HASH && account) notaId = await registry.headOf(id, account);
      if (notaId === ZERO_HASH) {
        throw new Error(
          'That is a resource ID. Files have been minted for this resource, but none is socially verified, so no single file speaks for it. Look a file up by its notaId or alias.',
        );
      }
    }
  } else {
    throw new Error('Enter a 32-byte notaId or resource ID (0x…), or an alias ending in .nota.');
  }

  const record = await registry.getNota(notaId);
  if (record === null) throw new Error('The registry has no file with that notaId.');
  const [resource, canonical, now] = await Promise.all([
    registry.getResource(record.resourceId),
    registry.canonicalOf(record.resourceId),
    registry.chainTime(),
  ]);
  return { via, record, resource, canonical: canonical === record.notaId, alias: via === 'alias' ? q : undefined, now };
}

/** `lookupNota` with loading and error state, for a search box. */
export function useRegistryLookup() {
  const { address } = useWallet();
  const [result, setResult] = useState<RegistryLookup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback(
    async (query: string): Promise<RegistryLookup | null> => {
      setError(null);
      setResult(null);
      if (!query.trim()) return null;
      setBusy(true);
      try {
        const found = await lookupNota(query, address);
        setResult(found);
        return found;
      } catch (err) {
        setError(describeSdkError(err, 'The registry could not be read.'));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [address],
  );

  const clear = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { lookup, clear, result, busy, error };
}

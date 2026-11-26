'use client';

import { useCallback, useState } from 'react';
import { useNotareumFactory } from './useNotareum';
import { isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

export interface ResolvedResource {
  resourceId: string;
  resourceType: number;
  chainId: number;
  identifier: string;
  alias: string;
  verificationStatus: number;
  owner: string;
}

const ZERO_ID = `0x${'0'.repeat(64)}`;
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`;

/** Looks a resource up in the registry by its 32-byte ID or by alias. */
export function useResolveResource() {
  const getNtm = useNotareumFactory();
  const [result, setResult] = useState<ResolvedResource | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolve = useCallback(
    async (query: string) => {
      const q = query.trim();
      setError(null);
      setResult(null);
      if (!q) return;
      setBusy(true);
      try {
        const ntm = await getNtm();
        let resourceId = q;
        if (!isBytes32(q)) {
          resourceId = await ntm.registry.resolveAlias(q);
          if (!resourceId || resourceId === ZERO_ID) {
            setError(`No resource is registered under the alias "${q}".`);
            return;
          }
        }
        const r = await ntm.registry.getResource(resourceId);
        if (!r.owner || r.owner === ZERO_ADDRESS) {
          setError('No resource is registered with that ID.');
          return;
        }
        setResult({
          resourceId,
          resourceType: r.resourceType,
          chainId: Number(r.chainId),
          identifier: r.identifier,
          alias: r.alias,
          verificationStatus: r.verificationStatus,
          owner: r.owner,
        });
      } catch (err) {
        setError(describeSdkError(err, 'Not found.'));
      } finally {
        setBusy(false);
      }
    },
    [getNtm],
  );

  return { resolve, result, busy, error };
}

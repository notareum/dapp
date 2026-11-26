'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { NotaStatus } from '@notareum/sdk';
import { notareum } from './useNotareum';
import { lookupNota, type RegistryLookup } from './useRegistryLookup';
import { useWallet } from './useWallet';
import { STATUS_LABEL, isAlias, isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';

/** Attestations a request needs before it resolves, by level (constants of NotareumVerificationEngine). */
export const QUORUM: Record<number, number> = { 0: 3, 1: 7, 2: 15 };

export interface OpenRequest {
  requestId: bigint;
  level: number;
  approvals: bigint;
  rejections: bigint;
  quorum: number;
}

export interface VerificationTarget {
  found: RegistryLookup;
  /** The file's open social verification request, or `null`. */
  request: OpenRequest | null;
  /** True when a request may be opened for the file now. */
  verifiable: boolean;
  /** Why a request cannot be opened, when it cannot. */
  reason: string | null;
}

async function loadTarget(query: string, account?: string): Promise<VerificationTarget> {
  const { registry, verification } = notareum();
  const found = await lookupNota(query, account);
  const { record } = found;

  const counts = await verification.getAttestations(record.notaId);
  let request: OpenRequest | null = null;
  if (counts.requestId > 0n) {
    const details = await verification.getVerificationRequest(counts.requestId);
    const level = details?.level ?? 0;
    request = {
      requestId: counts.requestId,
      level,
      approvals: counts.approvals,
      rejections: counts.rejections,
      quorum: QUORUM[level] ?? QUORUM[0],
    };
  }

  const verifiable = await registry.isVerifiable(record.notaId);
  let reason: string | null = null;
  if (!verifiable) {
    const expired = record.expiresAt !== 0 && found.now > record.expiresAt;
    if (record.status === NotaStatus.PENDING) {
      reason = 'A verification request is already open for this file.';
    } else if (record.status === NotaStatus.VERIFIED) {
      reason = 'This file is already socially verified.';
    } else if (record.status !== NotaStatus.REGISTERED) {
      reason = `Only a registered file can be submitted. This one is ${(STATUS_LABEL[record.status] ?? 'in another state').toLowerCase()}.`;
    } else if (expired) {
      reason = 'This file has expired, so it can no longer be verified.';
    } else if ((await registry.headOf(record.resourceId, record.issuer)) !== record.notaId) {
      reason = "This is not the issuer's current file for the resource.";
    } else if (await registry.canonicalHeldByOther(record.notaId)) {
      reason =
        'Another issuer already holds the verified file for this resource. An issuer who disputes that files a content report instead of a second request.';
    } else {
      reason = 'The registry reports that this file cannot be submitted for verification.';
    }
  }
  return { found, request, verifiable, reason };
}

/**
 * The file a verification screen is about: typed or pasted as a notaId or an
 * alias, looked up as soon as it is complete, together with its open request
 * and whether a new request can be opened.
 *
 * A notaId in the page's URL fragment (`/verification/#0x…`) is picked up on
 * load, which is how the mint and search screens link here.
 */
export function useVerificationTarget() {
  const { address } = useWallet();
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<VerificationTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const fromFragment = () => {
      const fragment = window.location.hash.slice(1);
      if (isBytes32(fragment) || isAlias(fragment)) setQuery(fragment);
    };
    fromFragment();
    // A link to another file on the same page changes only the fragment.
    window.addEventListener('hashchange', fromFragment);
    return () => window.removeEventListener('hashchange', fromFragment);
  }, []);

  const load = useCallback(
    async (q: string) => {
      const run = ++latest.current;
      setError(null);
      setBusy(true);
      try {
        const loaded = await loadTarget(q, address);
        if (run === latest.current) setTarget(loaded);
      } catch (err) {
        if (run === latest.current) {
          setTarget(null);
          setError(describeSdkError(err, 'The registry could not be read.'));
        }
      } finally {
        if (run === latest.current) setBusy(false);
      }
    },
    [address],
  );

  const complete = isBytes32(query) || isAlias(query);
  useEffect(() => {
    if (complete) {
      void load(query);
    } else {
      latest.current++;
      setTarget(null);
      setError(null);
      setBusy(false);
    }
  }, [complete, query, load]);

  const refresh = useCallback(() => {
    if (complete) void load(query);
  }, [complete, query, load]);

  return { query, setQuery, complete, target, busy, error, refresh };
}

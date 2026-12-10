'use client';

import type { MintedNota, NotaFile, NotaRecord, ResourceRecord } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { notareum } from './useNotareum';
import { CHAIN, CONTRACTS, DEPLOY_BLOCK } from '@/lib/contracts';
import { quorumFor } from '@/lib/verification';

/** The request a review is about, open or resolved. */
export interface ReviewRequest {
  requestId: bigint;
  level: number;
  requester: string;
  /** The fee the requester deposited, in NOTA wei. */
  fee: bigint;
  approvals: number;
  rejections: number;
  quorum: number;
  resolved: boolean;
}

export interface ReviewTarget {
  record: NotaRecord;
  resource: ResourceRecord | null;
  /**
   * The file's open request. Once the request this review was opened for has
   * resolved, that request, so its outcome can be shown. `null` when the file
   * has neither.
   */
  request: ReviewRequest | null;
  /** True when another issuer's file already holds the resource's canonical slot. */
  slotTaken: boolean;
  /** The registry chain's time in seconds. */
  now: number;
}

/**
 * What a validator is asked to attest to: the file's registry record and the
 * request with its votes so far.
 *
 * @param requestId The request the queue listed for the file, when the review was opened from the queue.
 */
export function useReviewTarget(notaId: string, requestId?: bigint) {
  // The engine drops the link from a file to its request when the request
  // resolves, so the ID is remembered here to show how the request ended.
  const known = useRef<bigint | undefined>(requestId);

  return useQuery<ReviewTarget>({
    queryKey: ['review-target', CHAIN.id, CONTRACTS.verificationEngine, CONTRACTS.notaRegistry, notaId],
    retry: false,
    // Other validators' votes show up without a reload.
    refetchInterval: 30_000,
    queryFn: async () => {
      const { registry, verification } = notareum();
      const record = await registry.getNota(notaId);
      if (record === null) throw new Error('The registry has no file with that notaId.');
      const [resource, counts, slotTaken, now] = await Promise.all([
        registry.getResource(record.resourceId),
        verification.getAttestations(notaId),
        registry.canonicalHeldByOther(notaId),
        registry.chainTime(),
      ]);

      if (counts.requestId > 0n) known.current = counts.requestId;
      const details = known.current ? await verification.getVerificationRequest(known.current) : null;
      const request: ReviewRequest | null =
        details && details.notaId === notaId
          ? {
              requestId: details.requestId,
              level: details.level,
              requester: details.requester,
              fee: details.feeDeposited,
              approvals: Number(details.approvals),
              rejections: Number(details.rejections),
              quorum: quorumFor(details.level),
              resolved: details.resolved,
            }
          : null;

      return { record, resource, request, slotTaken, now };
    },
  });
}

export interface ReviewFile {
  /** The container, byte-identical to the file the issuer's SDK wrote. */
  bytes: Uint8Array;
  file: NotaFile;
}

/**
 * The file under review, rebuilt from its `NotaMinted` event and read by the
 * strict reader. This is the reconstruction the protocol asks a validator to
 * make before attesting (v1.1, "What Validators Check").
 */
export function useReviewFile(notaId: string) {
  return useQuery<ReviewFile>({
    queryKey: ['review-file', CHAIN.id, CONTRACTS.notaRegistry, notaId],
    retry: false,
    // A minted file's content never changes.
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const { registry, nota } = notareum();
      const bytes = await registry.reconstruct(notaId, { fromBlock: DEPLOY_BLOCK });
      return { bytes, file: await nota.open(bytes) };
    },
  });
}

/**
 * Every file minted for a resource, newest first: anyone can mint a file about
 * a resource, and a reviewer should know when several issuers have. Read from
 * event logs, so an RPC endpoint with a short log range may not answer.
 */
export function useResourceFiles(resourceId: string | undefined) {
  return useQuery<MintedNota[]>({
    queryKey: ['resource-files', CHAIN.id, CONTRACTS.notaRegistry, resourceId],
    enabled: !!resourceId,
    retry: false,
    staleTime: 60_000,
    queryFn: () => notareum().registry.listMinted({ resourceId, fromBlock: DEPLOY_BLOCK }),
  });
}

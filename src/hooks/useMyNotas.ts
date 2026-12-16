'use client';

import type { MintedNota, NotaRecord } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { notareum } from './useNotareum';
import { useWallet } from './useWallet';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import { listMinted } from '@/lib/registryLogs';

export interface MyNota {
  /** The file's content as its NotaMinted event carries it. */
  minted: MintedNota;
  /** The registry's current record of the file. */
  record: NotaRecord;
}

export interface MyNotas {
  items: MyNota[];
  /** The registry chain's time in seconds. */
  now: number;
  /** True when older files may be missing: older blocks could not be searched, or there are too many files. */
  partial: boolean;
}

/** How many files get their current status read. */
const LIMIT = 50;

/**
 * The files the connected wallet has minted, newest first.
 *
 * `NotaMinted` indexes the issuer, so the list is read straight from the
 * node's logs, from the newest block back to the registry's deployment or as
 * far as the RPC endpoint serves. There is no indexer behind this.
 */
export function useMyNotas() {
  const { address } = useWallet();
  const deployed = isDeployed(CONTRACTS.notaRegistry);

  return useQuery<MyNotas>({
    queryKey: ['my-notas', CHAIN.id, CONTRACTS.notaRegistry, address],
    enabled: deployed && !!address,
    retry: false,
    queryFn: async () => {
      const { registry } = notareum();
      const { items: minted, partial } = await listMinted({ issuer: address });
      const [records, now] = await Promise.all([
        Promise.all(minted.slice(0, LIMIT).map((m) => registry.getNota(m.notaId))),
        registry.chainTime(),
      ]);
      const items: MyNota[] = [];
      records.forEach((record, i) => {
        if (record) items.push({ minted: minted[i], record });
      });
      return { items, now, partial: partial || minted.length > LIMIT };
    },
  });
}

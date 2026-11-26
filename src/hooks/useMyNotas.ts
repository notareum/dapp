'use client';

import type { MintedNota, NotaRecord } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { useConfig } from 'wagmi';
import { getPublicClient } from 'wagmi/actions';
import { notareum } from './useNotareum';
import { useWallet } from './useWallet';
import { CHAIN, CONTRACTS, DEPLOY_BLOCK, isDeployed } from '@/lib/contracts';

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
  /** True when only recent blocks could be searched, so older files may be missing. */
  partial: boolean;
}

/** Fallback search depth when the RPC endpoint refuses the full range. */
export const MY_NOTAS_WINDOW_BLOCKS = 5000n;

/** How many files get their current status read. */
const LIMIT = 50;

/**
 * The files the connected wallet has minted, newest first.
 *
 * `NotaMinted` indexes the issuer, so the list is read straight from the
 * node's logs from the registry's deployment block. An endpoint that refuses
 * that range is asked for the most recent blocks instead, and the result is
 * marked partial. There is no indexer behind this.
 */
export function useMyNotas() {
  const config = useConfig();
  const { address } = useWallet();
  const deployed = isDeployed(CONTRACTS.notaRegistry);

  return useQuery<MyNotas>({
    queryKey: ['my-notas', CHAIN.id, CONTRACTS.notaRegistry, address],
    enabled: deployed && !!address,
    retry: false,
    queryFn: async () => {
      const { registry } = notareum();
      let minted: MintedNota[];
      let partial = false;
      try {
        minted = await registry.listMinted({ issuer: address, fromBlock: DEPLOY_BLOCK });
      } catch {
        const client = getPublicClient(config, { chainId: CHAIN.id });
        if (!client) throw new Error('No connection to the network.');
        const latest = await client.getBlockNumber();
        const fromBlock = latest > MY_NOTAS_WINDOW_BLOCKS ? latest - MY_NOTAS_WINDOW_BLOCKS : 0n;
        minted = await registry.listMinted({ issuer: address, fromBlock, toBlock: latest });
        partial = fromBlock > DEPLOY_BLOCK;
      }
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

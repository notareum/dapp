'use client';

import { NotareumVeNOTAABI } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { useConfig } from 'wagmi';
import { useWallet } from './useWallet';
import { readContract, readContracts } from 'wagmi/actions';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';

/** One veNOTA lock. Each lock is an NFT; `tokenId` identifies it. */
export interface VeLock {
  tokenId: bigint;
  amount: bigint;
  lockStart: bigint;
  lockEnd: bigint;
  /** Current voting power, as reported by the contract. Zero once expired. */
  votingPower: bigint;
}

export interface VeNotaState {
  locks: VeLock[];
  /** Sum of the wallet's voting power across its locks. */
  myPower: bigint;
  /** Voting power across every lock in the contract. */
  totalPower: bigint;
  /** Number of locks in the contract. */
  totalLocks: bigint;
}

const veNota = { address: CONTRACTS.veNota, abi: NotareumVeNOTAABI, chainId: CHAIN.id } as const;

/**
 * Enumerates the connected wallet's locks (ERC721Enumerable) and reads the
 * contract totals. Runs as one query so a single refetch refreshes everything.
 */
export function useLocks() {
  const { address } = useWallet();
  const config = useConfig();
  const deployed = isDeployed(CONTRACTS.veNota, CONTRACTS.notaToken);

  const query = useQuery<VeNotaState>({
    queryKey: ['venota', CHAIN.id, CONTRACTS.veNota, address ?? null],
    enabled: deployed,
    queryFn: async () => {
      const [totalPower, totalLocks] = await Promise.all([
        readContract(config, { ...veNota, functionName: 'totalVotingPower' }),
        readContract(config, { ...veNota, functionName: 'totalSupply' }),
      ]);
      if (!address) return { locks: [], myPower: 0n, totalPower, totalLocks };

      const count = Number(await readContract(config, { ...veNota, functionName: 'balanceOf', args: [address] }));
      if (count === 0) return { locks: [], myPower: 0n, totalPower, totalLocks };

      const ids = await readContracts(config, {
        allowFailure: false,
        contracts: Array.from({ length: count }, (_, i) => ({
          ...veNota,
          functionName: 'tokenOfOwnerByIndex' as const,
          args: [address, BigInt(i)] as const,
        })),
      });

      const [infos, powers] = await Promise.all([
        readContracts(config, {
          allowFailure: false,
          contracts: ids.map((id) => ({ ...veNota, functionName: 'lockInfo' as const, args: [id] as const })),
        }),
        readContracts(config, {
          allowFailure: false,
          contracts: ids.map((id) => ({ ...veNota, functionName: 'votingPower' as const, args: [id] as const })),
        }),
      ]);

      const locks: VeLock[] = ids.map((tokenId, i) => {
        const [amount, lockStart, lockEnd] = infos[i] as readonly [bigint, bigint, bigint];
        return { tokenId: tokenId as bigint, amount, lockStart, lockEnd, votingPower: powers[i] as bigint };
      });
      locks.sort((a, b) => (a.lockEnd < b.lockEnd ? -1 : a.lockEnd > b.lockEnd ? 1 : 0));

      return {
        locks,
        myPower: locks.reduce((sum, l) => sum + l.votingPower, 0n),
        totalPower,
        totalLocks,
      };
    },
  });

  return {
    deployed,
    isLoading: query.isLoading,
    isError: query.isError,
    data: query.data,
    refetch: () => {
      void query.refetch();
    },
  };
}

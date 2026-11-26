'use client';

import { NotareumNOTATokenABI } from '@notareum/sdk';
import { zeroAddress, type Address } from 'viem';
import { useReadContracts } from 'wagmi';
import { useWallet } from './useWallet';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import type { UseTx } from './useTx';

/**
 * The connected wallet's NOTA balance and, when a spender is given, how much
 * that spender is approved to pull.
 */
export function useNotaToken(spender?: Address) {
  const { address } = useWallet();
  const deployed = isDeployed(CONTRACTS.notaToken);
  const owner = address ?? zeroAddress;

  const { data, refetch, isLoading } = useReadContracts({
    allowFailure: true,
    contracts: [
      { address: CONTRACTS.notaToken, abi: NotareumNOTATokenABI, functionName: 'balanceOf', args: [owner], chainId: CHAIN.id },
      {
        address: CONTRACTS.notaToken,
        abi: NotareumNOTATokenABI,
        functionName: 'allowance',
        args: [owner, spender ?? zeroAddress],
        chainId: CHAIN.id,
      },
    ],
    query: { enabled: deployed && !!address },
  });

  return {
    deployed,
    isLoading,
    balance: data?.[0]?.status === 'success' ? (data[0].result as bigint) : undefined,
    allowance: spender && data?.[1]?.status === 'success' ? (data[1].result as bigint) : undefined,
    refetch: () => {
      void refetch();
    },
  };
}

/**
 * Approves `spender` for `amount` NOTA when the current allowance is short.
 * Resolves `true` when the allowance is enough to continue.
 */
export async function ensureAllowance(
  tx: UseTx,
  spender: Address,
  amount: bigint,
  allowance: bigint | undefined,
): Promise<boolean> {
  if (allowance !== undefined && allowance >= amount) return true;
  const receipt = await tx.send('Approve NOTA', {
    address: CONTRACTS.notaToken,
    abi: NotareumNOTATokenABI,
    functionName: 'approve',
    args: [spender, amount],
  });
  return receipt !== null;
}

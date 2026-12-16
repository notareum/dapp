'use client';

import { NotareumVerificationEngineABI } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { useConfig } from 'wagmi';
import { getPublicClient } from 'wagmi/actions';
import { useWallet } from './useWallet';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import { scanLogs } from '@/lib/logs';

export interface MyAttestations {
  /** The connected wallet's votes, by request ID: `true` for an approval, `false` for a rejection. */
  votes: Record<string, boolean>;
  /** True when only recent blocks could be searched, so older votes may be missing. */
  partial: boolean;
}

const NONE: MyAttestations = { votes: {}, partial: false };

/**
 * The attestations the connected wallet has submitted.
 *
 * The engine does not expose whether an account has voted on a request, but
 * `AttestationSubmitted` indexes the validator, so the votes are read from the
 * node's logs, and the result is marked partial when the RPC endpoint does not
 * serve all of them. The engine itself still refuses a second vote, whatever
 * this list says.
 */
export function useMyAttestations() {
  const config = useConfig();
  const { address } = useWallet();
  const deployed = isDeployed(CONTRACTS.verificationEngine);

  const query = useQuery<MyAttestations>({
    queryKey: ['my-attestations', CHAIN.id, CONTRACTS.verificationEngine, address],
    enabled: deployed && !!address,
    retry: false,
    queryFn: async () => {
      const client = getPublicClient(config, { chainId: CHAIN.id });
      if (!client || !address) return NONE;
      const { items: logs, partial } = await scanLogs(await client.getBlockNumber(), (fromBlock, toBlock) =>
        client.getContractEvents({
          address: CONTRACTS.verificationEngine,
          abi: NotareumVerificationEngineABI,
          eventName: 'AttestationSubmitted',
          args: { validator: address },
          fromBlock,
          toBlock,
        }),
      );

      const votes: Record<string, boolean> = {};
      for (const log of logs) {
        const { requestId, approved } = log.args as { requestId?: bigint; approved?: boolean };
        if (requestId !== undefined && approved !== undefined) votes[requestId.toString()] = approved;
      }
      return { votes, partial };
    },
  });

  return { ...query, data: address ? query.data : undefined };
}

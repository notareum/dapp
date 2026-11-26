'use client';

import { NotareumValidatorStakingABI, NotareumVeNOTAABI } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { useConfig } from 'wagmi';
import { getPublicClient } from 'wagmi/actions';
import { CHAIN, CONTRACTS, DEPLOY_BLOCK, isDeployed } from '@/lib/contracts';

export interface ActivityItem {
  key: string;
  blockNumber: bigint;
  txHash: string;
  /** What happened, e.g. "Staked". */
  action: string;
  /** The wallet involved, when the event names one. */
  account?: string;
  /** NOTA amount in wei, when the event carries one. */
  amount?: bigint;
}

/** How far back to read logs. Public RPC endpoints reject wide ranges. */
const WINDOW_BLOCKS = 5000n;

const STAKING_EVENTS: Record<string, string> = {
  Staked: 'Staked',
  UnstakeRequested: 'Requested unstake',
  UnstakeCompleted: 'Withdrew stake',
  RewardsClaimed: 'Claimed rewards',
  ValidatorSlashed: 'Validator slashed',
};

const VENOTA_EVENTS: Record<string, string> = {
  LockCreated: 'Created lock',
  LockAmountIncreased: 'Added to lock',
  LockExtended: 'Extended lock',
  Withdrawn: 'Withdrew lock',
};

/**
 * Recent staking and veNOTA events, read straight from the node's logs for the
 * last few thousand blocks. No indexer involved, so it is a short window, not a
 * full history.
 */
export function useRecentActivity(limit = 12) {
  const config = useConfig();
  const stakingDeployed = isDeployed(CONTRACTS.validatorStaking);
  const veDeployed = isDeployed(CONTRACTS.veNota);

  return useQuery<ActivityItem[]>({
    queryKey: ['recent-activity', CHAIN.id, CONTRACTS.validatorStaking, CONTRACTS.veNota, limit],
    enabled: stakingDeployed || veDeployed,
    retry: false,
    queryFn: async () => {
      const client = getPublicClient(config, { chainId: CHAIN.id });
      if (!client) return [];
      const latest = await client.getBlockNumber();
      const windowStart = latest > WINDOW_BLOCKS ? latest - WINDOW_BLOCKS : 0n;
      const fromBlock = windowStart > DEPLOY_BLOCK ? windowStart : DEPLOY_BLOCK;

      const [stakingLogs, veLogs] = await Promise.all([
        stakingDeployed
          ? client.getContractEvents({ address: CONTRACTS.validatorStaking, abi: NotareumValidatorStakingABI, fromBlock, toBlock: latest })
          : Promise.resolve([]),
        veDeployed
          ? client.getContractEvents({ address: CONTRACTS.veNota, abi: NotareumVeNOTAABI, fromBlock, toBlock: latest })
          : Promise.resolve([]),
      ]);

      const items: ActivityItem[] = [];
      for (const log of stakingLogs) {
        const action = STAKING_EVENTS[log.eventName];
        if (!action) continue;
        const args = log.args as { validator?: string; amount?: bigint; slashedAmount?: bigint };
        items.push({
          key: `${log.transactionHash}-${log.logIndex}`,
          blockNumber: log.blockNumber ?? 0n,
          txHash: log.transactionHash ?? '',
          action,
          account: args.validator,
          amount: args.amount ?? args.slashedAmount,
        });
      }
      for (const log of veLogs) {
        const action = VENOTA_EVENTS[log.eventName];
        if (!action) continue;
        const args = log.args as { owner?: string; amount?: bigint; addedAmount?: bigint; tokenId?: bigint };
        items.push({
          key: `${log.transactionHash}-${log.logIndex}`,
          blockNumber: log.blockNumber ?? 0n,
          txHash: log.transactionHash ?? '',
          action: args.tokenId !== undefined ? `${action} #${args.tokenId}` : action,
          account: args.owner,
          amount: args.amount ?? args.addedAmount,
        });
      }

      items.sort((a, b) => (a.blockNumber === b.blockNumber ? 0 : a.blockNumber > b.blockNumber ? -1 : 1));
      return items.slice(0, limit);
    },
  });
}

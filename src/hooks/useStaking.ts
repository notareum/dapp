'use client';

import { NotareumValidatorStakingABI } from '@notareum/sdk';
import { zeroAddress } from 'viem';
import { useReadContracts } from 'wagmi';
import { useWallet } from './useWallet';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';

/** NotareumValidatorStaking.ValidatorInfo */
export interface ValidatorPosition {
  stakedAmount: bigint;
  tier: number;
  accuracyNumerator: bigint;
  accuracyDenominator: bigint;
  verificationCount: bigint;
  rewardsAccrued: bigint;
  dailyVerifications: bigint;
  lastResetDay: bigint;
}

/** NotareumValidatorStaking.UnbondingRequest, with its position in the contract's array. */
export interface UnbondingRequest {
  index: number;
  amount: bigint;
  releaseTime: bigint;
  claimed: boolean;
}

export const EMPTY_POSITION: ValidatorPosition = {
  stakedAmount: 0n,
  tier: 0,
  accuracyNumerator: 0n,
  accuracyDenominator: 0n,
  verificationCount: 0n,
  rewardsAccrued: 0n,
  dailyVerifications: 0n,
  lastResetDay: 0n,
};

/** The connected wallet's validator position and unbonding queue. */
export function useStaking() {
  const { address } = useWallet();
  const deployed = isDeployed(CONTRACTS.validatorStaking, CONTRACTS.notaToken);
  const owner = address ?? zeroAddress;

  const { data, refetch, isLoading, isError } = useReadContracts({
    allowFailure: true,
    contracts: [
      {
        address: CONTRACTS.validatorStaking,
        abi: NotareumValidatorStakingABI,
        functionName: 'getValidatorInfo',
        args: [owner],
        chainId: CHAIN.id,
      },
      {
        address: CONTRACTS.validatorStaking,
        abi: NotareumValidatorStakingABI,
        functionName: 'getUnbondingRequests',
        args: [owner],
        chainId: CHAIN.id,
      },
    ],
    query: { enabled: deployed && !!address },
  });

  const info = data?.[0]?.status === 'success' ? data[0].result : undefined;
  const requests = data?.[1]?.status === 'success' ? data[1].result : undefined;

  const position: ValidatorPosition | undefined = info
    ? {
        stakedAmount: info.stakedAmount,
        tier: Number(info.tier),
        accuracyNumerator: info.accuracyNumerator,
        accuracyDenominator: info.accuracyDenominator,
        verificationCount: info.verificationCount,
        rewardsAccrued: info.rewardsAccrued,
        dailyVerifications: info.dailyVerifications,
        lastResetDay: info.lastResetDay,
      }
    : undefined;

  const unbonding: UnbondingRequest[] = (requests ?? []).map((r, index) => ({
    index,
    amount: r.amount,
    releaseTime: r.releaseTime,
    claimed: r.claimed,
  }));

  return {
    deployed,
    isLoading,
    /** True when the reads failed, e.g. the address is not a staking contract. */
    isError: isError || (data !== undefined && !info),
    position,
    unbonding,
    refetch: () => {
      void refetch();
    },
  };
}

'use client';

import { useBlock } from 'wagmi';
import { CHAIN } from '@/lib/contracts';
import { useHydrated } from './useHydrated';

/**
 * The chain's current time, in seconds. Expiries and release times are checked
 * by the contracts against `block.timestamp`, which can differ from the local
 * clock (always on a development node), so the UI compares against the latest
 * block and falls back to the local clock while it loads.
 *
 * `ready` is false during server rendering and hydration, when `now` is 0 so
 * that pre-rendered HTML never contains a build-time date.
 */
export function useChainNow(): { now: bigint; ready: boolean; refetch: () => void } {
  const hydrated = useHydrated();
  const { data, refetch } = useBlock({ chainId: CHAIN.id });
  const now = !hydrated ? 0n : data?.timestamp ?? BigInt(Math.floor(Date.now() / 1000));
  return {
    now,
    ready: hydrated,
    refetch: () => {
      void refetch();
    },
  };
}

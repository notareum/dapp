'use client';

import type { Address } from 'viem';
import { useAccount } from 'wagmi';
import { useHydrated } from './useHydrated';

/**
 * The connected wallet, safe to render from. Reports no wallet until hydration
 * has finished (see `useHydrated`), then mirrors wagmi's `useAccount`.
 */
export function useWallet(): { address: Address | undefined; isConnected: boolean } {
  const account = useAccount();
  const hydrated = useHydrated();
  return {
    address: hydrated ? account.address : undefined,
    isConnected: hydrated && account.isConnected,
  };
}

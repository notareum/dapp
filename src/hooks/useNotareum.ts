'use client';

import { useMemo } from 'react';
import { useWalletClient } from 'wagmi';
import { BrowserProvider, JsonRpcProvider, type Signer } from 'ethers';
import { Notareum, type NotareumInstance } from '@notareum/sdk';
import { CHAIN, DEFAULT_CONTRACTS, RPC_URL_OR_DEFAULT } from '@/lib/contracts';

/**
 * The SDK is built on ethers, so the registry, verification and .nota screens
 * that use it need an ethers provider and signer. Staking and governance do not
 * go through here: they call the contracts with wagmi.
 */

/** An ethers BrowserProvider bound to the connected wallet, or `null`. */
export function useEthersSigner() {
  const { data: walletClient } = useWalletClient();

  return useMemo(() => {
    if (!walletClient) return null;
    return new BrowserProvider(walletClient.transport as never, CHAIN.id);
  }, [walletClient]);
}

/**
 * Returns a factory for a Notareum SDK instance on the configured network. The
 * instance can write when a wallet is connected and is read-only otherwise.
 */
export function useNotareumFactory() {
  const browserProvider = useEthersSigner();

  return useMemo(() => {
    return async (): Promise<NotareumInstance> => {
      const provider = new JsonRpcProvider(RPC_URL_OR_DEFAULT, CHAIN.id, { staticNetwork: true });
      let signer: Signer | undefined;
      if (browserProvider) signer = await browserProvider.getSigner();
      return Notareum({ provider, signer, contracts: DEFAULT_CONTRACTS });
    };
  }, [browserProvider]);
}

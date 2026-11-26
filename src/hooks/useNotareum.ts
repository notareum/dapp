'use client';

import { JsonRpcProvider } from 'ethers';
import { Notareum, type NotareumInstance } from '@notareum/sdk';
import { CHAIN, DEFAULT_CONTRACTS, MINT_CONFIRMATIONS, RPC_URL_OR_DEFAULT } from '@/lib/contracts';

/**
 * The SDK on the configured network, read-only.
 *
 * The registry, .nota and verification screens use it to compose and check
 * content, read registry records, and read and write .nota files. It has no
 * signer: the wallet signs typed data through wagmi, and transactions go
 * through `useTx`, like every other write in the dApp.
 *
 * The registry it is configured with is the one deployment this app trusts. A
 * .nota file that names any other registry is refused.
 */
let instance: NotareumInstance | undefined;

export function notareum(): NotareumInstance {
  if (!instance) {
    const provider = new JsonRpcProvider(RPC_URL_OR_DEFAULT, CHAIN.id, { staticNetwork: true });
    instance = Notareum({ provider, contracts: DEFAULT_CONTRACTS, confirmations: MINT_CONFIRMATIONS });
  }
  return instance;
}

/** The read-only SDK instance, for use in components. */
export function useNotareum(): NotareumInstance {
  return notareum();
}

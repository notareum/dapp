import type { Config } from 'wagmi';
import { getAccount, switchChain } from 'wagmi/actions';
import { CHAIN } from './contracts';

/**
 * Asks the wallet to move to the selected network when it is on another one.
 *
 * Wallets refuse typed data whose domain names a chain they are not on, and a
 * transaction has to go out on the right chain, so this runs before both. A
 * wallet that does not know the network is offered it by the connector.
 */
export async function ensureWalletNetwork(config: Config): Promise<void> {
  const { connector } = getAccount(config);
  // Ask the wallet itself. The state wagmi keeps can lag behind a change made in the wallet.
  const current = (await connector?.getChainId?.()) ?? getAccount(config).chainId;
  if (current === CHAIN.id) return;
  await switchChain(config, { chainId: CHAIN.id });
}

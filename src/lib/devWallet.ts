/**
 * Dev wallet: a wagmi connector that signs locally with one of Hardhat's
 * default test accounts, so flows can be driven in a browser that has no
 * injected wallet.
 *
 * DEVELOPMENT ONLY. The accounts come from Hardhat's published test mnemonic.
 * Everyone knows their private keys, so nothing of value may ever be sent to
 * them. `Web3Provider` only loads this module when
 * `process.env.NODE_ENV === 'development'` and `NEXT_PUBLIC_DEV_WALLET` is set,
 * which removes it from production builds.
 */

import { createConnector } from 'wagmi';
import {
  createWalletClient,
  getAddress,
  http,
  numberToHex,
  SwitchChainError,
  type Address,
  type Hex,
  type TypedDataDefinition,
} from 'viem';
import { mnemonicToAccount } from 'viem/accounts';

export const DEV_WALLET_ID = 'devWallet';

/** Hardhat's default mnemonic. Public, for local testing only. */
const HARDHAT_TEST_MNEMONIC = 'test test test test test test test test test test test junk';

const STORAGE_KEY = 'notareum.devWallet.connected';

type RpcRequest = { method: string; params?: unknown };

interface DevProvider {
  request(args: RpcRequest): Promise<unknown>;
}

interface RawTx {
  to?: Address;
  data?: Hex;
  value?: Hex;
  gas?: Hex;
  nonce?: Hex;
}

function accountIndex(): number {
  const n = Number.parseInt(process.env.NEXT_PUBLIC_DEV_WALLET ?? '0', 10);
  return Number.isInteger(n) && n >= 0 && n < 20 ? n : 0;
}

function remember(connected: boolean) {
  try {
    if (connected) window.localStorage.setItem(STORAGE_KEY, '1');
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

function remembered(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function devWallet() {
  return createConnector<DevProvider>((config) => {
    const account = mnemonicToAccount(HARDHAT_TEST_MNEMONIC, { addressIndex: accountIndex() });
    const chain = config.chains[0];
    const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || chain.rpcUrls.default.http[0];
    const wallet = createWalletClient({ account, chain, transport: http(rpcUrl) });

    const provider: DevProvider = {
      async request({ method, params }) {
        const p = (params ?? []) as unknown[];
        switch (method) {
          case 'eth_accounts':
          case 'eth_requestAccounts':
            return [account.address];
          case 'eth_chainId':
            return numberToHex(chain.id);
          case 'personal_sign':
            // params: [message as hex, address]. Signed in the browser, no node involved.
            return account.signMessage({ message: { raw: p[0] as Hex } });
          case 'eth_signTypedData_v4': {
            // params: [address, typed data as a JSON string]
            const typed = (typeof p[1] === 'string' ? JSON.parse(p[1]) : p[1]) as TypedDataDefinition;
            return account.signTypedData(typed);
          }
          case 'eth_sendTransaction': {
            const tx = p[0] as RawTx;
            return wallet.sendTransaction({
              to: tx.to,
              data: tx.data,
              value: tx.value ? BigInt(tx.value) : undefined,
              gas: tx.gas ? BigInt(tx.gas) : undefined,
              nonce: tx.nonce ? Number(BigInt(tx.nonce)) : undefined,
            });
          }
          case 'wallet_switchEthereumChain': {
            const requested = Number(BigInt((p[0] as { chainId: Hex }).chainId));
            if (requested !== chain.id) throw new SwitchChainError(new Error('The dev wallet only serves the configured chain.'));
            return null;
          }
          case 'wallet_getCapabilities':
            return {};
          default:
            // Reads and everything else go to the node.
            return wallet.request({ method, params } as never);
        }
      },
    };

    return {
      id: DEV_WALLET_ID,
      name: `Dev Wallet (Hardhat #${accountIndex()})`,
      type: DEV_WALLET_ID,
      async connect() {
        remember(true);
        // `as never`: the dev wallet reports plain addresses and ignores `withCapabilities`.
        return { accounts: [getAddress(account.address)] as never, chainId: chain.id };
      },
      async disconnect() {
        remember(false);
      },
      async getAccounts() {
        return [getAddress(account.address)];
      },
      async getChainId() {
        return chain.id;
      },
      async getProvider() {
        return provider;
      },
      async isAuthorized() {
        return remembered();
      },
      async switchChain({ chainId }) {
        const target = config.chains.find((c) => c.id === chainId);
        if (!target || target.id !== chain.id) {
          throw new SwitchChainError(new Error('The dev wallet only serves the configured chain.'));
        }
        return target;
      },
      onAccountsChanged() {
        /* the account never changes */
      },
      onChainChanged() {
        /* the chain never changes */
      },
      onDisconnect() {
        remember(false);
        config.emitter.emit('disconnect');
      },
    };
  });
}

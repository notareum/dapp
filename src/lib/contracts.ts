/**
 * Network and contract configuration for the Notareum dApp.
 *
 * The app talks to one network at a time. A build names its default network in
 * `NEXT_PUBLIC_CHAIN`; on the public testnets a visitor can pick another one,
 * which is remembered in the browser and applied by reloading the page. That
 * makes everything below a constant for the lifetime of a page, so no query,
 * form or SDK instance can mix data from two networks.
 *
 * The testnet addresses are built in (`deployments.ts`). `NEXT_PUBLIC_*`
 * variables, inlined at build time (see `.env.example`), replace them for the
 * build's default network.
 */

import type { ContractAddresses } from '@notareum/sdk';
import { baseSepolia, bscTestnet, hardhat, polygonAmoy, sepolia } from 'viem/chains';
import { getAddress, isAddress, zeroAddress, type Address, type Chain } from 'viem';
import { DEPLOYMENTS, type PublicNetworkKey } from './deployments';

export type ChainKey = PublicNetworkKey | 'localhost';

interface NetworkSettings {
  chain: Chain;
  /** Display name. */
  label: string;
  /** For places with room for a few letters. */
  shortLabel: string;
  /** Default RPC endpoint. Chosen for the log range it allows, which most public endpoints cut to 1,000 blocks or fewer. */
  rpcUrl: string;
  /** The widest `eth_getLogs` range the default endpoint answers, in blocks. */
  logRange: bigint;
}

const NETWORKS: Record<ChainKey, NetworkSettings> = {
  sepolia: {
    chain: sepolia,
    label: 'Ethereum Sepolia',
    shortLabel: 'ETH',
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL_SEPOLIA || 'https://ethereum-sepolia-rpc.publicnode.com',
    logRange: 10_000n,
  },
  polygonAmoy: {
    chain: polygonAmoy,
    label: 'Polygon Amoy',
    shortLabel: 'POL',
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL_POLYGON_AMOY || 'https://polygon-amoy-bor-rpc.publicnode.com',
    logRange: 10_000n,
  },
  bscTestnet: {
    chain: bscTestnet,
    label: 'BNB Testnet',
    shortLabel: 'BNB',
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL_BSC_TESTNET || 'https://bsc-testnet-rpc.publicnode.com',
    logRange: 10_000n,
  },
  baseSepolia: {
    chain: baseSepolia,
    label: 'Base Sepolia',
    shortLabel: 'BASE',
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL_BASE_SEPOLIA || 'https://base-sepolia-rpc.publicnode.com',
    logRange: 50_000n,
  },
  localhost: {
    chain: { ...hardhat, name: 'Localhost' },
    label: 'Localhost (Hardhat)',
    shortLabel: 'DEV',
    rpcUrl: 'http://127.0.0.1:8545',
    logRange: 1_000_000n,
  },
};

function isChainKey(value: string | null | undefined): value is ChainKey {
  return !!value && Object.prototype.hasOwnProperty.call(NETWORKS, value);
}

/** The network this build starts on, and the one its environment variables describe. */
export const DEFAULT_CHAIN_KEY: ChainKey = isChainKey(process.env.NEXT_PUBLIC_CHAIN)
  ? process.env.NEXT_PUBLIC_CHAIN
  : 'sepolia';

/** Networks a visitor can choose from. A local build stays on its Hardhat node. */
export const NETWORK_OPTIONS: readonly { key: ChainKey; label: string }[] = (
  DEFAULT_CHAIN_KEY === 'localhost'
    ? (['localhost'] as const)
    : (['sepolia', 'polygonAmoy', 'bscTestnet', 'baseSepolia'] as const)
).map((key) => ({ key, label: NETWORKS[key].label }));

const STORAGE_KEY = 'notareum.network';

function selectedNetwork(): ChainKey {
  if (typeof window === 'undefined') return DEFAULT_CHAIN_KEY;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isChainKey(stored) && NETWORK_OPTIONS.some((option) => option.key === stored)) return stored;
  } catch {
    // Storage is blocked: stay on the default network.
  }
  return DEFAULT_CHAIN_KEY;
}

export const CHAIN_KEY: ChainKey = selectedNetwork();

/** Remembers a network and reloads the page on it. Returns false when the browser refuses to store the choice. */
export function selectNetwork(key: ChainKey): boolean {
  if (key === CHAIN_KEY) return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

const NETWORK = NETWORKS[CHAIN_KEY];
const isDefaultNetwork = CHAIN_KEY === DEFAULT_CHAIN_KEY;

/** RPC endpoint of the selected network. */
export const RPC_URL: string = (isDefaultNetwork && process.env.NEXT_PUBLIC_RPC_URL) || NETWORK.rpcUrl;

/** The chain the dApp talks to. Wallets that do not know it yet are offered `RPC_URL` too. */
export const CHAIN: Chain = { ...NETWORK.chain, rpcUrls: { default: { http: [RPC_URL] } } };

/**
 * Display name of the selected network. Do not render it directly: the
 * pre-rendered page was built on the default network. Use `useNetworkLabel()`.
 */
export const CHAIN_LABEL = NETWORK.label;
export const CHAIN_SHORT_LABEL = NETWORK.shortLabel;
export const DEFAULT_CHAIN_LABEL = NETWORKS[DEFAULT_CHAIN_KEY].label;
export const DEFAULT_CHAIN_SHORT_LABEL = NETWORKS[DEFAULT_CHAIN_KEY].shortLabel;

/** Symbol of the coin gas is paid in. Render it through `useNativeSymbol()`. */
export const NATIVE_SYMBOL = NETWORK.chain.nativeCurrency.symbol;
export const DEFAULT_NATIVE_SYMBOL = NETWORKS[DEFAULT_CHAIN_KEY].chain.nativeCurrency.symbol;

/** The widest range to ask the RPC endpoint for in one `eth_getLogs` call. */
export const LOG_RANGE: bigint = NETWORK.logRange;

function address(value: string | undefined): Address {
  const v = value?.trim();
  return v && isAddress(v, { strict: false }) ? getAddress(v) : zeroAddress;
}

type ContractSet = Record<keyof ContractAddresses, Address>;

const FROM_ENV: ContractSet = {
  notaToken: address(process.env.NEXT_PUBLIC_ADDR_TOKEN),
  veNota: address(process.env.NEXT_PUBLIC_ADDR_VENOTA),
  validatorStaking: address(process.env.NEXT_PUBLIC_ADDR_STAKING),
  notaRegistry: address(process.env.NEXT_PUBLIC_ADDR_REGISTRY),
  conformanceGate: address(process.env.NEXT_PUBLIC_ADDR_CONFORMANCE_GATE),
  verificationEngine: address(process.env.NEXT_PUBLIC_ADDR_VERIFICATION_ENGINE),
  slashingManager: address(process.env.NEXT_PUBLIC_ADDR_SLASHING_MANAGER),
  feeManager: address(process.env.NEXT_PUBLIC_ADDR_FEE_MANAGER),
  accessManager: address(process.env.NEXT_PUBLIC_ADDR_ACCESS_MANAGER),
};

// Any address in the environment replaces the whole built-in set, so that two
// deployments are never mixed. A contract left out then counts as not deployed.
const hasEnvAddresses = isDefaultNetwork && Object.values(FROM_ENV).some((a) => a !== zeroAddress);
const BUILT_IN = CHAIN_KEY === 'localhost' || hasEnvAddresses ? undefined : DEPLOYMENTS[CHAIN_KEY];

export const CONTRACTS: Readonly<ContractSet> = BUILT_IN?.contracts ?? FROM_ENV;

/** First block to scan when a page reads event logs. */
export const DEPLOY_BLOCK: bigint = (() => {
  if (BUILT_IN) return BUILT_IN.startBlock;
  try {
    return BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || '0');
  } catch {
    return 0n;
  }
})();

export type ContractKey = keyof typeof CONTRACTS;

/** The name of another network this app offers whose registry is the given one. */
export function networkOfRegistry(chainId: bigint | number, registry: string): string | undefined {
  const match = NETWORK_OPTIONS.find(
    ({ key }) =>
      key !== CHAIN_KEY &&
      key !== 'localhost' &&
      NETWORKS[key].chain.id === Number(chainId) &&
      DEPLOYMENTS[key].contracts.notaRegistry.toLowerCase() === registry.toLowerCase(),
  );
  return match?.label;
}

/** True when every given address is set to something other than the zero address. */
export function isDeployed(...addresses: (string | undefined)[]): boolean {
  return addresses.length > 0 && addresses.every((a) => !!a && isAddress(a, { strict: false }) && a !== zeroAddress);
}

/**
 * Addresses in the shape the SDK expects. The Conformance Gate is only pinned
 * when the environment names one. Otherwise the SDK asks the registry for its
 * current gate, which stays correct after governance replaces the gate.
 */
export const DEFAULT_CONTRACTS: ContractAddresses = {
  ...CONTRACTS,
  conformanceGate: !BUILT_IN && isDeployed(CONTRACTS.conformanceGate) ? CONTRACTS.conformanceGate : undefined,
};

/**
 * Confirmations to wait for before a mint is treated as final and its .nota
 * file is written. A file written before its mint is final can carry a receipt
 * that points at nothing after a reorganization. A Hardhat node only mines when
 * a transaction arrives, so waiting for a second block there would never end.
 */
export const MINT_CONFIRMATIONS: number = (() => {
  const fallback = CHAIN_KEY === 'localhost' ? 1 : 2;
  const n = Number.parseInt(process.env.NEXT_PUBLIC_MINT_CONFIRMATIONS || '', 10);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
})();

/** Block explorer link for a transaction, when the network has an explorer. */
export function txUrl(hash: string): string | undefined {
  const base = CHAIN_KEY === 'localhost' ? undefined : CHAIN.blockExplorers?.default.url;
  return base ? `${base}/tx/${hash}` : undefined;
}

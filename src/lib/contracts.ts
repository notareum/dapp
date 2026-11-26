/**
 * Network and contract configuration for the Notareum dApp.
 *
 * Everything here comes from `NEXT_PUBLIC_*` environment variables that Next.js
 * inlines at build time (see `.env.example`). An address that is not set stays
 * the zero address, and `isDeployed()` lets a page show a "not deployed on this
 * network yet" state without making a call that can only revert.
 */

import type { ContractAddresses } from '@notareum/sdk';
import { hardhat, sepolia } from 'viem/chains';
import { getAddress, isAddress, zeroAddress, type Address, type Chain } from 'viem';

export type ChainKey = 'sepolia' | 'localhost';

export const CHAIN_KEY: ChainKey = process.env.NEXT_PUBLIC_CHAIN === 'localhost' ? 'localhost' : 'sepolia';

const LOCALHOST: Chain = { ...hardhat, name: 'Localhost' };

/** The single chain the dApp talks to. */
export const CHAIN: Chain = CHAIN_KEY === 'localhost' ? LOCALHOST : sepolia;

/** Display name for the selected network. */
export const CHAIN_LABEL = CHAIN_KEY === 'localhost' ? 'Localhost (Hardhat)' : 'Sepolia Testnet';

/**
 * RPC endpoint. Optional on Sepolia, where the chain's public endpoint is used
 * when nothing is set.
 */
export const RPC_URL: string | undefined =
  process.env.NEXT_PUBLIC_RPC_URL || (CHAIN_KEY === 'localhost' ? 'http://127.0.0.1:8545' : undefined);

/** RPC endpoint that is always defined, for code that needs a URL. */
export const RPC_URL_OR_DEFAULT: string = RPC_URL ?? CHAIN.rpcUrls.default.http[0];

/** First block to scan when a page reads event logs. */
export const DEPLOY_BLOCK: bigint = (() => {
  try {
    return BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || '0');
  } catch {
    return 0n;
  }
})();

function address(value: string | undefined): Address {
  const v = value?.trim();
  return v && isAddress(v, { strict: false }) ? getAddress(v) : zeroAddress;
}

export const CONTRACTS = {
  notaToken: address(process.env.NEXT_PUBLIC_ADDR_TOKEN),
  veNota: address(process.env.NEXT_PUBLIC_ADDR_VENOTA),
  validatorStaking: address(process.env.NEXT_PUBLIC_ADDR_STAKING),
  notaRegistry: address(process.env.NEXT_PUBLIC_ADDR_REGISTRY),
  conformanceGate: address(process.env.NEXT_PUBLIC_ADDR_CONFORMANCE_GATE),
  verificationEngine: address(process.env.NEXT_PUBLIC_ADDR_VERIFICATION_ENGINE),
  slashingManager: address(process.env.NEXT_PUBLIC_ADDR_SLASHING_MANAGER),
  feeManager: address(process.env.NEXT_PUBLIC_ADDR_FEE_MANAGER),
  accessManager: address(process.env.NEXT_PUBLIC_ADDR_ACCESS_MANAGER),
} as const satisfies Record<keyof ContractAddresses, Address>;

export type ContractKey = keyof typeof CONTRACTS;

/** True when every given address is set to something other than the zero address. */
export function isDeployed(...addresses: (string | undefined)[]): boolean {
  return addresses.length > 0 && addresses.every((a) => !!a && isAddress(a, { strict: false }) && a !== zeroAddress);
}

/**
 * Addresses in the shape the SDK expects. The Conformance Gate is optional:
 * when it is not configured the SDK asks the registry for its current gate,
 * which stays correct after governance replaces the gate.
 */
export const DEFAULT_CONTRACTS: ContractAddresses = {
  ...CONTRACTS,
  conformanceGate: isDeployed(CONTRACTS.conformanceGate) ? CONTRACTS.conformanceGate : undefined,
};

/**
 * Confirmations to wait for before a mint is treated as final and its .nota
 * file is written. A file written before its mint is final can carry a receipt
 * that points at nothing after a reorganization.
 */
export const MINT_CONFIRMATIONS: number = (() => {
  const n = Number.parseInt(process.env.NEXT_PUBLIC_MINT_CONFIRMATIONS || '1', 10);
  return Number.isInteger(n) && n >= 1 ? n : 1;
})();

/** Block explorer link for a transaction, when the network has an explorer. */
export function txUrl(hash: string): string | undefined {
  const base = CHAIN_KEY === 'localhost' ? undefined : CHAIN.blockExplorers?.default.url;
  return base ? `${base}/tx/${hash}` : undefined;
}

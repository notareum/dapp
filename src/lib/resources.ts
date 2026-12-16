/**
 * Resource types, chains and labels for the registry and .nota screens
 * (protocol v1.1).
 */

import { NotaStatus } from '@notareum/sdk';
import { getAddress } from 'viem';
import { arbitrum, base, baseSepolia, bsc, bscTestnet, mainnet, optimism, polygon, polygonAmoy, sepolia } from 'viem/chains';
import { CHAIN_KEY } from './contracts';

export interface ResourceTypeOption {
  id: number;
  /** The type name written into the content layer. */
  key: string;
  label: string;
  /** What the identifier must look like, shown under the field. */
  hint: string;
  placeholder: string;
}

export const RESOURCE_TYPES: readonly ResourceTypeOption[] = [
  { id: 0, key: 'address', label: 'Address', hint: 'A wallet address with its EIP-55 checksum.', placeholder: '0x…' },
  { id: 1, key: 'transaction', label: 'Transaction', hint: 'A transaction hash: 0x and 64 lowercase hex digits.', placeholder: '0x… (64 hex digits)' },
  { id: 2, key: 'contract', label: 'Contract', hint: 'A contract address with its EIP-55 checksum.', placeholder: '0x…' },
  { id: 3, key: 'ipfs', label: 'IPFS', hint: 'A bare CID (Qm… or b…), without the ipfs:// prefix.', placeholder: 'Qm… or bafy…' },
  { id: 4, key: 'nft', label: 'NFT', hint: 'Contract address, a slash, and the token ID.', placeholder: '0x…/1234' },
  { id: 5, key: 'metadata', label: 'Metadata', hint: 'A URI, for example https://example.com/credential.json.', placeholder: 'https://…' },
];

export interface ResourceChainOption {
  /** EIP-155 chain ID. 0 for chains without one. */
  chainId: number;
  /** `chain.name` in the content layer: lowercase letters, digits and hyphens. */
  chainName: string;
  /** `chain.network` in the content layer. */
  network: 'mainnet' | 'testnet' | 'devnet';
  label: string;
}

const PUBLIC_CHAINS: ResourceChainOption[] = [
  { chainId: 1, chainName: 'ethereum', network: 'mainnet', label: 'Ethereum Mainnet' },
  { chainId: 11155111, chainName: 'ethereum', network: 'testnet', label: 'Sepolia' },
  { chainId: 137, chainName: 'polygon', network: 'mainnet', label: 'Polygon' },
  { chainId: 80002, chainName: 'polygon', network: 'testnet', label: 'Polygon Amoy' },
  { chainId: 56, chainName: 'bnb', network: 'mainnet', label: 'BNB Smart Chain' },
  { chainId: 97, chainName: 'bnb', network: 'testnet', label: 'BNB Testnet' },
  { chainId: 10, chainName: 'optimism', network: 'mainnet', label: 'Optimism' },
  { chainId: 42161, chainName: 'arbitrum', network: 'mainnet', label: 'Arbitrum' },
  { chainId: 8453, chainName: 'base', network: 'mainnet', label: 'Base' },
  { chainId: 84532, chainName: 'base', network: 'testnet', label: 'Base Sepolia' },
  { chainId: 0, chainName: 'bitcoin', network: 'mainnet', label: 'Bitcoin' },
  { chainId: 0, chainName: 'solana', network: 'mainnet', label: 'Solana' },
];

/** Chains a resource can live on. A local build also offers the Hardhat chain itself. */
export const RESOURCE_CHAINS: readonly ResourceChainOption[] =
  CHAIN_KEY === 'localhost'
    ? [...PUBLIC_CHAINS, { chainId: 31337, chainName: 'hardhat', network: 'devnet', label: 'Localhost (Hardhat)' }]
    : PUBLIC_CHAINS;

const TYPE_LABEL = new Map(RESOURCE_TYPES.map((t) => [t.id, t.label]));
const TYPE_LABEL_BY_KEY = new Map(RESOURCE_TYPES.map((t) => [t.key, t.label]));

export function resourceTypeLabel(type: number | string): string {
  const label = typeof type === 'number' ? TYPE_LABEL.get(type) : TYPE_LABEL_BY_KEY.get(type);
  return label ?? (typeof type === 'number' ? `Type ${type}` : type);
}

/** A display name for a chain, from its ID and (when known) its name in the content layer. */
export function chainLabel(chainId: bigint | number, chainName?: string): string {
  const id = Number(chainId);
  if (id === 0) return chainName ? chainName.charAt(0).toUpperCase() + chainName.slice(1) : 'Non-EVM chain';
  const known = RESOURCE_CHAINS.find((c) => c.chainId === id) ?? (id === 31337 ? { label: 'Localhost (Hardhat)' } : undefined);
  return known?.label ?? `Chain ${id}`;
}

const EXPLORERS: Record<number, string> = Object.fromEntries(
  [mainnet, sepolia, polygon, polygonAmoy, bsc, bscTestnet, optimism, arbitrum, base, baseSepolia].map((c) => [
    c.id,
    c.blockExplorers.default.url,
  ]),
);

/**
 * The block explorer page of a resource on a chain this app knows, so that a
 * reviewer can look at the thing itself. The link is built here, and only from
 * an identifier with the exact shape of an address or a hash: nothing an
 * issuer wrote is ever used as a URL.
 */
export function resourceExplorerUrl(type: string, chainId: bigint | number, identifier: string): string | undefined {
  const explorer = EXPLORERS[Number(chainId)];
  if (!explorer) return undefined;
  if ((type === 'address' || type === 'contract') && /^0x[0-9a-fA-F]{40}$/.test(identifier)) {
    return `${explorer}/address/${identifier}`;
  }
  if (type === 'transaction' && /^0x[0-9a-fA-F]{64}$/.test(identifier)) return `${explorer}/tx/${identifier}`;
  const nft = type === 'nft' ? /^(0x[0-9a-fA-F]{40})\/(\d{1,78})$/.exec(identifier) : null;
  if (nft) return `${explorer}/token/${nft[1]}?a=${nft[2]}`;
  return undefined;
}

/** Status names of `NotareumNotaRegistry.NotaStatus`, as shown on screen. */
export const STATUS_LABEL: Record<number, string> = {
  [NotaStatus.REGISTERED]: 'Registered',
  [NotaStatus.PENDING]: 'Pending verification',
  [NotaStatus.VERIFIED]: 'Socially verified',
  [NotaStatus.DISPUTED]: 'Disputed',
  [NotaStatus.REVOKED]: 'Revoked',
  [NotaStatus.SUPERSEDED]: 'Superseded',
};

export const LEVEL_LABEL: Record<number, string> = { 0: 'Basic', 1: 'Enhanced', 2: 'Institutional' };

export const ZERO_HASH = `0x${'0'.repeat(64)}`;

/** 32-byte hex value, as used for a `notaId` or a `resourceId`. */
export function isBytes32(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value.trim());
}

/** True for something shaped like an alias: `name.nota`. */
export function isAlias(value: string): boolean {
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.nota$/.test(value.trim());
}

/**
 * Writes an EVM address in its one valid spelling. v1.1 accepts only the
 * EIP-55 form, so an address typed in a single letter case is checksummed for
 * the user. A mixed-case address is left alone: if its checksum is wrong that
 * is a typo, and the validator will say so.
 */
export function normalizeIdentifier(type: string, chainId: number, identifier: string): string {
  const value = identifier.trim();
  if (chainId === 0) return value;
  const checksum = (address: string): string => {
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return address;
    const body = address.slice(2);
    if (body !== body.toLowerCase() && body !== body.toUpperCase()) return address;
    try {
      return getAddress(address.toLowerCase());
    } catch {
      return address;
    }
  };
  if (type === 'address' || type === 'contract') return checksum(value);
  if (type === 'transaction') return /^0x[0-9a-fA-F]{64}$/.test(value) ? value.toLowerCase() : value;
  if (type === 'nft') {
    const slash = value.indexOf('/');
    return slash === -1 ? value : `${checksum(value.slice(0, slash))}${value.slice(slash)}`;
  }
  return value;
}

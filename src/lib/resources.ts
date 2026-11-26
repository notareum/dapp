/**
 * Resource types and chains offered in the registry and .nota forms.
 */

export const RESOURCE_TYPES = [
  { id: 0, key: 'address', label: 'Address' },
  { id: 1, key: 'transaction', label: 'Transaction' },
  { id: 2, key: 'contract', label: 'Contract' },
  { id: 3, key: 'ipfs', label: 'IPFS' },
  { id: 4, key: 'nft', label: 'NFT' },
  { id: 5, key: 'metadata', label: 'Metadata' },
] as const;

export const RESOURCE_CHAINS = [
  { chainId: 1, chainName: 'ethereum', label: 'Ethereum Mainnet' },
  { chainId: 11155111, chainName: 'sepolia', label: 'Sepolia' },
  { chainId: 137, chainName: 'polygon', label: 'Polygon' },
  { chainId: 10, chainName: 'optimism', label: 'Optimism' },
  { chainId: 42161, chainName: 'arbitrum', label: 'Arbitrum' },
  { chainId: 8453, chainName: 'base', label: 'Base' },
] as const;

/** 32-byte hex value, as used for resource IDs. */
export function isBytes32(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value.trim());
}

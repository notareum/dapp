/**
 * Registry reads that need event logs, through the SDK and within what public
 * RPC endpoints allow (see `logs.ts`).
 */

import type { MintedNota } from '@notareum/sdk';
import { notareum, readProvider } from '@/hooks/useNotareum';
import { blocksAtTime, scanLogs, type LogScan } from './logs';

async function block(tag: bigint | 'latest'): Promise<{ number: bigint; timestamp: bigint }> {
  const found = await readProvider().getBlock(tag);
  if (!found) throw new Error('The network did not return a block it should have.');
  return { number: BigInt(found.number), timestamp: BigInt(found.timestamp) };
}

/**
 * The bytes of a minted file, rebuilt from its `NotaMinted` event. The search
 * is narrowed to the moment the registry recorded the mint, so a file's age
 * does not matter unless the endpoint has dropped its logs.
 */
export async function rebuildFile(notaId: string): Promise<Uint8Array> {
  const { registry } = notareum();
  const record = await registry.getNota(notaId);
  if (record === null) throw new Error('The registry has no file with that notaId.');
  const range = await blocksAtTime(BigInt(record.mintedAt), await block('latest'), async (n) => (await block(n)).timestamp);
  return registry.reconstruct(notaId, range);
}

/** Files minted by one issuer or for one resource, newest first, as far back as the endpoint allows. */
export async function listMinted(filter: { issuer?: string; resourceId?: string }): Promise<LogScan<MintedNota>> {
  const { registry } = notareum();
  const latest = BigInt(await readProvider().getBlockNumber());
  return scanLogs(latest, (fromBlock, toBlock) => registry.listMinted({ ...filter, fromBlock, toBlock }));
}

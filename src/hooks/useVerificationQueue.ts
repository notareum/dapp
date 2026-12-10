'use client';

import { NotareumVerificationEngineABI, type NotaRecord, type ResourceRecord } from '@notareum/sdk';
import { useQuery } from '@tanstack/react-query';
import { zeroAddress, type Address } from 'viem';
import { useConfig, type Config } from 'wagmi';
import { readContracts } from 'wagmi/actions';
import { notareum } from './useNotareum';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import { quorumFor } from '@/lib/verification';

/** One open social verification request, with what the registry says about its file. */
export interface QueuedRequest {
  requestId: bigint;
  /** The file the request is for. */
  notaId: string;
  level: number;
  requester: Address;
  /** The fee the requester deposited, in NOTA wei. */
  fee: bigint;
  approvals: number;
  rejections: number;
  quorum: number;
  /** The registry's record of the file, or `null` when it could not be read. */
  record: NotaRecord | null;
  /** The resource the file describes, or `null` when it could not be read. */
  resource: ResourceRecord | null;
}

export interface VerificationQueue {
  /** Open requests, the one that has waited longest first. */
  open: QueuedRequest[];
  /** How many requests the engine has ever opened. */
  total: number;
  /** True when open requests may exist that are not listed. */
  partial: boolean;
  /** The registry chain's time in seconds. */
  now: number;
}

/** How many of the most recent requests are checked for being open. */
export const QUEUE_WINDOW = 256;

/** How many open requests are listed. */
const LIMIT = 60;

/** `NotareumVerificationEngine.VerificationRequest`, as `getRequest` returns it. */
interface RawRequest {
  notaId: string;
  level: number;
  requester: Address;
  feeDeposited: bigint;
  approvals: bigint;
  rejections: bigint;
  resolved: boolean;
}

/**
 * Reads requests by ID in one multicall where the network has Multicall3, and
 * as separate calls where it does not (a local Hardhat node). An ID that was
 * never assigned comes back as an empty struct.
 */
async function readRequests(config: Config, ids: bigint[]): Promise<RawRequest[]> {
  if (ids.length === 0) return [];
  const results = await readContracts(config, {
    allowFailure: false,
    batchSize: 8192,
    contracts: ids.map((id) => ({
      address: CONTRACTS.verificationEngine,
      abi: NotareumVerificationEngineABI,
      functionName: 'getRequest' as const,
      args: [id] as const,
      chainId: CHAIN.id,
    })),
  });
  return results as unknown as RawRequest[];
}

// The highest request ID seen so far. Later reads start probing from here.
let knownLatest = 0n;
let knownFor = '';

/**
 * The highest request ID in use.
 *
 * The engine numbers requests 1, 2, 3… and keeps its counter private, so the
 * end is found by probing: a request that exists has a requester. Powers of
 * two past the last known ID bracket the end, then each round narrows the
 * bracket with up to 64 evenly spaced probes.
 */
async function latestRequestId(config: Config): Promise<bigint> {
  const scope = `${CHAIN.id}:${CONTRACTS.verificationEngine}`;
  if (knownFor !== scope) {
    knownFor = scope;
    knownLatest = 0n;
  }
  const exists = async (ids: bigint[]) => (await readRequests(config, ids)).map((r) => r.requester !== zeroAddress);

  let lo = knownLatest; // exists, or 0
  const steps = Array.from({ length: 32 }, (_, i) => lo + (1n << BigInt(i)));
  // The last known ID is probed again too: a local node can be restarted with
  // the same addresses and fewer requests.
  const reached = await exists(lo > 0n ? [lo, ...steps] : steps);
  if (lo > 0n && !reached.shift()) {
    knownLatest = 0n;
    return latestRequestId(config);
  }
  const firstMissing = reached.indexOf(false);
  if (firstMissing === -1) {
    // More than four billion requests past the last known one: not a real state.
    knownLatest = steps[steps.length - 1];
    return knownLatest;
  }
  let hi = steps[firstMissing]; // does not exist
  if (firstMissing > 0) lo = steps[firstMissing - 1];

  while (hi - lo > 1n) {
    const between = hi - lo - 1n;
    const count = between < 64n ? between : 64n;
    const probes = Array.from({ length: Number(count) }, (_, i) => lo + ((hi - lo) * BigInt(i + 1)) / (count + 1n));
    const found = await exists(probes);
    const miss = found.indexOf(false);
    if (miss === -1) {
      lo = probes[probes.length - 1];
    } else {
      hi = probes[miss];
      if (miss > 0) lo = probes[miss - 1];
    }
  }
  knownLatest = lo;
  return lo;
}

/**
 * The open social verification requests, for validators to work through.
 *
 * The engine keeps every request under a sequential ID and can be asked for
 * any of them, so the list is read from contract state: the most recent
 * `QUEUE_WINDOW` requests are fetched and the unresolved ones kept. No event
 * logs and no indexer are involved, which also means an RPC endpoint's log
 * range limit does not apply.
 */
export function useVerificationQueue() {
  const config = useConfig();
  const deployed = isDeployed(CONTRACTS.verificationEngine, CONTRACTS.notaRegistry);

  return useQuery<VerificationQueue>({
    queryKey: ['verification-queue', CHAIN.id, CONTRACTS.verificationEngine, CONTRACTS.notaRegistry],
    enabled: deployed,
    retry: false,
    // New requests and other validators' votes show up without a reload.
    refetchInterval: 30_000,
    queryFn: async () => {
      const { registry } = notareum();
      const latest = await latestRequestId(config);
      const first = latest > BigInt(QUEUE_WINDOW) ? latest - BigInt(QUEUE_WINDOW) + 1n : 1n;
      const ids: bigint[] = [];
      for (let id = first; id <= latest; id++) ids.push(id);

      const requests = await readRequests(config, ids);
      const unresolved = requests
        .map((request, i) => ({ request, requestId: ids[i] }))
        .filter(({ request }) => request.requester !== zeroAddress && !request.resolved);
      const listed = unresolved.slice(0, LIMIT);

      const [records, now] = await Promise.all([
        Promise.all(listed.map(({ request }) => registry.getNota(request.notaId).catch(() => null))),
        registry.chainTime(),
      ]);
      const resources = await Promise.all(
        records.map((record) => (record ? registry.getResource(record.resourceId).catch(() => null) : null)),
      );

      const open: QueuedRequest[] = listed.map(({ request, requestId }, i) => {
        const level = Number(request.level);
        return {
          requestId,
          notaId: request.notaId.toLowerCase(),
          level,
          requester: request.requester,
          fee: request.feeDeposited,
          approvals: Number(request.approvals),
          rejections: Number(request.rejections),
          quorum: quorumFor(level),
          record: records[i],
          resource: resources[i],
        };
      });

      return { open, total: Number(latest), partial: first > 1n || unresolved.length > LIMIT, now };
    },
  });
}

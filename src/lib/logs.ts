/**
 * Event log reads within the limits of public RPC endpoints.
 *
 * Endpoints cap the block range of one `eth_getLogs` call, and some are missing
 * logs for parts of the chain, so history is read in pages from the newest block
 * backwards and a result says whether all of it was read.
 */

import { DEPLOY_BLOCK, LOG_RANGE } from './contracts';

/** How many pages one scan may ask for before it settles for recent history. */
const MAX_PAGES = 30;

/** Pages requested at the same time. */
const CONCURRENCY = 5;

export interface LogScan<T> {
  items: T[];
  /** True when some blocks were not searched, because of the page limit or because the endpoint refused them. */
  partial: boolean;
}

/**
 * Reads logs from `latest` back to the deployment block.
 *
 * Fails only when the newest page cannot be read. A refusal further back leaves
 * a gap and marks the result partial, and the scan gives up once every page of a
 * round was refused: the endpoint has nothing older.
 */
export async function scanLogs<T>(
  latest: bigint,
  read: (fromBlock: bigint, toBlock: bigint) => Promise<readonly T[]>,
  maxPages: number = MAX_PAGES,
): Promise<LogScan<T>> {
  const pages: { from: bigint; to: bigint }[] = [];
  for (let to = latest; to >= DEPLOY_BLOCK && pages.length < maxPages; ) {
    const from = to - DEPLOY_BLOCK >= LOG_RANGE ? to - LOG_RANGE + 1n : DEPLOY_BLOCK;
    pages.push({ from, to });
    if (from === DEPLOY_BLOCK || from === 0n) break;
    to = from - 1n;
  }
  // A node that was reset can be behind the configured deployment block.
  if (pages.length === 0) return { items: [], partial: false };

  const items: T[] = [];
  let partial = pages[pages.length - 1].from > DEPLOY_BLOCK;
  for (let i = 0; i < pages.length; i += CONCURRENCY) {
    const results = await Promise.allSettled(pages.slice(i, i + CONCURRENCY).map(({ from, to }) => read(from, to)));
    if (i === 0 && results[0].status === 'rejected') throw results[0].reason;
    for (const result of results) {
      if (result.status === 'fulfilled') items.push(...result.value);
      else partial = true;
    }
    if (results.every((result) => result.status === 'rejected')) break;
  }
  return { items, partial };
}

/**
 * A short block range that contains every block with the given timestamp.
 *
 * The registry records when a file was minted but not in which block. Block
 * times are steady, so interpolating between two known blocks lands close, and
 * halving the bracket whenever that stalls keeps the worst case logarithmic.
 */
export async function blocksAtTime(
  timestamp: bigint,
  latest: { number: bigint; timestamp: bigint },
  timestampOf: (block: bigint) => Promise<bigint>,
): Promise<{ fromBlock: bigint; toBlock: bigint }> {
  /** Blocks on either side of a hit. Fast chains put several blocks in one second. */
  const margin = 20n;
  const around = (block: bigint) => ({
    fromBlock: block > DEPLOY_BLOCK + margin ? block - margin : DEPLOY_BLOCK,
    toBlock: block + margin < latest.number ? block + margin : latest.number,
  });
  if (timestamp >= latest.timestamp) return around(latest.number);

  let lo = { number: DEPLOY_BLOCK, timestamp: await timestampOf(DEPLOY_BLOCK) };
  let hi = latest;
  if (timestamp <= lo.timestamp) return around(lo.number);

  for (let round = 0; hi.number - lo.number > margin; round++) {
    const span = hi.number - lo.number;
    const elapsed = hi.timestamp - lo.timestamp;
    const guess =
      round % 3 === 2 || elapsed === 0n
        ? lo.number + span / 2n
        : lo.number + (span * (timestamp - lo.timestamp)) / elapsed;
    const number = guess <= lo.number ? lo.number + 1n : guess >= hi.number ? hi.number - 1n : guess;
    const at = await timestampOf(number);
    if (at === timestamp) return around(number);
    if (at < timestamp) lo = { number, timestamp: at };
    else hi = { number, timestamp: at };
  }
  return { fromBlock: around(lo.number).fromBlock, toBlock: around(hi.number).toBlock };
}

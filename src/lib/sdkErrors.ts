/**
 * Readable messages for failures coming out of the `@notareum/sdk` v1.0
 * registry and verification clients (which wrap ethers).
 */

const REJECTED = /ACTION_REJECTED|user rejected|rejected the request/i;

// The contract has no such function, or returned data in a different shape.
const NOT_ANSWERED = /missing revert data|could not decode result data|BAD_DATA|no data present|function selector was not recognized|no matching (function|fragment)/i;

// The contract reverted with a custom error the SDK's ABI does not list.
const UNKNOWN_REVERT = /unknown custom error/i;

const V1_NOTE = 'This screen uses the v1.0 registry interface, which a network running a newer registry does not expose.';

export function describeSdkError(err: unknown, fallback = 'The call failed.'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  // ethers appends the whole transaction after " (action=...". Only the summary matters.
  const summary = raw.split('\n')[0].split(' (action=')[0].trim();

  if (REJECTED.test(raw)) return 'The request was rejected in the wallet.';
  if (UNKNOWN_REVERT.test(summary)) {
    return `The contract rejected the call with an error this version of the dApp does not recognise. ${V1_NOTE}`;
  }
  if (NOT_ANSWERED.test(summary)) {
    return `The contract on this network did not answer this call. ${V1_NOTE}`;
  }
  if (!summary) return fallback;
  return summary.length > 220 ? `${summary.slice(0, 220)}…` : summary;
}

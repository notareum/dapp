/**
 * Turns a failed contract call into a sentence a person can act on.
 *
 * Reverts are decoded against the custom errors of every Notareum contract, so
 * an error raised by the token inside a staking call still reads properly.
 */

import {
  NotareumConformanceGateABI,
  NotareumNOTATokenABI,
  NotareumNotaRegistryABI,
  NotareumSlashingManagerABI,
  NotareumValidatorStakingABI,
  NotareumVeNOTAABI,
  NotareumVerificationEngineABI,
  describeGateRule,
} from '@notareum/sdk';
import {
  BaseError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  formatEther,
  type Abi,
  type Hex,
} from 'viem';

type AbiError = Extract<Abi[number], { type: 'error' }>;

function errorsOf(abi: Abi): AbiError[] {
  return abi.filter((item): item is AbiError => item.type === 'error');
}

/** Every custom error the protocol contracts can raise, deduplicated by signature. */
export const PROTOCOL_ERRORS: AbiError[] = (() => {
  const seen = new Set<string>();
  const all: AbiError[] = [];
  for (const abi of [
    NotareumNOTATokenABI,
    NotareumValidatorStakingABI,
    NotareumVeNOTAABI,
    NotareumSlashingManagerABI,
    NotareumNotaRegistryABI,
    NotareumConformanceGateABI,
    NotareumVerificationEngineABI,
  ] as Abi[]) {
    for (const e of errorsOf(abi)) {
      const key = `${e.name}(${e.inputs.map((i) => i.type).join(',')})`;
      if (!seen.has(key)) {
        seen.add(key);
        all.push(e);
      }
    }
  }
  return all;
})();

function nota(value: unknown): string {
  try {
    const n = Number.parseFloat(formatEther(value as bigint));
    return `${n.toLocaleString('en-US', { maximumFractionDigits: 4 })} NOTA`;
  } catch {
    return 'NOTA';
  }
}

function when(seconds: unknown): string {
  try {
    return new Date(Number(seconds as bigint) * 1000).toLocaleString();
  } catch {
    return 'later';
  }
}

type Describe = (args: readonly unknown[]) => string;

const MESSAGES: Record<string, Describe> = {
  // ERC-20 (NOTA token)
  ERC20InsufficientBalance: (a) => `Not enough NOTA. This needs ${nota(a[2])} and the wallet holds ${nota(a[1])}.`,
  ERC20InsufficientAllowance: (a) => `The NOTA allowance is too low (${nota(a[1])} approved, ${nota(a[2])} needed). Approve first.`,
  // Validator staking
  ZeroAmount: () => 'Enter an amount greater than zero.',
  BelowMinimumStake: (a) => `Total stake would be ${nota(a[0])}. The minimum to become a validator is ${nota(a[1])}.`,
  NotAValidator: () => 'That address has no active validator stake.',
  NothingToUnstake: () => 'There is nothing to unstake.',
  NothingToClaim: () => 'There is nothing to claim yet.',
  UnbondingNotComplete: (a) => `Unbonding is not finished. It releases on ${when(a[0])}.`,
  InsufficientStake: (a) => `You asked to unstake ${nota(a[0])} but only ${nota(a[1])} is staked.`,
  DailyLimitExceeded: () => 'The validator has reached its daily verification limit.',
  // veNOTA
  DurationTooShort: () => 'The lock is too short. The minimum is 91 days.',
  DurationTooLong: () => 'The lock is too long. The maximum is 1,461 days (4 years).',
  NotLockOwner: () => 'This wallet does not own that lock.',
  LockNotExpired: (a) => `The lock has not expired. It unlocks on ${when(a[1])}.`,
  NewDurationNotLonger: (a) => `The new duration must end after the current expiry (${when(a[1])}).`,
  // Slashing manager
  InvalidEvidence: () => 'Evidence is required.',
  DisputeNotFound: () => 'No dispute with that ID.',
  DisputeAlreadyResolved: () => 'That dispute is already resolved.',
  // Registry and Conformance Gate
  ConformanceFailed: (a) => `The Conformance Gate refused this content (rule G${Number(a[0])}): ${describeGateRule(Number(a[0]))}.`,
  ConformanceGateNotSet: () => 'The registry has no Conformance Gate installed yet, so nothing can be minted.',
  UnknownResourceType: (a) => `"${String(a[0])}" is not a resource type the registry knows.`,
  NotaNotFound: () => 'The registry has no file with that notaId.',
  NotIssuer: () => 'Only the account that issued a file can do that.',
  InvalidStatusTransition: () => "The file's current status does not allow that.",
  CanonicalSlotTaken: () => 'Another issuer already holds the verified file for this resource.',
  // Verification engine
  NotVerifiable: () =>
    "This file cannot be submitted for verification. It must be registered, not expired, its issuer's current file for the resource, and no other issuer may hold the verified file for that resource.",
  AlreadyPendingVerification: () => 'A verification request is already open for this file.',
  AlreadyVoted: () => 'This validator has already attested on this request.',
  RequestNotFound: () => 'There is no open verification request for this file.',
  RequestAlreadyResolved: () => 'That verification request is already resolved.',
  // Shared
  ZeroAddress: () => 'An address is required.',
  EnforcedPause: () => 'This contract is paused.',
  AccessManagedUnauthorized: () => 'This wallet is not authorised to do that.',
};

/** The sentence for a decoded custom error, whichever library decoded it. */
export function describeRevert(name: string, args: readonly unknown[]): string {
  const describe = MESSAGES[name];
  return describe ? describe(args) : `The contract rejected the call (${name}).`;
}

function decodeRaw(data: Hex | undefined): { name: string; args: readonly unknown[] } | null {
  if (!data || data === '0x') return null;
  try {
    const decoded = decodeErrorResult({ abi: PROTOCOL_ERRORS, data });
    return { name: decoded.errorName, args: (decoded.args ?? []) as readonly unknown[] };
  } catch {
    return null;
  }
}

export function describeError(err: unknown): string {
  if (err instanceof BaseError) {
    const rejected = err.walk(
      (e) => (e as { code?: number }).code === 4001 || (e as Error).name === 'UserRejectedRequestError',
    );
    if (rejected) return 'The request was rejected in the wallet.';

    const reverted = err.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    if (reverted) {
      const known =
        reverted.data?.errorName !== undefined
          ? { name: reverted.data.errorName, args: (reverted.data.args ?? []) as readonly unknown[] }
          : decodeRaw(reverted.raw);
      if (known) return describeRevert(known.name, known.args);
      if (reverted.reason) return `The contract rejected the call: ${reverted.reason}`;
      if (!reverted.raw || reverted.raw === '0x') {
        return 'The call reverted without a reason. The contract at this address may not support it.';
      }
    }
    return err.shortMessage || err.message.split('\n')[0];
  }
  if (err instanceof Error) return err.message.split('\n')[0] || 'Something went wrong.';
  return 'Something went wrong.';
}

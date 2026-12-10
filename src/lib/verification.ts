/**
 * Social verification arithmetic, mirrored from NotareumVerificationEngine.sol.
 *
 * Quorums and thresholds are constants of the engine. Every validator's vote
 * counts as one, and a request resolves on the attestation that completes its
 * quorum.
 */

/** Attestations a request needs before it resolves, by level. */
export const QUORUM: Record<number, number> = { 0: 3, 1: 7, 2: 15 };

/** Share of a resolved request's attestations that must approve, in basis points, by level. */
export const THRESHOLD_BPS: Record<number, number> = { 0: 6700, 1: 7500, 2: 7500 };

export function quorumFor(level: number): number {
  return QUORUM[level] ?? QUORUM[0];
}

export function thresholdFor(level: number): number {
  return THRESHOLD_BPS[level] ?? THRESHOLD_BPS[0];
}

/**
 * Approvals a request needs, out of its quorum, to resolve as verified. The
 * engine compares `approvals * 10000 / total` with the threshold, so a BASIC
 * request needs all 3 (2 of 3 is 66.66%, under 67%), ENHANCED 6 of 7 and
 * INSTITUTIONAL 12 of 15.
 */
export function approvalsNeeded(level: number): number {
  return Math.ceil((quorumFor(level) * thresholdFor(level)) / 10_000);
}

export interface Tally {
  quorum: number;
  /** Attestations still missing before the request resolves. */
  remaining: number;
  /** Approvals the request needs in total to end as verified. */
  needed: number;
  /** False once enough validators have rejected that the approvals needed can no longer be reached. */
  canStillVerify: boolean;
}

/** Where an open request stands. */
export function tally(level: number, approvals: number, rejections: number): Tally {
  const quorum = quorumFor(level);
  const needed = approvalsNeeded(level);
  return {
    quorum,
    remaining: Math.max(0, quorum - approvals - rejections),
    needed,
    canStillVerify: quorum - rejections >= needed,
  };
}

/**
 * veNOTA constants and voting-power maths, mirrored from NotareumVeNOTA.sol.
 *
 * The contract computes, per lock:
 *
 *   power = amount * timeRemaining * MAX_MULTIPLIER / MAX_DURATION
 *
 * So a fresh 4-year lock carries 10x its amount, a fresh 91-day lock about
 * 0.62x, and every lock decays linearly to zero at its expiry.
 */

export const DAY = 86400n;
export const MIN_DURATION = 91n * DAY;
export const MAX_DURATION = 1461n * DAY;
export const MAX_MULTIPLIER = 10n;

export const DURATIONS = [
  { label: '3 months', seconds: 91n * DAY },
  { label: '6 months', seconds: 182n * DAY },
  { label: '1 year', seconds: 365n * DAY },
  { label: '2 years', seconds: 730n * DAY },
  { label: '4 years', seconds: 1461n * DAY },
] as const;

/** Voting power of `amount` with `timeRemaining` seconds left on the lock. */
export function votingPowerFor(amount: bigint, timeRemaining: bigint): bigint {
  if (amount <= 0n || timeRemaining <= 0n) return 0n;
  const capped = timeRemaining > MAX_DURATION ? MAX_DURATION : timeRemaining;
  return (amount * capped * MAX_MULTIPLIER) / MAX_DURATION;
}

/** Multiplier for a remaining time, e.g. 10 for four years and 0.62 for 91 days. */
export function multiplierFor(timeRemaining: bigint): number {
  if (timeRemaining <= 0n) return 0;
  const capped = timeRemaining > MAX_DURATION ? MAX_DURATION : timeRemaining;
  return Number((capped * MAX_MULTIPLIER * 10_000n) / MAX_DURATION) / 10_000;
}

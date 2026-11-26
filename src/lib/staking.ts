/**
 * Validator staking constants, mirrored from NotareumValidatorStaking.sol.
 *
 * Tier values follow the contract's `Tier` enum (NONE, BASIC, PROFESSIONAL,
 * ENTERPRISE, INSTITUTIONAL), which the SDK exports as `StakingTier`.
 */

import { StakingTier } from '@notareum/sdk';

export const ONE_NOTA = 10n ** 18n;

/** Tokens leave unbonding 14 days after an unstake request. */
export const UNBONDING_PERIOD_DAYS = 14;

export interface TierSpec {
  tier: StakingTier;
  label: string;
  /** Minimum total stake for the tier, in wei. */
  min: bigint;
  /** Verifications per day, or `null` for no limit. */
  dailyLimit: bigint | null;
  /** Share of stake slashed on a guilty verdict, in basis points. */
  slashBps: number;
  /** Reward multiplier, in thousandths (1000 = 1x). */
  rewardMul: number;
}

export const TIERS: TierSpec[] = [
  { tier: StakingTier.BASIC, label: 'Basic', min: 10_000n * ONE_NOTA, dailyLimit: 100n, slashBps: 2500, rewardMul: 1000 },
  { tier: StakingTier.PROFESSIONAL, label: 'Professional', min: 50_000n * ONE_NOTA, dailyLimit: 500n, slashBps: 3500, rewardMul: 1500 },
  { tier: StakingTier.ENTERPRISE, label: 'Enterprise', min: 250_000n * ONE_NOTA, dailyLimit: 2500n, slashBps: 5000, rewardMul: 2500 },
  { tier: StakingTier.INSTITUTIONAL, label: 'Institutional', min: 1_000_000n * ONE_NOTA, dailyLimit: null, slashBps: 7500, rewardMul: 4000 },
];

export const TIER_LABEL: Record<number, string> = {
  [StakingTier.NONE]: 'None',
  ...Object.fromEntries(TIERS.map((t) => [t.tier, t.label])),
};

/** Lowest stake that makes a validator. */
export const MIN_STAKE = TIERS[0].min;

export function tierSpec(tier: number): TierSpec | undefined {
  return TIERS.find((t) => t.tier === tier);
}

/** The tier a total stake earns (same thresholds as the contract). */
export function tierFor(amount: bigint): StakingTier {
  let tier = StakingTier.NONE;
  for (const t of TIERS) {
    if (amount >= t.min) tier = t.tier;
  }
  return tier;
}

export function dailyLimitLabel(tier: number): string {
  const spec = tierSpec(tier);
  if (!spec) return '0';
  return spec.dailyLimit === null ? 'Unlimited' : spec.dailyLimit.toLocaleString('en-US');
}

/**
 * Verifications left today. The contract resets its counter lazily, on the
 * first verification of a new day, so a stale counter counts as zero used.
 */
export function dailyRemaining(
  tier: number,
  dailyVerifications: bigint,
  lastResetDay: bigint,
  nowSeconds: bigint,
): bigint | null {
  const spec = tierSpec(tier);
  if (!spec) return 0n;
  if (spec.dailyLimit === null) return null;
  const today = nowSeconds / 86400n;
  const used = lastResetDay < today ? 0n : dailyVerifications;
  return used >= spec.dailyLimit ? 0n : spec.dailyLimit - used;
}

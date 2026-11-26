'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatEther } from 'viem';
import { useWallet } from '@/hooks/useWallet';
import { NotareumValidatorStakingABI } from '@notareum/sdk';
import InfoRow from '@/components/InfoRow';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import TierBadge from '@/components/TierBadge';
import TxNotice from '@/components/TxNotice';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { EMPTY_POSITION, useStaking } from '@/hooks/useStaking';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatTokenAmount, formatTokenExact, parseTokenAmount } from '@/lib/format';
import { MIN_STAKE, TIERS, UNBONDING_PERIOD_DAYS, dailyLimitLabel, tierFor } from '@/lib/staking';

export default function StakingPage() {
  const { address } = useWallet();
  const staking = useStaking();
  const token = useNotaToken(CONTRACTS.validatorStaking);
  const tx = useTx();

  const [amount, setAmount] = useState('');

  if (!staking.deployed) {
    return (
      <div>
        <PageHeader
          title="Staking"
          description="Stake NOTA to operate as a validator. Higher tiers unlock more daily verifications and reward multipliers."
        />
        <NotDeployed what="Validator staking" />
      </div>
    );
  }

  const position = staking.position ?? EMPTY_POSITION;
  const parsed = parseTokenAmount(amount);
  const stakeAmount = parsed ?? 0n;
  const totalAfter = position.stakedAmount + stakeAmount;
  const projectedTier = tierFor(totalAfter);
  const unbondingTotal = staking.unbonding.filter((r) => !r.claimed).reduce((sum, r) => sum + r.amount, 0n);

  const overBalance = token.balance !== undefined && stakeAmount > token.balance;
  const belowMinimum = stakeAmount > 0n && totalAfter < MIN_STAKE;
  const needsApproval = stakeAmount > 0n && (token.allowance === undefined || token.allowance < stakeAmount);
  const canStake = !!address && !tx.busy && stakeAmount > 0n && !overBalance && !belowMinimum;

  let hint: string | null = null;
  if (amount.trim() !== '' && parsed === null) hint = 'Enter a positive number.';
  else if (overBalance) hint = `That is more than the wallet holds (${formatTokenExact(token.balance, 'NOTA')}).`;
  else if (belowMinimum) hint = `Total stake would be ${formatTokenExact(totalAfter, 'NOTA')}. The minimum is ${formatTokenExact(MIN_STAKE, 'NOTA')}.`;

  async function handleStake(e: React.FormEvent) {
    e.preventDefault();
    if (!canStake) return;
    const approved = await ensureAllowance(tx, CONTRACTS.validatorStaking, stakeAmount, token.allowance);
    if (!approved) return;
    const receipt = await tx.send('Stake', {
      address: CONTRACTS.validatorStaking,
      abi: NotareumValidatorStakingABI,
      functionName: 'stake',
      args: [stakeAmount],
    });
    token.refetch();
    staking.refetch();
    if (receipt) setAmount('');
  }

  return (
    <div>
      <PageHeader
        title="Staking"
        description="Stake NOTA to operate as a validator. Higher tiers unlock more daily verifications and reward multipliers."
        actions={
          <Link href="/staking/position" className="btn-secondary text-sm whitespace-nowrap">
            My position
          </Link>
        }
      />

      {/* Tier thresholds */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {TIERS.map((t) => {
          const current = position.tier === t.tier;
          return (
            <div
              key={t.tier}
              className="glass-panel p-4"
              style={{
                borderColor: current ? 'var(--brand)' : 'var(--card-border)',
                boxShadow: current ? '0 0 0 3px color-mix(in srgb, var(--brand) 18%, transparent)' : undefined,
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <TierBadge tier={t.tier} size="sm" />
                {current && (
                  <span className="text-xs font-medium" style={{ color: 'var(--brand)' }}>
                    Current
                  </span>
                )}
              </div>
              <div className="text-lg font-bold" style={{ color: 'var(--text)' }}>
                {formatTokenExact(t.min)}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                NOTA minimum
              </div>
              <div className="text-xs mt-2 space-y-0.5" style={{ color: 'var(--text-muted)' }}>
                <div>{dailyLimitLabel(t.tier)} verifications / day</div>
                <div>{(t.rewardMul / 1000).toFixed(1)}x rewards · {t.slashBps / 100}% slash</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
        {/* Stake form */}
        <form onSubmit={handleStake} className="glass-panel p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Stake NOTA
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Staking moves NOTA into the validator staking contract. If the contract is not yet approved to pull the
              amount, your wallet asks for an approval first, then for the stake.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="label-field" htmlFor="sa">
                Amount (NOTA)
              </label>
              <button
                type="button"
                className="text-xs font-medium mb-2"
                style={{ color: 'var(--brand)' }}
                disabled={!token.balance}
                onClick={() => token.balance !== undefined && setAmount(formatEther(token.balance))}
              >
                Wallet: {token.balance === undefined ? '…' : formatTokenExact(token.balance, 'NOTA')}
              </button>
            </div>
            <input
              id="sa"
              className="input input-mono"
              inputMode="decimal"
              placeholder="10000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {hint && (
              <p className="text-xs mt-1.5" style={{ color: '#dc2626' }}>
                {hint}
              </p>
            )}
          </div>

          <div
            className="rounded-xl p-4 flex items-center justify-between gap-3"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
          >
            <div>
              <div className="stat-label mb-1">Tier after stake</div>
              <TierBadge tier={projectedTier} size="md" />
            </div>
            <div className="text-right min-w-0">
              <div className="stat-label mb-1">Total staked</div>
              <div className="text-sm font-mono font-semibold truncate" style={{ color: 'var(--text)' }}>
                {formatTokenExact(totalAfter, 'NOTA')}
              </div>
            </div>
          </div>

          <TxNotice tx={tx} />

          <button
            type="submit"
            disabled={!canStake}
            className="btn-primary text-sm"
            style={{ opacity: canStake ? 1 : 0.5, cursor: canStake ? 'pointer' : 'not-allowed' }}
          >
            {tx.busy ? 'Working…' : needsApproval ? 'Approve and stake' : 'Stake'}
          </button>
        </form>

        {/* Summary */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Your stake
          </h2>

          {staking.isError ? (
            <p className="text-sm" style={{ color: '#dc2626' }}>
              Could not read your position from the staking contract on this network.
            </p>
          ) : (
            <div>
              <InfoRow label="Current tier" value={<TierBadge tier={position.tier} size="md" />} />
              <InfoRow label="Staked" value={formatTokenAmount(position.stakedAmount, { symbol: 'NOTA' })} />
              <InfoRow label="Rewards accrued" value={formatTokenAmount(position.rewardsAccrued, { symbol: 'NOTA' })} />
              <InfoRow label="Unbonding" value={formatTokenAmount(unbondingTotal, { symbol: 'NOTA' })} />
            </div>
          )}

          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Unstaking starts a {UNBONDING_PERIOD_DAYS}-day unbonding period before the tokens can be withdrawn. Manage
            rewards and withdrawals under{' '}
            <Link href="/staking/position" style={{ color: 'var(--brand)' }}>
              My position
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

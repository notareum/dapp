'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatEther } from 'viem';
import { useWallet } from '@/hooks/useWallet';
import { NotareumValidatorStakingABI } from '@notareum/sdk';
import InfoRow from '@/components/InfoRow';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import TierBadge from '@/components/TierBadge';
import TxNotice from '@/components/TxNotice';
import { useChainNow } from '@/hooks/useChainNow';
import { useNotaToken } from '@/hooks/useNotaToken';
import { EMPTY_POSITION, useStaking } from '@/hooks/useStaking';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatDateTime, formatDuration, formatTokenAmount, formatTokenExact, parseTokenAmount } from '@/lib/format';
import { MIN_STAKE, UNBONDING_PERIOD_DAYS, dailyRemaining, tierFor, tierSpec } from '@/lib/staking';

const staking = { address: CONTRACTS.validatorStaking, abi: NotareumValidatorStakingABI } as const;

export default function StakingPositionPage() {
  const { address } = useWallet();
  const state = useStaking();
  const token = useNotaToken();
  const { now, refetch: refetchNow } = useChainNow();
  const tx = useTx();

  const [unstakeAmount, setUnstakeAmount] = useState('');

  if (!state.deployed) {
    return (
      <div>
        <PageHeader title="My Position" description="Your validator stake, rewards and unbonding queue." />
        <NotDeployed what="Validator staking" />
      </div>
    );
  }

  const position = state.position ?? EMPTY_POSITION;
  const open = state.unbonding.filter((r) => !r.claimed);
  const ready = open.filter((r) => now >= r.releaseTime);
  const readyTotal = ready.reduce((sum, r) => sum + r.amount, 0n);
  const unbondingTotal = open.reduce((sum, r) => sum + r.amount, 0n);

  const parsed = parseTokenAmount(unstakeAmount);
  const amount = parsed ?? 0n;
  const overStake = amount > position.stakedAmount;
  const remaining = overStake ? 0n : position.stakedAmount - amount;
  const tierAfter = tierFor(remaining);
  const losesValidator = amount > 0n && !overStake && remaining < MIN_STAKE;
  const canUnstake = !!address && !tx.busy && amount > 0n && !overStake;

  const spec = tierSpec(position.tier);
  const left = dailyRemaining(position.tier, position.dailyVerifications, position.lastResetDay, now);
  const accuracy =
    position.accuracyDenominator > 0n
      ? `${((Number(position.accuracyNumerator) / Number(position.accuracyDenominator)) * 100).toFixed(1)}%`
      : '—';

  function refresh() {
    state.refetch();
    token.refetch();
    refetchNow();
  }

  async function handleUnstake(e: React.FormEvent) {
    e.preventDefault();
    if (!canUnstake) return;
    const receipt = await tx.send('Request unstake', { ...staking, functionName: 'requestUnstake', args: [amount] });
    refresh();
    if (receipt) setUnstakeAmount('');
  }

  async function handleComplete() {
    await tx.send('Withdraw unbonded NOTA', { ...staking, functionName: 'completeUnstake' });
    refresh();
  }

  async function handleClaim() {
    await tx.send('Claim rewards', { ...staking, functionName: 'claimRewards' });
    refresh();
  }

  return (
    <div>
      <PageHeader
        title="My Position"
        description="Your validator stake, rewards and unbonding queue."
        actions={
          <Link href="/staking" className="btn-secondary text-sm whitespace-nowrap">
            Stake more
          </Link>
        }
      />

      {state.isError && (
        <div className="text-xs rounded-lg px-3 py-2.5 mb-6" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#dc2626' }}>
          Could not read your position from the staking contract on this network.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatTile label="Staked" value={formatTokenAmount(position.stakedAmount)} hint="NOTA" />
        <div className="glass-panel p-5 min-w-0">
          <div className="stat-label mb-2">Tier</div>
          <TierBadge tier={position.tier} size="lg" />
        </div>
        <StatTile label="Rewards" value={formatTokenAmount(position.rewardsAccrued)} hint="NOTA accrued" />
        <StatTile
          label="Unbonding"
          value={formatTokenAmount(unbondingTotal)}
          hint={readyTotal > 0n ? `${formatTokenAmount(readyTotal)} NOTA ready to withdraw` : 'NOTA'}
        />
      </div>

      <div className="mb-6">
        <TxNotice tx={tx} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Validator record */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Validator record
          </h2>
          <div>
            <InfoRow label="Status" value={position.stakedAmount >= MIN_STAKE ? 'Active validator' : 'Not a validator'} />
            <InfoRow label="Verifications" value={position.verificationCount.toLocaleString('en-US')} />
            <InfoRow label="Accuracy" value={accuracy} />
            <InfoRow
              label="Left today"
              value={spec ? (left === null ? 'Unlimited' : left.toLocaleString('en-US')) : '0'}
              hint={spec && spec.dailyLimit !== null ? `Limit ${spec.dailyLimit.toLocaleString('en-US')} per day` : undefined}
            />
            <InfoRow label="Slash rate" value={spec ? `${spec.slashBps / 100}%` : '—'} hint="Share of stake lost on a guilty verdict" />
            <InfoRow label="Wallet balance" value={token.balance === undefined ? '…' : formatTokenAmount(token.balance, { symbol: 'NOTA' })} />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Rewards: <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>{formatTokenExact(position.rewardsAccrued, 'NOTA')}</span>
            </div>
            <button
              type="button"
              onClick={handleClaim}
              disabled={!address || tx.busy || position.rewardsAccrued === 0n}
              className="btn-secondary text-sm"
              style={{ opacity: !address || tx.busy || position.rewardsAccrued === 0n ? 0.5 : 1 }}
            >
              Claim rewards
            </button>
          </div>
        </div>

        {/* Unstake */}
        <form onSubmit={handleUnstake} className="glass-panel p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Unstake
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Unstaked NOTA stops counting towards your tier immediately and can be withdrawn after {UNBONDING_PERIOD_DAYS}{' '}
              days.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="label-field" htmlFor="ua">
                Amount (NOTA)
              </label>
              <button
                type="button"
                className="text-xs font-medium mb-2"
                style={{ color: 'var(--brand)' }}
                disabled={position.stakedAmount === 0n}
                onClick={() => setUnstakeAmount(formatEther(position.stakedAmount))}
              >
                Staked: {formatTokenExact(position.stakedAmount, 'NOTA')}
              </button>
            </div>
            <input
              id="ua"
              className="input input-mono"
              inputMode="decimal"
              placeholder="0"
              value={unstakeAmount}
              onChange={(e) => setUnstakeAmount(e.target.value)}
            />
            {unstakeAmount.trim() !== '' && parsed === null && (
              <p className="text-xs mt-1.5" style={{ color: '#dc2626' }}>
                Enter a positive number.
              </p>
            )}
            {overStake && (
              <p className="text-xs mt-1.5" style={{ color: '#dc2626' }}>
                That is more than you have staked.
              </p>
            )}
          </div>

          <div
            className="rounded-xl p-4 flex items-center justify-between gap-3"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
          >
            <div>
              <div className="stat-label mb-1">Tier after unstake</div>
              <TierBadge tier={tierAfter} size="md" />
            </div>
            <div className="text-right min-w-0">
              <div className="stat-label mb-1">Remaining stake</div>
              <div className="text-sm font-mono font-semibold truncate" style={{ color: 'var(--text)' }}>
                {formatTokenExact(remaining, 'NOTA')}
              </div>
            </div>
          </div>

          {losesValidator && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              This leaves less than {formatTokenExact(MIN_STAKE, 'NOTA')} staked, so the wallet stops being a validator.
            </p>
          )}

          <button
            type="submit"
            disabled={!canUnstake}
            className="btn-primary text-sm"
            style={{ opacity: canUnstake ? 1 : 0.5, cursor: canUnstake ? 'pointer' : 'not-allowed' }}
          >
            {tx.busy ? 'Working…' : 'Request unstake'}
          </button>
        </form>
      </div>

      {/* Unbonding queue */}
      <section className="glass-panel p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Unbonding queue
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Withdrawing collects every request that has finished unbonding in one transaction.
            </p>
          </div>
          <button
            type="button"
            onClick={handleComplete}
            disabled={!address || tx.busy || readyTotal === 0n}
            className="btn-primary text-sm whitespace-nowrap flex-shrink-0"
            style={{ opacity: !address || tx.busy || readyTotal === 0n ? 0.5 : 1 }}
          >
            {readyTotal > 0n ? `Withdraw ${formatTokenAmount(readyTotal, { symbol: 'NOTA' })}` : 'Nothing to withdraw'}
          </button>
        </div>

        {state.unbonding.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No unstake requests.
          </p>
        ) : (
          <div className="space-y-2">
            {[...state.unbonding].reverse().map((r) => {
              const isReady = !r.claimed && now >= r.releaseTime;
              const status = r.claimed ? 'Withdrawn' : isReady ? 'Ready' : `Unbonding · ${formatDuration(r.releaseTime - now)} left`;
              const color = r.claimed ? 'var(--text-muted)' : isReady ? '#059669' : 'var(--brand)';
              return (
                <div
                  key={r.index}
                  className="rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', opacity: r.claimed ? 0.6 : 1 }}
                >
                  <div className="font-mono text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {formatTokenExact(r.amount, 'NOTA')}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Releases {formatDateTime(r.releaseTime)}
                  </div>
                  <div className="text-xs font-medium" style={{ color }}>
                    {status}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

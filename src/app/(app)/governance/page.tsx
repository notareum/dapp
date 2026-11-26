'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatEther } from 'viem';
import { useWallet } from '@/hooks/useWallet';
import { NotareumVeNOTAABI } from '@notareum/sdk';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import TxNotice from '@/components/TxNotice';
import { useChainNow } from '@/hooks/useChainNow';
import { useLocks } from '@/hooks/useLocks';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatDate, formatPercent, formatTokenAmount, formatTokenExact, parseTokenAmount } from '@/lib/format';
import { DURATIONS, multiplierFor, votingPowerFor } from '@/lib/venota';

const DESCRIPTION =
  'Lock NOTA to receive veNOTA voting power. A lock starts at up to 10x its amount for a 4-year commitment and decays linearly to zero at expiry.';

export default function GovernancePage() {
  const { address } = useWallet();
  const ve = useLocks();
  const token = useNotaToken(CONTRACTS.veNota);
  const { now, ready: clockReady, refetch: refetchNow } = useChainNow();
  const tx = useTx();

  const [amount, setAmount] = useState('');
  const [durationIdx, setDurationIdx] = useState(2);

  if (!ve.deployed) {
    return (
      <div>
        <PageHeader title="Governance" description={DESCRIPTION} />
        <NotDeployed what="veNOTA governance" />
      </div>
    );
  }

  const duration = DURATIONS[durationIdx].seconds;
  const parsed = parseTokenAmount(amount);
  const lockAmount = parsed ?? 0n;
  const projected = votingPowerFor(lockAmount, duration);
  const multiplier = multiplierFor(duration);

  const locks = ve.data?.locks ?? [];
  const myPower = ve.data?.myPower ?? 0n;
  const totalPower = ve.data?.totalPower ?? 0n;
  const myLocked = locks.reduce((sum, l) => sum + l.amount, 0n);

  const overBalance = token.balance !== undefined && lockAmount > token.balance;
  const needsApproval = lockAmount > 0n && (token.allowance === undefined || token.allowance < lockAmount);
  const canLock = !!address && !tx.busy && lockAmount > 0n && !overBalance;

  async function handleLock(e: React.FormEvent) {
    e.preventDefault();
    if (!canLock) return;
    const approved = await ensureAllowance(tx, CONTRACTS.veNota, lockAmount, token.allowance);
    if (!approved) return;
    const receipt = await tx.send('Create lock', {
      address: CONTRACTS.veNota,
      abi: NotareumVeNOTAABI,
      functionName: 'createLock',
      args: [lockAmount, duration],
    });
    token.refetch();
    ve.refetch();
    refetchNow();
    if (receipt) setAmount('');
  }

  return (
    <div>
      <PageHeader
        title="Governance"
        description={DESCRIPTION}
        actions={
          <Link href="/governance/locks" className="btn-secondary text-sm whitespace-nowrap">
            My locks
          </Link>
        }
      />

      {ve.isError && (
        <div className="text-xs rounded-lg px-3 py-2.5 mb-6" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#dc2626' }}>
          Could not read the veNOTA contract on this network.
        </div>
      )}

      {/* Voting power summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="My voting power" value={formatTokenAmount(myPower)} hint="veNOTA, decaying daily" />
        <StatTile
          label="My locks"
          value={locks.length}
          hint={`${formatTokenAmount(myLocked)} NOTA locked`}
        />
        <StatTile
          label="Total voting power"
          value={formatTokenAmount(totalPower)}
          hint={`Your share: ${formatPercent(myPower, totalPower, 2)}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
        {/* Lock form */}
        <form onSubmit={handleLock} className="glass-panel p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Lock NOTA
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Each lock is minted as a veNOTA NFT. Tokens stay locked for the full duration and can be withdrawn after
              expiry.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="label-field" htmlFor="la">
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
              id="la"
              className="input input-mono"
              inputMode="decimal"
              placeholder="1000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {amount.trim() !== '' && parsed === null && (
              <p className="text-xs mt-1.5" style={{ color: '#dc2626' }}>
                Enter a positive number.
              </p>
            )}
            {overBalance && (
              <p className="text-xs mt-1.5" style={{ color: '#dc2626' }}>
                That is more than the wallet holds ({formatTokenExact(token.balance, 'NOTA')}).
              </p>
            )}
          </div>

          <div>
            <span className="label-field">Duration</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {DURATIONS.map((d, i) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => setDurationIdx(i)}
                  className="px-2 py-2.5 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    background: durationIdx === i ? 'color-mix(in srgb, var(--brand) 12%, transparent)' : 'var(--bg)',
                    color: durationIdx === i ? 'var(--brand)' : 'var(--text-muted)',
                    border: `1px solid ${durationIdx === i ? 'var(--brand)' : 'var(--border)'}`,
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl p-4 grid grid-cols-3 gap-3" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
            <div className="min-w-0">
              <div className="stat-label mb-1">Starting power</div>
              <div className="text-lg font-bold font-mono truncate" style={{ color: 'var(--brand)' }}>
                {formatTokenAmount(projected)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="stat-label mb-1">Multiplier</div>
              <div className="text-lg font-bold" style={{ color: 'var(--text)' }}>
                {multiplier.toFixed(2)}x
              </div>
            </div>
            <div className="min-w-0 text-right">
              <div className="stat-label mb-1">Unlocks</div>
              <div className="text-sm font-semibold mt-1" style={{ color: 'var(--text)' }}>
                {clockReady ? formatDate(now + duration) : '\u2014'}
              </div>
            </div>
          </div>

          <TxNotice tx={tx} />

          <button
            type="submit"
            disabled={!canLock}
            className="btn-primary text-sm"
            style={{ opacity: canLock ? 1 : 0.5, cursor: canLock ? 'pointer' : 'not-allowed' }}
          >
            {tx.busy ? 'Working…' : needsApproval ? 'Approve and lock' : 'Lock NOTA'}
          </button>
        </form>

        {/* How it works */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            How voting power works
          </h2>
          <ul className="space-y-3 text-sm" style={{ color: 'var(--text-body)' }}>
            <li>
              Voting power is the locked amount × 10 × the share of four years still left on the lock. A fresh 4-year
              lock is 10x; a fresh 3-month lock is about 0.62x.
            </li>
            <li>Power falls every second and reaches zero when the lock expires.</li>
            <li>You can add NOTA to a lock or extend it at any time to raise its power again.</li>
            <li>After expiry, withdrawing returns the NOTA and burns the lock NFT.</li>
          </ul>
          <Link href="/governance/locks" className="btn-secondary btn-secondary-fill-hover text-sm w-full justify-center">
            Manage my locks
          </Link>
        </div>
      </div>
    </div>
  );
}

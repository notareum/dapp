'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@/hooks/useWallet';
import { NotareumVeNOTAABI } from '@notareum/sdk';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import TxNotice from '@/components/TxNotice';
import { useChainNow } from '@/hooks/useChainNow';
import { useLocks, type VeLock } from '@/hooks/useLocks';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatDateTime, formatDuration, formatTokenAmount, formatTokenExact, parseTokenAmount } from '@/lib/format';
import { DURATIONS, multiplierFor, votingPowerFor } from '@/lib/venota';

const veNota = { address: CONTRACTS.veNota, abi: NotareumVeNOTAABI } as const;

type Mode = 'add' | 'extend';

export default function GovernanceLocksPage() {
  const { address } = useWallet();
  const ve = useLocks();
  const token = useNotaToken(CONTRACTS.veNota);
  const { now, refetch: refetchNow } = useChainNow();
  const tx = useTx();

  const [open, setOpen] = useState<{ tokenId: bigint; mode: Mode } | null>(null);
  const [addAmount, setAddAmount] = useState('');
  const [extendIdx, setExtendIdx] = useState(DURATIONS.length - 1);

  if (!ve.deployed) {
    return (
      <div>
        <PageHeader title="My Locks" description="Your veNOTA lock positions." />
        <NotDeployed what="veNOTA governance" />
      </div>
    );
  }

  const locks = ve.data?.locks ?? [];
  const myPower = ve.data?.myPower ?? 0n;
  const myLocked = locks.reduce((sum, l) => sum + l.amount, 0n);
  const withdrawable = locks.filter((l) => now >= l.lockEnd).reduce((sum, l) => sum + l.amount, 0n);

  function refresh() {
    ve.refetch();
    token.refetch();
    refetchNow();
  }

  function toggle(tokenId: bigint, mode: Mode) {
    setAddAmount('');
    setOpen((prev) => (prev && prev.tokenId === tokenId && prev.mode === mode ? null : { tokenId, mode }));
  }

  async function handleAdd(lock: VeLock) {
    const amount = parseTokenAmount(addAmount);
    if (!amount) {
      tx.fail('Add NOTA', 'Enter a positive amount.');
      return;
    }
    const approved = await ensureAllowance(tx, CONTRACTS.veNota, amount, token.allowance);
    if (!approved) return;
    const receipt = await tx.send(`Add NOTA to lock #${lock.tokenId}`, {
      ...veNota,
      functionName: 'increaseLockAmount',
      args: [lock.tokenId, amount],
    });
    refresh();
    if (receipt) {
      setAddAmount('');
      setOpen(null);
    }
  }

  async function handleExtend(lock: VeLock) {
    const receipt = await tx.send(`Extend lock #${lock.tokenId}`, {
      ...veNota,
      functionName: 'extendLock',
      args: [lock.tokenId, DURATIONS[extendIdx].seconds],
    });
    refresh();
    if (receipt) setOpen(null);
  }

  async function handleWithdraw(lock: VeLock) {
    await tx.send(`Withdraw lock #${lock.tokenId}`, { ...veNota, functionName: 'withdraw', args: [lock.tokenId] });
    refresh();
  }

  return (
    <div>
      <PageHeader
        title="My Locks"
        description="Each lock is a veNOTA NFT. Add NOTA or extend a lock to raise its voting power, and withdraw once it has expired."
        actions={
          <Link href="/governance" className="btn-secondary text-sm whitespace-nowrap">
            New lock
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Voting power" value={formatTokenAmount(myPower)} hint="veNOTA across all locks" />
        <StatTile label="Locked" value={formatTokenAmount(myLocked)} hint={`NOTA in ${locks.length} lock${locks.length === 1 ? '' : 's'}`} />
        <StatTile label="Withdrawable" value={formatTokenAmount(withdrawable)} hint="NOTA in expired locks" />
      </div>

      <div className="mb-6">
        <TxNotice tx={tx} />
      </div>

      {ve.isError ? (
        <div className="glass-panel p-8 text-center text-sm" style={{ color: '#dc2626' }}>
          Could not read your locks from the veNOTA contract on this network.
        </div>
      ) : ve.isLoading ? (
        <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Loading locks…
        </div>
      ) : locks.length === 0 ? (
        <div className="glass-panel p-10 text-center">
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
            This wallet has no veNOTA locks.
          </p>
          <Link href="/governance" className="btn-primary text-sm">
            Lock NOTA
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {locks.map((lock) => {
            const expired = now >= lock.lockEnd;
            const remaining = expired ? 0n : lock.lockEnd - now;
            const isOpen = open?.tokenId === lock.tokenId;
            const newEnd = now + DURATIONS[extendIdx].seconds;
            const extendValid = newEnd > lock.lockEnd;
            const total = lock.lockEnd - lock.lockStart;
            const elapsedPct = total > 0n ? Math.min(100, Number(((now - lock.lockStart) * 100n) / total)) : 100;

            return (
              <div key={lock.tokenId.toString()} className="glass-panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono px-2 py-0.5 rounded-full" style={{ background: 'var(--brand-fog)', color: 'var(--brand)' }}>
                        Lock #{lock.tokenId.toString()}
                      </span>
                      <span className="text-xs font-medium" style={{ color: expired ? '#059669' : 'var(--text-muted)' }}>
                        {expired ? 'Expired · ready to withdraw' : `${formatDuration(remaining)} left`}
                      </span>
                    </div>
                    <div className="text-xl font-bold font-mono" style={{ color: 'var(--text)' }}>
                      {formatTokenExact(lock.amount, 'NOTA')}
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      Unlocks {formatDateTime(lock.lockEnd)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="stat-label mb-1">Voting power</div>
                    <div className="text-lg font-bold font-mono" style={{ color: 'var(--brand)' }}>
                      {formatTokenAmount(lock.votingPower)}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {multiplierFor(remaining).toFixed(2)}x
                    </div>
                  </div>
                </div>

                {/* Elapsed share of the lock */}
                <div className="h-1.5 rounded-full mt-4 overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.max(0, elapsedPct)}%`, background: 'var(--brand)' }} />
                </div>

                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    className="btn-secondary text-sm"
                    disabled={tx.busy || expired}
                    style={{ opacity: tx.busy || expired ? 0.5 : 1 }}
                    onClick={() => toggle(lock.tokenId, 'add')}
                  >
                    Add NOTA
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-sm"
                    disabled={tx.busy}
                    style={{ opacity: tx.busy ? 0.5 : 1 }}
                    onClick={() => toggle(lock.tokenId, 'extend')}
                  >
                    Extend
                  </button>
                  <button
                    type="button"
                    className="btn-primary text-sm"
                    disabled={!address || tx.busy || !expired}
                    style={{ opacity: !address || tx.busy || !expired ? 0.5 : 1 }}
                    onClick={() => handleWithdraw(lock)}
                  >
                    Withdraw
                  </button>
                </div>

                {isOpen && open?.mode === 'add' && (
                  <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <label className="label-field" htmlFor={`add-${lock.tokenId}`}>
                      NOTA to add (wallet: {formatTokenExact(token.balance, 'NOTA')})
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id={`add-${lock.tokenId}`}
                        className="input input-mono flex-1"
                        inputMode="decimal"
                        placeholder="1000"
                        value={addAmount}
                        onChange={(e) => setAddAmount(e.target.value)}
                      />
                      <button type="button" className="btn-primary text-sm" disabled={tx.busy} onClick={() => handleAdd(lock)}>
                        {tx.busy ? 'Working…' : 'Add to lock'}
                      </button>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Added NOTA unlocks with the rest of this lock. New voting power:{' '}
                      <span className="font-mono" style={{ color: 'var(--text)' }}>
                        {formatTokenAmount(votingPowerFor(lock.amount + (parseTokenAmount(addAmount) ?? 0n), remaining))}
                      </span>
                    </p>
                  </div>
                )}

                {isOpen && open?.mode === 'extend' && (
                  <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <span className="label-field">New duration, counted from now</span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {DURATIONS.map((d, i) => {
                        const valid = now + d.seconds > lock.lockEnd;
                        return (
                          <button
                            key={d.label}
                            type="button"
                            disabled={!valid}
                            onClick={() => setExtendIdx(i)}
                            className="px-2 py-2.5 rounded-lg text-xs font-semibold transition-all"
                            style={{
                              background: extendIdx === i ? 'color-mix(in srgb, var(--brand) 12%, transparent)' : 'var(--bg)',
                              color: extendIdx === i ? 'var(--brand)' : 'var(--text-muted)',
                              border: `1px solid ${extendIdx === i ? 'var(--brand)' : 'var(--border)'}`,
                              opacity: valid ? 1 : 0.4,
                              cursor: valid ? 'pointer' : 'not-allowed',
                            }}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <button
                        type="button"
                        className="btn-primary text-sm"
                        disabled={tx.busy || !extendValid}
                        style={{ opacity: tx.busy || !extendValid ? 0.5 : 1 }}
                        onClick={() => handleExtend(lock)}
                      >
                        {tx.busy ? 'Working…' : 'Extend lock'}
                      </button>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {extendValid ? (
                          <>
                            New expiry {formatDateTime(newEnd)} · voting power{' '}
                            <span className="font-mono" style={{ color: 'var(--text)' }}>
                              {formatTokenAmount(votingPowerFor(lock.amount, DURATIONS[extendIdx].seconds))}
                            </span>
                          </>
                        ) : (
                          'Pick a duration that ends after the current expiry.'
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

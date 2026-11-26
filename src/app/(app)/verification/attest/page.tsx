'use client';

import Link from 'next/link';
import InfoRow from '@/components/InfoRow';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import TierBadge from '@/components/TierBadge';
import AttestPanel from '@/components/verification/AttestPanel';
import { useChainNow } from '@/hooks/useChainNow';
import { EMPTY_POSITION, useStaking } from '@/hooks/useStaking';
import { CONTRACTS, isDeployed } from '@/lib/contracts';
import { formatTokenAmount } from '@/lib/format';
import { MIN_STAKE, dailyRemaining } from '@/lib/staking';

export default function AttestPage() {
  const staking = useStaking();
  const { now } = useChainNow();
  const deployed = isDeployed(CONTRACTS.verificationEngine, CONTRACTS.notaRegistry, CONTRACTS.validatorStaking);

  const position = staking.position ?? EMPTY_POSITION;
  const isValidator = position.stakedAmount >= MIN_STAKE;
  const left = dailyRemaining(position.tier, position.dailyVerifications, position.lastResetDay, now);

  return (
    <div>
      <PageHeader
        title="Attest"
        description="Validators review files with an open verification request and vote to approve or reject them. Honest attestations earn a share of the request fee; wrong ones can be disputed and slashed."
      />

      {deployed ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
          <AttestPanel onAttested={staking.refetch} />

          <div className="glass-panel p-6 space-y-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              Your validator status
            </h2>
            <div>
              <InfoRow label="Status" value={isValidator ? 'Active validator' : 'Not a validator'} />
              <InfoRow label="Tier" value={<TierBadge tier={position.tier} size="sm" />} />
              <InfoRow label="Staked" value={formatTokenAmount(position.stakedAmount, { symbol: 'NOTA' })} />
              <InfoRow
                label="Attestations left today"
                value={isValidator ? (left === null ? 'Unlimited' : left.toLocaleString('en-US')) : '0'}
              />
            </div>
            {!isValidator && (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Only wallets with at least {formatTokenAmount(MIN_STAKE, { symbol: 'NOTA' })} staked can attest.{' '}
                <Link href="/staking" style={{ color: 'var(--brand)' }}>
                  Stake NOTA
                </Link>{' '}
                to become a validator.
              </p>
            )}
          </div>
        </div>
      ) : (
        <NotDeployed what="Attestation" />
      )}
    </div>
  );
}

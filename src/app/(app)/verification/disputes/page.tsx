'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAddress, isAddress, parseEventLogs, stringToHex, zeroAddress, type Address } from 'viem';
import { useConfig, useReadContract } from 'wagmi';
import { useWallet } from '@/hooks/useWallet';
import { getPublicClient, readContracts } from 'wagmi/actions';
import { NotareumSlashingManagerABI, NotareumValidatorStakingABI, StakingTier } from '@notareum/sdk';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import TierBadge from '@/components/TierBadge';
import TxNotice from '@/components/TxNotice';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import { scanLogs } from '@/lib/logs';
import { formatDateTime, formatTokenExact, truncateMiddle } from '@/lib/format';
import { isBytes32 } from '@/lib/resources';
import { MIN_STAKE, ONE_NOTA } from '@/lib/staking';

const slashing = { address: CONTRACTS.slashingManager, abi: NotareumSlashingManagerABI, chainId: CHAIN.id } as const;

// Bonds are constants of NotareumSlashingManager, chosen by the reported validator's tier.
const BONDS = [
  { label: 'Basic validator', bond: 1_000n * ONE_NOTA },
  { label: 'Professional validator', bond: 5_000n * ONE_NOTA },
  { label: 'Enterprise or Institutional', bond: 25_000n * ONE_NOTA },
];

function bondForTier(tier: number): bigint {
  if (tier === StakingTier.INSTITUTIONAL || tier === StakingTier.ENTERPRISE) return BONDS[2].bond;
  if (tier === StakingTier.PROFESSIONAL) return BONDS[1].bond;
  return BONDS[0].bond;
}

// NotareumSlashingManager.DisputeStatus
const STATUS: Record<number, { label: string; color: string }> = {
  0: { label: 'Open', color: 'var(--brand)' },
  1: { label: 'Upheld: validator slashed', color: '#059669' },
  2: { label: 'Rejected: bond burned', color: '#dc2626' },
  3: { label: 'Dismissed: bond returned', color: 'var(--text-muted)' },
};

interface DisputeRow {
  id: bigint;
  validator: Address;
  resourceId: string;
  bondAmount: bigint;
  status: number;
  createdAt: bigint;
}

export default function DisputesPage() {
  const { address } = useWallet();
  const config = useConfig();
  const token = useNotaToken(CONTRACTS.slashingManager);
  const tx = useTx();

  const [validator, setValidator] = useState('');
  const [resourceId, setResourceId] = useState('');
  const [evidence, setEvidence] = useState('');
  const [filedId, setFiledId] = useState<bigint | null>(null);

  const deployed = isDeployed(CONTRACTS.slashingManager, CONTRACTS.validatorStaking, CONTRACTS.notaToken);
  // Any 20-byte hex address is accepted, whatever its letter case. The stake lookup below
  // is what confirms it is the validator the reporter means.
  const validatorAddress: Address | undefined = isAddress(validator.trim(), { strict: false })
    ? getAddress(validator.trim())
    : undefined;

  // The reported validator's stake decides whether a dispute can be filed and which bond applies.
  const target = useReadContract({
    address: CONTRACTS.validatorStaking,
    abi: NotareumValidatorStakingABI,
    functionName: 'getValidatorInfo',
    args: [validatorAddress ?? zeroAddress],
    chainId: CHAIN.id,
    query: { enabled: deployed && !!validatorAddress },
  });

  // Disputes this wallet filed, found through the DisputeReported event.
  const mine = useQuery<{ rows: DisputeRow[]; partial: boolean }>({
    queryKey: ['disputes', CHAIN.id, CONTRACTS.slashingManager, address ?? null],
    enabled: deployed && !!address,
    retry: false,
    queryFn: async () => {
      const client = getPublicClient(config, { chainId: CHAIN.id });
      if (!client || !address) return { rows: [], partial: false };
      const { items: logs, partial } = await scanLogs(await client.getBlockNumber(), (fromBlock, toBlock) =>
        client.getContractEvents({
          address: CONTRACTS.slashingManager,
          abi: NotareumSlashingManagerABI,
          eventName: 'DisputeReported',
          args: { reporter: address },
          fromBlock,
          toBlock,
        }),
      );
      const ids = logs.map((l) => l.args.disputeId).filter((id): id is bigint => id !== undefined);
      if (ids.length === 0) return { rows: [], partial };
      ids.sort((a, b) => (a === b ? 0 : a > b ? -1 : 1));
      const disputes = await readContracts(config, {
        allowFailure: false,
        contracts: ids.map((id) => ({ ...slashing, functionName: 'getDispute' as const, args: [id] as const })),
      });
      const rows = ids.map((id, i) => {
        const d = disputes[i];
        return {
          id,
          validator: d.validator,
          resourceId: d.resourceId,
          bondAmount: d.bondAmount,
          status: Number(d.status),
          createdAt: d.createdAt,
        };
      });
      return { rows, partial };
    },
  });

  if (!deployed) {
    return (
      <div>
        <PageHeader
          title="Disputes"
          description="Challenge a validator's attestation by submitting evidence and posting a NOTA bond."
        />
        <NotDeployed what="Dispute filing" />
      </div>
    );
  }

  const targetStake = target.data?.stakedAmount ?? 0n;
  const targetTier = target.data ? Number(target.data.tier) : 0;
  const targetIsValidator = !!validatorAddress && target.isSuccess && targetStake >= MIN_STAKE;
  const bond = bondForTier(targetTier);
  const shortOfBond = targetIsValidator && token.balance !== undefined && token.balance < bond;

  const validatorError =
    validator.trim() !== '' && !validatorAddress
      ? 'Enter a valid address.'
      : validatorAddress && target.isSuccess && !targetIsValidator
        ? 'That address is not an active validator, so there is nothing to dispute.'
        : null;
  const resourceError = resourceId.trim() !== '' && !isBytes32(resourceId) ? 'Resource ID must be a 32-byte hex string.' : null;

  const canSubmit =
    !!address && !tx.busy && targetIsValidator && isBytes32(resourceId) && evidence.trim() !== '' && !shortOfBond;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !validatorAddress) return;
    setFiledId(null);
    const approved = await ensureAllowance(tx, CONTRACTS.slashingManager, bond, token.allowance);
    if (!approved) return;
    const receipt = await tx.send('File dispute', {
      address: CONTRACTS.slashingManager,
      abi: NotareumSlashingManagerABI,
      functionName: 'reportValidator',
      args: [validatorAddress, resourceId.trim() as `0x${string}`, stringToHex(evidence.trim())],
    });
    token.refetch();
    if (!receipt) return;
    const [reported] = parseEventLogs({ abi: NotareumSlashingManagerABI, eventName: 'DisputeReported', logs: receipt.logs });
    setFiledId(reported?.args.disputeId ?? null);
    setValidator('');
    setResourceId('');
    setEvidence('');
    void mine.refetch();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Disputes"
        description="Challenge a validator's attestation by submitting evidence and posting a NOTA bond."
      />

      {/* How disputes work */}
      <div className="glass-panel p-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          How Dispute Resolution Works
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              title: 'Report a validator',
              body: 'Name the validator, the resource they attested to, and your evidence. A NOTA bond is taken from your wallet to deter frivolous claims.',
            },
            {
              title: 'Arbitration review',
              body: 'An arbitrator with the slashing role reviews the evidence and the on-chain record, then resolves or dismisses the dispute.',
            },
            {
              title: 'Verdict',
              body: 'Upheld: the validator is slashed at their tier rate and your bond is returned with a reward of up to 10% of the slashed amount. Rejected: your bond is burned. Dismissed: your bond is returned.',
            },
          ].map((step, i) => (
            <div key={step.title} className="rounded-xl p-4" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
                  style={{ background: 'var(--brand)' }}
                >
                  {i + 1}
                </span>
                <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  {step.title}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bond by validator tier */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {BONDS.map((b) => (
          <div key={b.label} className="glass-panel p-5">
            <div className="stat-label mb-1.5">Bond · {b.label}</div>
            <div className="stat-value">{formatTokenExact(b.bond, 'NOTA')}</div>
          </div>
        ))}
      </div>

      {/* Submit dispute form */}
      <div className="glass-panel p-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          File a Dispute
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
          <div>
            <label className="label-field" htmlFor="dv">
              Validator address
            </label>
            <input
              id="dv"
              type="text"
              className="input input-mono"
              placeholder="0x..."
              value={validator}
              onChange={(e) => setValidator(e.target.value)}
            />
            {validatorError ? (
              <p className="text-xs mt-1" style={{ color: '#dc2626' }}>
                {validatorError}
              </p>
            ) : targetIsValidator ? (
              <p className="text-xs mt-1.5 flex flex-wrap items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                <TierBadge tier={targetTier} size="sm" />
                <span>
                  Staked {formatTokenExact(targetStake, 'NOTA')} · bond required{' '}
                  <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>
                    {formatTokenExact(bond, 'NOTA')}
                  </span>
                </span>
              </p>
            ) : (
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                The validator whose attestation you are disputing.
              </p>
            )}
          </div>

          <div>
            <label className="label-field" htmlFor="dr">
              Resource ID
            </label>
            <input
              id="dr"
              type="text"
              className="input input-mono"
              placeholder="0x...32 bytes"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
            />
            <p className="text-xs mt-1" style={{ color: resourceError ? '#dc2626' : 'var(--text-muted)' }}>
              {resourceError ?? 'The bytes32 ID of the resource the attestation was about.'}
            </p>
          </div>

          <div>
            <label className="label-field" htmlFor="de">
              Evidence
            </label>
            <textarea
              id="de"
              className="input"
              rows={4}
              placeholder="Describe the issue and reference the supporting evidence (transaction hashes, links)."
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              style={{ resize: 'vertical' }}
            />
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              This text is sent in the transaction and is public. The contract stores its hash.
            </p>
          </div>

          {shortOfBond && (
            <p className="text-xs" style={{ color: '#dc2626' }}>
              The wallet holds {formatTokenExact(token.balance, 'NOTA')}, which is less than the{' '}
              {formatTokenExact(bond, 'NOTA')} bond.
            </p>
          )}

          <TxNotice tx={tx} />

          {filedId !== null && (
            <div className="text-xs rounded-lg px-3 py-2.5" style={{ background: 'rgba(5, 150, 105, 0.12)', color: '#059669' }}>
              Dispute #{filedId.toString()} is open.
            </div>
          )}

          <button
            type="submit"
            className="btn-primary text-sm"
            disabled={!canSubmit}
            style={{ opacity: canSubmit ? 1 : 0.5, cursor: canSubmit ? 'pointer' : 'not-allowed' }}
          >
            {tx.busy
              ? 'Working…'
              : targetIsValidator
                ? `Post ${formatTokenExact(bond, 'NOTA')} bond and file`
                : 'File dispute'}
          </button>
        </form>
      </div>

      {/* My disputes */}
      <div className="glass-panel p-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          My Disputes
        </h2>
        {mine.isLoading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading…
          </p>
        ) : mine.isError ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Dispute history could not be loaded from this RPC endpoint, which may limit how far back event logs can be
            read. Disputes you file still appear on-chain.
          </p>
        ) : !mine.data || mine.data.rows.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {mine.data?.partial
              ? 'No disputes filed from this wallet in the history this RPC endpoint serves, which is incomplete.'
              : 'No disputes filed from this wallet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {mine.data.rows.map((d) => {
              const status = STATUS[d.status] ?? STATUS[0];
              return (
                <div key={d.id.toString()} className="rounded-xl p-4" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                      Dispute #{d.id.toString()}
                    </span>
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full"
                      style={{ background: `color-mix(in srgb, ${status.color} 12%, transparent)`, color: status.color }}
                    >
                      {status.label}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    <span>validator {truncateMiddle(d.validator, 10, 8)}</span>
                    <span>resource {truncateMiddle(d.resourceId, 12, 10)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span>Bond: {formatTokenExact(d.bondAmount, 'NOTA')}</span>
                    <span>Filed: {formatDateTime(d.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

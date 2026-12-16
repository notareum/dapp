'use client';

import { useState } from 'react';
import { NotareumNOTATokenABI, NotareumVeNOTAABI } from '@notareum/sdk';
import { useReadContracts } from 'wagmi';
import PageHeader from '@/components/PageHeader';
import ResourceCard from '@/components/ResourceCard';
import StatTile from '@/components/StatTile';
import { useNetworkLabel } from '@/hooks/useNetwork';
import { ACTIVITY_WINDOW, useRecentActivity } from '@/hooks/useRecentActivity';
import { useRegistryLookup } from '@/hooks/useRegistryLookup';
import { CHAIN, CONTRACTS, isDeployed, txUrl } from '@/lib/contracts';
import { formatTokenAmount, truncateMiddle } from '@/lib/format';

const token = { address: CONTRACTS.notaToken, abi: NotareumNOTATokenABI, chainId: CHAIN.id } as const;
const veNota = { address: CONTRACTS.veNota, abi: NotareumVeNOTAABI, chainId: CHAIN.id } as const;

export default function ExplorerPage() {
  const network = useNetworkLabel();
  const { lookup, result, busy, error } = useRegistryLookup();
  const [query, setQuery] = useState('');

  const registryDeployed = isDeployed(CONTRACTS.notaRegistry);
  const tokenDeployed = isDeployed(CONTRACTS.notaToken);
  const stakingDeployed = isDeployed(CONTRACTS.notaToken, CONTRACTS.validatorStaking);
  const veDeployed = isDeployed(CONTRACTS.notaToken, CONTRACTS.veNota);

  const stats = useReadContracts({
    allowFailure: true,
    contracts: [
      { ...token, functionName: 'totalSupply' },
      { ...token, functionName: 'balanceOf', args: [CONTRACTS.validatorStaking] },
      { ...token, functionName: 'balanceOf', args: [CONTRACTS.veNota] },
      { ...veNota, functionName: 'totalSupply' },
      { ...veNota, functionName: 'totalVotingPower' },
    ],
    query: { enabled: tokenDeployed },
  });
  const activity = useRecentActivity();

  function value(index: number, available: boolean): bigint | undefined {
    const entry = stats.data?.[index];
    return available && entry?.status === 'success' ? (entry.result as bigint) : undefined;
  }

  const supply = value(0, tokenDeployed);
  const staked = value(1, stakingDeployed);
  const locked = value(2, veDeployed);
  const lockCount = value(3, veDeployed);
  const votingPower = value(4, veDeployed);

  const show = (v: bigint | undefined) => (v === undefined ? '—' : formatTokenAmount(v));
  const unavailable = `Not deployed on ${network}`;

  return (
    <div>
      <PageHeader
        title="Explorer"
        description="Search the Notareum Registry for a minted .nota file by notaId, alias or resource ID, and see what the protocol contracts hold right now."
      />

      {/* Search */}
      {registryDeployed ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(query);
          }}
          className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row gap-3 mb-6"
        >
          <div
            className="flex items-center flex-1 min-w-0 gap-2 px-3 rounded-lg"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: 'var(--text-muted)' }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="flex-1 min-w-0 bg-transparent outline-none text-sm font-mono py-2.5"
              style={{ color: 'var(--text)' }}
              placeholder="Search by notaId, alias or resource ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary text-sm w-full sm:w-auto justify-center" disabled={busy}>
            {busy ? 'Searching…' : 'Search'}
          </button>
        </form>
      ) : (
        <div className="glass-panel p-5 mb-6 text-sm" style={{ color: 'var(--text-muted)' }}>
          Registry search is unavailable: the registry is not deployed on {network} yet.
        </div>
      )}

      {error && (
        <div className="text-xs rounded-lg px-3 py-2.5 mb-6" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#dc2626' }}>
          {error}
        </div>
      )}

      {result && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
            Result
          </h2>
          <ResourceCard
            record={result.record}
            resource={result.resource}
            alias={result.alias}
            canonical={result.canonical}
            now={result.now}
          />
        </div>
      )}

      {/* Stats read from the contracts */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          Protocol Stats
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatTile label="NOTA supply" value={show(supply)} hint={tokenDeployed ? 'Total supply' : unavailable} />
          <StatTile
            label="In staking"
            value={show(staked)}
            hint={stakingDeployed ? 'NOTA held by the staking contract' : unavailable}
          />
          <StatTile
            label="Locked in veNOTA"
            value={show(locked)}
            hint={veDeployed ? `${lockCount === undefined ? '—' : lockCount.toString()} active locks` : unavailable}
          />
          <StatTile label="Voting power" value={show(votingPower)} hint={veDeployed ? 'Total veNOTA' : unavailable} />
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          Read live from the token, staking and veNOTA contracts. Counts of minted files, verifications and validators
          need an indexer and are not shown.
        </p>
      </section>

      {/* Recent protocol events */}
      <section>
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          Recent Activity
        </h2>
        {!(isDeployed(CONTRACTS.validatorStaking) || isDeployed(CONTRACTS.veNota) || registryDeployed) ? (
          <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Nothing to show: the protocol contracts are not deployed on {network} yet.
          </div>
        ) : activity.isLoading ? (
          <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading recent events…
          </div>
        ) : activity.isError ? (
          <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Recent events could not be read from this RPC endpoint.
          </div>
        ) : !activity.data || activity.data.length === 0 ? (
          <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            No registry, verification, staking or governance events in the last {ACTIVITY_WINDOW.toLocaleString('en-US')} blocks.
          </div>
        ) : (
          <div className="glass-panel divide-y" style={{ borderColor: 'var(--card-border)' }}>
            {activity.data.map((item) => {
              const url = item.txHash ? txUrl(item.txHash) : undefined;
              return (
                <div
                  key={item.key}
                  className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      {item.action}
                      {item.amount !== undefined && (
                        <span className="font-mono font-semibold" style={{ color: 'var(--brand)' }}>
                          {' '}
                          {formatTokenAmount(item.amount, { symbol: 'NOTA' })}
                        </span>
                      )}
                    </div>
                    {item.account && (
                      <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                        {truncateMiddle(item.account, 8, 6)}
                      </div>
                    )}
                  </div>
                  <div className="text-xs font-mono text-right" style={{ color: 'var(--text-muted)' }}>
                    <div>block {item.blockNumber.toString()}</div>
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
                        {truncateMiddle(item.txHash, 10, 6)}
                      </a>
                    ) : (
                      <div>{truncateMiddle(item.txHash, 10, 6)}</div>
                    )}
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

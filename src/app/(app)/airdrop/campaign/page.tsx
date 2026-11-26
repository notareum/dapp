'use client';

import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import StatTile from '@/components/StatTile';
import ExchangeRow from '@/components/airdrop/ExchangeRow';
import { useCampaignStats, useExchanges, useTasks } from '@/hooks/useAirdrop';
import { formatCount } from '@/lib/airdrop/text';

const TIPS = [
  {
    title: 'Say who you are',
    body: 'A customer of the exchange. Requests from account holders are the ones that get logged.',
  },
  {
    title: 'Say what you want',
    body: 'Accept and issue .nota files in the deposit and transfer flows, next to the address and QR code.',
  },
  {
    title: 'Say why it matters to you',
    body: 'A .nota file is signed and checked against a registry, so a swapped or look-alike address is caught before funds move.',
  },
];

export default function CampaignPage() {
  const exchanges = useExchanges();
  const tasks = useTasks();
  const stats = useCampaignStats();

  const campaignTasks = (tasks.data ?? [])
    .filter((task) => task.per_exchange)
    .sort((a, b) => Number(b.type === 'support_ticket') - Number(a.type === 'support_ticket'));

  const list = exchanges.data ?? [];
  const firstOpen = list.find(
    (exchange) =>
      exchange.accepts_requests &&
      campaignTasks.some((task) => task.me?.exchanges?.[exchange.slug]?.status !== 'approved'),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Exchange campaign"
        description="Each exchange below is being asked to support .nota in its deposit and transfer flows. The bar shows how many members have asked so far."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile label="Members" value={stats.data ? formatCount(stats.data.members) : '—'} />
        <StatTile label="Help-desk requests" value={stats.data ? formatCount(stats.data.tickets) : '—'} />
        <StatTile label="Posts on X" value={stats.data ? formatCount(stats.data.posts) : '—'} />
        <StatTile label="Exchanges" value={stats.data ? formatCount(stats.data.exchanges) : '—'} />
      </div>

      <div className="glass-panel p-5 sm:p-6">
        <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--text)' }}>
          A request that gets read
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {TIPS.map((tip, index) => (
            <div key={tip.title} className="flex gap-3">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mt-0.5"
                style={{ background: 'var(--brand)' }}
              >
                {index + 1}
              </span>
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  {tip.title}
                </div>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {tip.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {(exchanges.isError || tasks.isError) && (
        <Notice message={{ kind: 'err', text: 'The campaign could not be loaded. Refresh to try again.' }} />
      )}

      {/* Rows decide once, when they mount, whether to start open, so wait for the member's progress too. */}
      {exchanges.isLoading || tasks.isLoading ? (
        <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Loading exchanges…
        </div>
      ) : list.length === 0 && !exchanges.isError ? (
        <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          No exchanges are listed yet.
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((exchange) => (
            <ExchangeRow key={exchange.slug} exchange={exchange} tasks={campaignTasks} defaultOpen={exchange.slug === firstOpen?.slug} />
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useBalance } from 'wagmi';
import { useWallet } from '@/hooks/useWallet';
import TierBadge from '@/components/TierBadge';
import { useChainNow } from '@/hooks/useChainNow';
import { useLocks } from '@/hooks/useLocks';
import { useNotaToken } from '@/hooks/useNotaToken';
import { useStaking } from '@/hooks/useStaking';
import { useNativeSymbol, useNetworkLabel } from '@/hooks/useNetwork';
import { CHAIN } from '@/lib/contracts';
import { formatTokenAmount, truncateMiddle } from '@/lib/format';
import { dailyRemaining } from '@/lib/staking';

function formatEthBal(value: bigint): string {
  try {
    const num = Number(value) / 1e18;
    if (num === 0) return '0';
    if (num < 0.0001) return '<0.0001';
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  } catch {
    return '0';
  }
}

export default function DashboardPage() {
  const network = useNetworkLabel();
  const nativeSymbol = useNativeSymbol();
  const { address } = useWallet();
  const balance = useBalance({ address, chainId: CHAIN.id });
  const token = useNotaToken();
  const staking = useStaking();
  const ve = useLocks();
  const { now } = useChainNow();

  const position = staking.position;
  const loading = token.isLoading || staking.isLoading || ve.isLoading;
  const anyMissing = !token.deployed || !staking.deployed || !ve.deployed;

  // A dash means "not available on this network", never a made-up zero.
  const notaBalance = token.deployed && token.balance !== undefined ? formatTokenAmount(token.balance) : '—';
  const staked = staking.deployed && position ? formatTokenAmount(position.stakedAmount) : '—';
  const votingPower = ve.deployed && ve.data ? formatTokenAmount(ve.data.myPower) : '—';
  const left = position ? dailyRemaining(position.tier, position.dailyVerifications, position.lastResetDay, now) : 0n;
  const dailyLeft = staking.deployed && position ? (left === null ? '∞' : left.toLocaleString('en-US')) : '—';

  return (
    <div className="space-y-8">
      {/* Decorative background blobs (absolute-positioned, contained inside <main>) */}
      <div className="relative -mt-6 sm:-mt-8 lg:-mt-10 overflow-hidden pointer-events-none hidden sm:block" aria-hidden>
        <div className="decor-blur w-[420px] h-[420px] -top-20 -left-20" style={{ background: 'color-mix(in srgb, var(--brand) 35%, transparent)' }} />
        <div className="decor-blur w-[360px] h-[360px] top-40 right-0" style={{ background: 'color-mix(in srgb, var(--brand-soft) 30%, transparent)' }} />
      </div>

      {/* Hero: identity card + summary stat card */}
      <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5">
        {/* Identity */}
        <div className="glass-panel p-6 relative overflow-hidden">
          <div className="stat-label mb-4">Wallet</div>
          <div className="flex items-center gap-4 mb-5">
            <div
              className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center text-white font-bold text-lg"
              style={{
                background: 'linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%)',
                boxShadow: '0 8px 20px color-mix(in srgb, var(--brand) 30%, transparent)',
              }}
            >
              {address ? address.slice(2, 4).toUpperCase() : 'NX'}
            </div>
            <div className="min-w-0">
              <div className="text-base font-semibold font-mono truncate" style={{ color: 'var(--text)' }}>
                {truncateMiddle(address)}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Connected on {network}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl p-3" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <div className="stat-label mb-1">{nativeSymbol}</div>
              <div className="text-lg font-bold" style={{ color: 'var(--text)' }}>
                {balance.data ? formatEthBal(balance.data.value) : '—'}
              </div>
            </div>
            <div className="rounded-xl p-3" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <div className="stat-label mb-1">Tier</div>
              <div className="mt-1">
                <TierBadge tier={position?.tier ?? 0} size="sm" />
              </div>
            </div>
          </div>
        </div>

        {/* Main stats */}
        <div className="glass-panel p-6 relative overflow-hidden">
          <div className="flex items-center justify-between mb-5">
            <div className="stat-label">Your position</div>
            {loading && (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                loading…
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <div className="min-w-0">
              <div className="stat-label mb-1.5">NOTA</div>
              <div className="stat-value">{notaBalance}</div>
            </div>
            <div className="min-w-0">
              <div className="stat-label mb-1.5">Staked NOTA</div>
              <div className="stat-value">{staked}</div>
            </div>
            <div className="min-w-0">
              <div className="stat-label mb-1.5">veNOTA</div>
              <div className="stat-value">{votingPower}</div>
            </div>
            <div className="min-w-0">
              <div className="stat-label mb-1.5">Daily left</div>
              <div className="stat-value">{dailyLeft}</div>
            </div>
          </div>

          {anyMissing && (
            <p className="text-xs mb-5" style={{ color: 'var(--text-muted)' }}>
              A dash means the contract behind that number is not deployed on {network} yet.
            </p>
          )}

          {/* Quick actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <QuickAction
              href="/registry"
              label="Mint .nota"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              }
            />
            <QuickAction
              href="/nota/import"
              label="Open a .nota"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              }
            />
            <QuickAction
              href="/staking"
              label="Stake"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="10" rx="2" />
                  <path d="M6 17v-6" />
                  <path d="M18 17V7" />
                </svg>
              }
            />
          </div>
        </div>
      </div>

      {/* Secondary section: feature cards */}
      <section className="relative">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
          Explore the protocol
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FeatureCard
            href="/registry"
            title="Registry"
            description="Mint .nota files onto the registry and look up the ones others have minted."
            icon="registry"
          />
          <FeatureCard
            href="/nota"
            title=".nota Files"
            description="Create a .nota file by minting it, and check files shared with you."
            icon="nota"
          />
          <FeatureCard
            href="/verification"
            title="Verification"
            description="Request social verification of a file, or attest as a validator."
            icon="verify"
          />
          <FeatureCard
            href="/staking"
            title="Staking"
            description="Stake NOTA to become a validator and earn fees."
            icon="stake"
          />
          <FeatureCard
            href="/governance"
            title="Governance"
            description="Lock NOTA for veNOTA voting power."
            icon="govern"
          />
          <FeatureCard
            href="/explorer"
            title="Explorer"
            description="Search registered resources and browse protocol activity."
            icon="explore"
          />
        </div>
      </section>
    </div>
  );
}

function QuickAction({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition-all"
      style={{
        background: 'color-mix(in srgb, var(--brand) 10%, transparent)',
        color: 'var(--brand)',
        border: '1px solid color-mix(in srgb, var(--brand) 25%, transparent)',
      }}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}

function FeatureCard({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: string;
}) {
  const icons: Record<string, React.ReactNode> = {
    registry: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h16v16H4z" />
        <path d="M4 10h16" />
        <path d="M10 10v10" />
      </svg>
    ),
    nota: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    ),
    verify: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
    stake: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="10" rx="2" />
        <path d="M6 17v-6" />
        <path d="M18 17V7" />
      </svg>
    ),
    govern: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 21h18" />
        <path d="M5 21V8l7-5 7 5v13" />
      </svg>
    ),
    explore: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  };

  return (
    <Link href={href} className="glass-panel glass-panel-interactive p-5 block">
      <div className="flex items-center gap-3 mb-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            background: 'color-mix(in srgb, var(--brand) 12%, transparent)',
            color: 'var(--brand)',
          }}
        >
          {icons[icon]}
        </div>
        <div className="font-semibold text-base" style={{ color: 'var(--text)' }}>
          {title}
        </div>
      </div>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {description}
      </p>
    </Link>
  );
}

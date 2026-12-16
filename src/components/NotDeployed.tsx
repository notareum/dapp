'use client';

import { useNetworkLabel } from '@/hooks/useNetwork';

/**
 * Shown in place of an on-chain screen when the contract it needs has no
 * address configured for the selected network.
 */
export default function NotDeployed({ what }: { what: string }) {
  const network = useNetworkLabel();
  return (
    <div className="glass-panel p-8 sm:p-10 text-center">
      <div
        className="w-11 h-11 rounded-xl mx-auto mb-4 flex items-center justify-center"
        style={{ background: 'color-mix(in srgb, var(--brand) 12%, transparent)', color: 'var(--brand)' }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="8" x2="12" y2="12.5" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="font-semibold text-base mb-1.5" style={{ color: 'var(--text)' }}>
        Not deployed on this network yet
      </div>
      <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {what} is not available on {network}: the contracts it uses have no address configured. This screen will
        work once they are deployed.
      </p>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { useNetworkLabel, useNetworkShortLabel } from '@/hooks/useNetwork';
import { CHAIN_KEY, DEFAULT_CHAIN_KEY, NETWORK_OPTIONS, selectNetwork, type ChainKey } from '@/lib/contracts';

interface NetworkSwitcherProps {
  /** `chip` for the entry page, `sidebar` for the app navigation. */
  variant?: 'chip' | 'sidebar';
  collapsed?: boolean;
}

/**
 * Shows the selected network and lets the visitor pick another one, which
 * reloads the page. A native select lies invisibly over the styled label, so
 * keyboard, screen reader and mobile pickers all work as usual.
 */
export default function NetworkSwitcher({ variant = 'chip', collapsed = false }: NetworkSwitcherProps) {
  const label = useNetworkLabel();
  const shortLabel = useNetworkShortLabel();
  const hydrated = useHydrated();
  const [failed, setFailed] = useState(false);
  const canSwitch = NETWORK_OPTIONS.length > 1;

  const dot = <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--brand)' }} />;
  const chevron = canSwitch && (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );

  return (
    <div className={variant === 'chip' ? 'inline-block' : ''}>
      <div
        className={`relative items-center rounded-full has-[:focus-visible]:ring-2 ${
          variant === 'chip'
            ? 'inline-flex gap-2 px-3 py-1 text-xs font-mono'
            : `flex gap-2 w-full px-3 py-2 text-xs font-medium ${collapsed ? 'lg:justify-center lg:px-1' : ''}`
        }`}
        style={{
          background: 'var(--brand-fog)',
          color: 'var(--brand)',
          border: '1px solid color-mix(in srgb, var(--brand) 25%, transparent)',
        }}
        title={collapsed ? label : undefined}
      >
        <span className={collapsed ? 'contents lg:hidden' : 'contents'}>{dot}</span>
        {collapsed ? (
          <>
            <span className="hidden lg:inline text-[10px] font-mono">{shortLabel}</span>
            <span className="lg:hidden flex-1 truncate">{label}</span>
          </>
        ) : (
          <span className={variant === 'sidebar' ? 'flex-1 truncate' : ''}>{label}</span>
        )}
        <span className={collapsed ? 'contents lg:hidden' : 'contents'}>{chevron}</span>
        {canSwitch && (
          <select
            aria-label="Network"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            value={hydrated ? CHAIN_KEY : DEFAULT_CHAIN_KEY}
            onChange={(e) => setFailed(!selectNetwork(e.target.value as ChainKey))}
          >
            {NETWORK_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {failed && (
        <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
          This browser blocks site storage, so the network cannot be changed.
        </p>
      )}
    </div>
  );
}

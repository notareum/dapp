'use client';

/**
 * What the Conformance Gate established about the issuer's control of the
 * resource. The two values must never look alike: "claimed" means only that
 * the issuer says so.
 */
export default function ControlProofBadge({ value }: { value: 'self' | 'claimed' }) {
  const self = value === 'self';
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
      style={
        self
          ? { color: 'var(--brand)', background: 'color-mix(in srgb, var(--brand) 12%, transparent)' }
          : { color: 'var(--text-muted)', border: '1px dashed var(--border)' }
      }
      title={
        self
          ? 'The registry checked on-chain that the issuer controls this address.'
          : 'The issuer claims this resource. Nothing on-chain establishes that the issuer controls it.'
      }
    >
      {self ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="8" x2="12" y2="12.5" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      )}
      {self ? 'Issuer controls it' : 'Claimed by issuer'}
    </span>
  );
}

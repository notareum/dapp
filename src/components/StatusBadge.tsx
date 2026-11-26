'use client';

import { NotaStatus } from '@notareum/sdk';
import { STATUS_LABEL } from '@/lib/resources';

// REGISTERED is neutral on purpose: a registered file has passed the
// Conformance Gate, nothing more. Only VERIFIED (social verification) is green.
const STATUS_TONE: Record<number, { color: string; bg: string }> = {
  [NotaStatus.REGISTERED]: { color: 'var(--brand)', bg: 'color-mix(in srgb, var(--brand) 12%, transparent)' },
  [NotaStatus.PENDING]: { color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' },
  [NotaStatus.VERIFIED]: { color: '#059669', bg: 'rgba(5, 150, 105, 0.15)' },
  [NotaStatus.DISPUTED]: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' },
  [NotaStatus.REVOKED]: { color: '#991b1b', bg: 'rgba(153, 27, 27, 0.12)' },
  [NotaStatus.SUPERSEDED]: { color: '#6b7280', bg: 'rgba(107, 114, 128, 0.12)' },
};

const EXPIRED = { color: '#991b1b', bg: 'rgba(153, 27, 27, 0.12)' };

/**
 * The registry status of a minted .nota file. An expired file is shown as
 * expired whatever its status: it is no longer valid.
 */
export default function StatusBadge({ status, expired = false }: { status: number; expired?: boolean }) {
  const tone = expired ? EXPIRED : STATUS_TONE[status] ?? STATUS_TONE[NotaStatus.REGISTERED];
  const label = expired ? 'Expired' : STATUS_LABEL[status] ?? `Status ${status}`;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ color: tone.color, background: tone.bg }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: tone.color }} />
      {label}
    </span>
  );
}

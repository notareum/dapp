'use client';

import type { TxState } from '@/hooks/useTx';
import { txUrl } from '@/lib/contracts';

const TONE = {
  wallet: { color: 'var(--brand)', bg: 'color-mix(in srgb, var(--brand) 10%, transparent)' },
  confirming: { color: 'var(--brand)', bg: 'color-mix(in srgb, var(--brand) 10%, transparent)' },
  confirmed: { color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
  failed: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' },
} as const;

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

/** Shows where a transaction stands: wallet prompt, confirming, confirmed or failed. */
export default function TxNotice({ tx }: { tx: TxState }) {
  if (tx.phase === 'idle') return null;
  const tone = TONE[tx.phase];
  const label = tx.label ?? 'Transaction';

  let text: string;
  if (tx.phase === 'wallet') text = `${label}: confirm in your wallet…`;
  else if (tx.phase === 'confirming') text = `${label}: waiting for confirmation…`;
  else if (tx.phase === 'confirmed') text = `${label}: confirmed.`;
  else text = `${label} failed. ${tx.error ?? ''}`.trim();

  const url = tx.hash ? txUrl(tx.hash) : undefined;

  return (
    <div
      className="text-xs rounded-lg px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1"
      style={{ background: tone.bg, color: tone.color }}
      role={tx.phase === 'failed' ? 'alert' : 'status'}
    >
      {(tx.phase === 'wallet' || tx.phase === 'confirming') && (
        <span className="w-2 h-2 rounded-full animate-pulse flex-shrink-0" style={{ background: 'currentColor' }} />
      )}
      <span className="min-w-0 break-words">{text}</span>
      {tx.hash &&
        (url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="font-mono underline">
            {shortHash(tx.hash)}
          </a>
        ) : (
          <span className="font-mono opacity-80">{shortHash(tx.hash)}</span>
        ))}
    </div>
  );
}

'use client';

import type { SubmissionStatus } from '@/lib/airdrop/api';

export type ChipTone = 'neutral' | 'brand' | 'ok' | 'warn' | 'err';

const TONES: Record<ChipTone, { color: string; background: string }> = {
  neutral: { color: 'var(--text-muted)', background: 'color-mix(in srgb, var(--text-muted) 12%, transparent)' },
  brand: { color: 'var(--brand)', background: 'color-mix(in srgb, var(--brand) 12%, transparent)' },
  ok: { color: '#059669', background: 'rgba(5, 150, 105, 0.12)' },
  warn: { color: '#d97706', background: 'rgba(217, 119, 6, 0.12)' },
  err: { color: '#dc2626', background: 'rgba(220, 38, 38, 0.12)' },
};

const STATUS: Record<SubmissionStatus, { label: string; tone: ChipTone }> = {
  approved: { label: 'Done', tone: 'ok' },
  pending: { label: 'In review', tone: 'warn' },
  verifying: { label: 'Checking', tone: 'brand' },
  rejected: { label: 'Not accepted', tone: 'err' },
};

/** A small pill. Pass `status` for a submission state, or `tone` with children. */
export default function Chip({
  tone = 'neutral',
  status,
  children,
}: {
  tone?: ChipTone;
  status?: SubmissionStatus;
  children?: React.ReactNode;
}) {
  const resolved = status ? STATUS[status] : null;
  const style = TONES[resolved?.tone ?? tone];

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
      style={style}
    >
      {children ?? resolved?.label}
    </span>
  );
}

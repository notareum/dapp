'use client';

const TONE = {
  approve: '#059669',
  reject: '#dc2626',
  open: 'color-mix(in srgb, var(--text-muted) 22%, transparent)',
} as const;

/** A request's attestations so far: one segment for each vote its quorum needs. */
export default function TallyMeter({
  approvals,
  rejections,
  quorum,
  size = 'md',
}: {
  approvals: number;
  rejections: number;
  quorum: number;
  size?: 'sm' | 'md';
}) {
  const segments = Array.from({ length: quorum }, (_, i) =>
    i < approvals ? 'approve' : i < approvals + rejections ? 'reject' : 'open',
  );
  return (
    <div
      className="flex gap-1 w-full"
      role="img"
      aria-label={`${approvals} approvals and ${rejections} rejections out of the ${quorum} attestations needed`}
    >
      {segments.map((kind, i) => (
        <span
          key={i}
          className={`flex-1 rounded-full ${size === 'sm' ? 'h-1.5' : 'h-2'}`}
          style={{ background: TONE[kind as keyof typeof TONE] }}
        />
      ))}
    </div>
  );
}

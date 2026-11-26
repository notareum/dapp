'use client';

/** A label and its value on one line, separated from the next row by a rule. */
export default function InfoRow({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
      <div className="min-w-0">
        <div className="stat-label">{label}</div>
        {hint && (
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {hint}
          </div>
        )}
      </div>
      <div className="text-sm font-mono font-semibold text-right" style={{ color: 'var(--text)' }}>
        {value}
      </div>
    </div>
  );
}

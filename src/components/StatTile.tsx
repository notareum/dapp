'use client';

/** A headline number with its label and an optional line of context. */
export default function StatTile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="glass-panel p-5 min-w-0">
      <div className="stat-label mb-2">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && (
        <div className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
          {hint}
        </div>
      )}
    </div>
  );
}

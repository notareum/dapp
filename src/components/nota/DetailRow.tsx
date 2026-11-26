'use client';

/** A label and its value, left aligned, for values that may wrap (hashes, addresses, descriptions). */
export default function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 py-1.5" style={{ borderBottom: '1px solid var(--border)' }}>
      <span className="stat-label w-28 sm:w-32 flex-shrink-0">{label}</span>
      <span className="text-xs font-mono min-w-0 break-all" style={{ color: 'var(--text)' }}>
        {children}
      </span>
    </div>
  );
}

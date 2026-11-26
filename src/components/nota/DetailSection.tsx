'use client';

/** A titled group of detail rows. */
export default function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold mb-1.5" style={{ color: 'var(--text)' }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

'use client';

/** A thin progress bar. `value` runs from 0 to 1. */
export default function Meter({ value, label }: { value: number; label?: string }) {
  const percent = Math.max(0, Math.min(1, value)) * 100;

  return (
    <div
      className="h-1.5 w-full rounded-full overflow-hidden"
      style={{ background: 'color-mix(in srgb, var(--brand) 14%, transparent)' }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          // A sliver stays visible so an exchange with a few requests does not look untouched.
          width: `${percent > 0 ? Math.max(percent, 2) : 0}%`,
          background: 'linear-gradient(90deg, var(--brand) 0%, var(--brand-soft) 100%)',
        }}
      />
    </div>
  );
}

'use client';

import Chip, { type ChipTone } from '@/components/airdrop/Chip';
import type { CheckState, ReviewCheck } from '@/lib/reviewChecks';

const STATE: Record<CheckState, { label: string; tone: ChipTone; color: string }> = {
  checked: { label: 'Checked here', tone: 'ok', color: '#059669' },
  judgment: { label: 'Your call', tone: 'neutral', color: 'var(--text-muted)' },
  attention: { label: 'Look closely', tone: 'warn', color: '#d97706' },
  unchecked: { label: 'Not checked', tone: 'warn', color: '#d97706' },
};

function Mark({ state }: { state: CheckState }) {
  const { color } = STATE[state];
  return (
    <span
      className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5"
      style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
      aria-hidden
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        {state === 'checked' ? (
          <polyline points="20 6 9 17 4 12" />
        ) : state === 'judgment' ? (
          <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
        ) : (
          <>
            <line x1="12" y1="6" x2="12" y2="13" />
            <line x1="12" y1="18" x2="12.01" y2="18" />
          </>
        )}
      </svg>
    </span>
  );
}

/**
 * The six checks of the verification spec, each with what the app established
 * and what is left to the validator.
 */
export default function ReviewChecks({ checks }: { checks: ReviewCheck[] }) {
  return (
    <ol>
      {checks.map((check) => (
        <li key={check.key} className="flex gap-3 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
          <Mark state={check.state} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                {check.title}
              </span>
              <Chip tone={STATE[check.state].tone}>{STATE[check.state].label}</Chip>
            </div>
            <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-body)' }}>
              {check.text}
            </p>
            {check.notes.map((note) => (
              <p key={note} className="text-xs leading-relaxed mt-1 font-medium" style={{ color: '#d97706' }}>
                {note}
              </p>
            ))}
            {check.link && (
              <a
                href={check.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-semibold mt-1.5 underline"
                style={{ color: 'var(--brand)' }}
              >
                Open on the block explorer
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

'use client';

import type { Member } from '@/lib/airdrop/api';
import CopyButton from './CopyButton';

/** The member's invitation link, with copy and share. */
export default function ReferralStrip({ member, compact = false }: { member: Member; compact?: boolean }) {
  const share = `https://x.com/intent/post?text=${encodeURIComponent(
    `I'm asking the exchanges I use to support .nota, a verified way to share a deposit address. Join me: ${member.referral.link}`,
  )}`;

  return (
    <div className="glass-panel p-5 flex flex-col lg:flex-row lg:items-center gap-4">
      {!compact && (
        <div className="lg:max-w-xs">
          <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
            Invite people who would use this
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            You earn when they become active members, not when they sign up.
          </div>
        </div>
      )}
      <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
        <div
          className="flex-1 min-w-0 rounded-lg px-3 py-2 text-xs font-mono truncate"
          style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
          title={member.referral.link}
        >
          {member.referral.link}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <CopyButton value={member.referral.link} label="Copy link" />
          <a
            href={share}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
            style={{ color: 'var(--text)', border: '1px solid var(--border)' }}
          >
            Share on X
          </a>
        </div>
      </div>
    </div>
  );
}

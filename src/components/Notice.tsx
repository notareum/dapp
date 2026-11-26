'use client';

export interface NoticeMessage {
  kind: 'ok' | 'err' | 'info';
  text: string;
}

const TONE = {
  ok: { color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
  err: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' },
  info: { color: 'var(--brand)', bg: 'color-mix(in srgb, var(--brand) 10%, transparent)' },
} as const;

/** Inline result message for a form. Renders nothing when there is no message. */
export default function Notice({ message }: { message: NoticeMessage | null }) {
  if (!message) return null;
  const tone = TONE[message.kind];
  return (
    <div
      className="text-xs rounded-lg px-3 py-2.5 break-words"
      style={{ background: tone.bg, color: tone.color }}
      role={message.kind === 'err' ? 'alert' : 'status'}
    >
      {message.text}
    </div>
  );
}

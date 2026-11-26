/**
 * Small text helpers shared by the airdrop pages.
 */

import type { Exchange, Task } from './api';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-US');

export function formatCount(value: number): string {
  return Math.abs(value) >= 10_000 ? compact.format(value) : full.format(value);
}

export function formatPoints(value: number): string {
  return full.format(value);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "in 5h", "in 2d": how long until a repeating task opens again. */
export function untilLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000));
  if (minutes < 60) return `in ${Math.max(1, minutes)}m`;
  if (minutes < 48 * 60) return `in ${Math.round(minutes / 60)}h`;
  return `in ${Math.round(minutes / 1440)}d`;
}

/** The handles a post for this task must mention, for the chosen exchange. */
export function requiredMentions(task: Task, exchange?: Exchange | null): string[] {
  return task.mentions
    .map((mention) => (mention === '{exchange}' ? (exchange?.x_handle ?? '') : mention))
    .filter((mention) => mention !== '');
}

/**
 * Opens X's composer with only the required tags filled in. The words are left
 * to the member on purpose: posts that repeat another member's text are rejected.
 */
export function composeUrl(mentions: string[], extra: string[] = []): string {
  const text = [...mentions.map((m) => `@${m}`), ...extra].join(' ') + ' ';
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}

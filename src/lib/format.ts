/**
 * Number formatting utilities for the Notareum dApp.
 */

import { formatEther, parseEther } from 'viem';

/**
 * Format a bigint token amount (18 decimals) for display.
 * Returns compact human-readable strings: "1,234.56", "50K", "1.2M"
 */
export function formatTokenAmount(
  value: bigint | undefined | null,
  opts?: { symbol?: string; decimals?: number }
): string {
  if (value === undefined || value === null || value === 0n) return '0';

  const symbol = opts?.symbol;
  const maxDecimals = opts?.decimals ?? 2;

  try {
    const raw = formatEther(value);
    const num = Number.parseFloat(raw);

    if (num === 0) return '0';
    if (num < 0.01 && num > 0) return suffix('<0.01', symbol);
    if (num < 1) return suffix(num.toFixed(maxDecimals), symbol);

    let formatted: string;
    if (num >= 1_000_000_000) {
      formatted = `${(num / 1_000_000_000).toFixed(1)}B`;
    } else if (num >= 1_000_000) {
      formatted = `${(num / 1_000_000).toFixed(2)}M`;
    } else if (num >= 10_000) {
      formatted = `${(num / 1_000).toFixed(1)}K`;
    } else {
      formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxDecimals,
      });
    }

    return suffix(formatted, symbol);
  } catch {
    return '0';
  }
}

function suffix(value: string, symbol?: string): string {
  return symbol ? `${value} ${symbol}` : value;
}

/**
 * Format an ETH balance for display.
 */
export function formatEthBalance(value: bigint | undefined | null): string {
  if (value === undefined || value === null || value === 0n) return '0 ETH';
  try {
    const raw = formatEther(value);
    const num = Number.parseFloat(raw);
    if (num === 0) return '0 ETH';
    if (num < 0.0001) return '<0.0001 ETH';
    return `${num.toFixed(4)} ETH`;
  } catch {
    return '0 ETH';
  }
}

/**
 * Format a percentage, clamping to a reasonable number of decimals.
 */
export function formatPercent(
  numerator: bigint,
  denominator: bigint,
  decimals = 2
): string {
  if (denominator === 0n) return '0%';
  const pct = (Number(numerator) / Number(denominator)) * 100;
  return `${pct.toFixed(decimals)}%`;
}

/**
 * Format a token amount in full (no K/M abbreviation), for places where the
 * exact figure matters such as balances next to an input.
 */
export function formatTokenExact(value: bigint | undefined | null, symbol?: string): string {
  if (value === undefined || value === null) return symbol ? `0 ${symbol}` : '0';
  try {
    const num = Number.parseFloat(formatEther(value));
    const text = num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
    return symbol ? `${text} ${symbol}` : text;
  } catch {
    return symbol ? `0 ${symbol}` : '0';
  }
}

/**
 * Parse a user-typed token amount (18 decimals). Returns `null` when the text
 * is empty, not a number, or not positive.
 */
export function parseTokenAmount(input: string): bigint | null {
  const text = input.trim().replace(/,/g, '');
  if (!/^\d*\.?\d+$/.test(text)) return null;
  try {
    const value = parseEther(text);
    return value > 0n ? value : null;
  } catch {
    return null;
  }
}

/** Shorten an address or hash for display. */
export function truncateMiddle(value: string | undefined, head = 6, tail = 4): string {
  if (!value) return '';
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/** Format a unix timestamp (seconds) as a local date and time. */
export function formatDateTime(seconds: bigint | number): string {
  const ms = Number(seconds) * 1000;
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Format a unix timestamp (seconds) as a local date. */
export function formatDate(seconds: bigint | number): string {
  const ms = Number(seconds) * 1000;
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Describe a span of seconds in its two largest units, e.g. "13d 4h". */
export function formatDuration(seconds: bigint | number): string {
  let s = Math.max(0, Math.floor(Number(seconds)));
  if (s === 0) return '0m';
  const days = Math.floor(s / 86400);
  s -= days * 86400;
  const hours = Math.floor(s / 3600);
  s -= hours * 3600;
  const minutes = Math.floor(s / 60);
  if (days >= 365) {
    const years = Math.floor(days / 365);
    const rest = days - years * 365;
    return rest > 0 ? `${years}y ${rest}d` : `${years}y`;
  }
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return minutes > 0 ? `${minutes}m` : '<1m';
}

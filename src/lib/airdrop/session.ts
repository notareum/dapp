/**
 * What the browser remembers for the airdrop: the API token for each wallet that
 * has signed in, and the referral code a visitor arrived with.
 */

const TOKEN_PREFIX = 'notareum.airdrop.token.';
const REF_KEY = 'notareum.airdrop.ref';
const REF_PATTERN = /^[2-9A-HJ-NP-Z]{8}$/;

interface StoredToken {
  token: string;
  expiresAt: string;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadToken(address: string): string | null {
  const raw = storage()?.getItem(TOKEN_PREFIX + address.toLowerCase());
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as StoredToken;
    if (new Date(stored.expiresAt).getTime() <= Date.now()) {
      clearToken(address);
      return null;
    }
    return stored.token;
  } catch {
    return null;
  }
}

export function saveToken(address: string, token: string, expiresAt: string): void {
  storage()?.setItem(TOKEN_PREFIX + address.toLowerCase(), JSON.stringify({ token, expiresAt } satisfies StoredToken));
}

export function clearToken(address: string): void {
  storage()?.removeItem(TOKEN_PREFIX + address.toLowerCase());
}

/** Member codes are 8 characters from an alphabet without 0, 1, I and O. */
export function normalizeReferralCode(value: string | null | undefined): string | null {
  const code = (value ?? '').trim().toUpperCase();
  return REF_PATTERN.test(code) ? code : null;
}

/** Remember the `?ref=` code from the current address, if there is a valid one. */
export function captureReferralFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const code = normalizeReferralCode(new URLSearchParams(window.location.search).get('ref'));
  if (code) storage()?.setItem(REF_KEY, code);
  return code;
}

export function storedReferralCode(): string | null {
  return normalizeReferralCode(storage()?.getItem(REF_KEY));
}

export function clearReferralCode(): void {
  storage()?.removeItem(REF_KEY);
}

const NEXT_KEY = 'notareum.next';

/** Remember the in-app page a visitor asked for before they had connected a wallet. */
export function rememberDestination(path: string): void {
  if (!path.startsWith('/') || path.startsWith('//')) return;
  try {
    window.sessionStorage.setItem(NEXT_KEY, path);
  } catch {
    /* private mode: they simply land on the default page */
  }
}

/** Read that page once. Returns null when there is none. */
export function takeDestination(): string | null {
  try {
    const path = window.sessionStorage.getItem(NEXT_KEY);
    window.sessionStorage.removeItem(NEXT_KEY);
    return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
  } catch {
    return null;
  }
}

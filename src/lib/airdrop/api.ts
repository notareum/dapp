/**
 * Client for the airdrop API (the Laravel app in ../backend).
 *
 * The base URL comes from NEXT_PUBLIC_AIRDROP_API_URL. In development it falls
 * back to the local server; in a production build with nothing set, the airdrop
 * pages say the program is not configured instead of calling nowhere.
 */

export const API_URL: string = (
  process.env.NEXT_PUBLIC_AIRDROP_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:8000/api/v1' : '')
).replace(/\/+$/, '');

export const isApiConfigured = API_URL !== '';

export type MemberStatus = 'active' | 'flagged' | 'banned';
export type SubmissionStatus = 'pending' | 'verifying' | 'approved' | 'rejected';
export type TaskType = 'auto' | 'checkin' | 'x_link' | 'x_post' | 'support_ticket' | 'manual';
export type TaskCategory = 'onboarding' | 'daily' | 'exchange' | 'social' | 'creator';
export type ExchangeStatus = 'targeted' | 'in_talks' | 'integrated' | 'declined';
export type TicketChannel = 'ticket' | 'live_chat' | 'email' | 'community';

export interface Member {
  wallet: string;
  wallet_short: string;
  status: MemberStatus;
  is_admin: boolean;
  x_handle: string | null;
  points: { total: number; tasks: number; referrals: number };
  rank: number | null;
  referral: { code: string; link: string; qualified: number; was_invited: boolean };
  checkin: { streak: number; done_today: boolean };
  joined_at: string;
}

/** Where one of the member's submissions stands. */
export interface Progress {
  status: SubmissionStatus;
  points_awarded: number;
  review_note: string | null;
  can_retry: boolean;
}

export interface Task {
  slug: string;
  title: string;
  summary: string | null;
  instructions: string | null;
  category: TaskCategory;
  type: TaskType;
  points: number;
  per_exchange: boolean;
  repeat: 'once' | 'daily' | 'weekly';
  /** Handles a post must mention. "{exchange}" stands for the chosen exchange. */
  mentions: string[];
  keywords: string[];
  action_url: string | null;
  action_label: string | null;
  ends_at: string | null;
  resets_at: string | null;
  /** Present only when signed in. */
  me?: {
    locked: 'link_x' | null;
    completed: number;
    submission?: Progress | null;
    exchanges?: Record<string, Progress>;
  };
}

export interface Exchange {
  slug: string;
  name: string;
  tier: number;
  x_handle: string | null;
  support_url: string | null;
  support_hint: string | null;
  status: ExchangeStatus;
  accepts_requests: boolean;
  goal: number;
  requesters: number;
  posts: number;
  tickets: number;
  progress: number;
}

export interface Submission {
  id: number;
  status: SubmissionStatus;
  points_awarded: number;
  proof: { url?: string; handle?: string; ticket_ref?: string; channel?: TicketChannel; note?: string | null } | null;
  review_note: string | null;
  attempts: number;
  can_retry: boolean;
  auto_verified: boolean;
  period: string;
  submitted_at: string;
  reviewed_at: string | null;
  task?: { slug: string; title: string; type: TaskType; points: number };
  exchange?: { slug: string; name: string; x_handle: string | null } | null;
  /** Reviewers only. */
  member?: { id: number; wallet: string; x_handle: string | null; status: MemberStatus; points: number; joined_at: string };
}

export interface Stats {
  members: number;
  points: number;
  posts: number;
  tickets: number;
  requesters: number;
  exchanges: number;
}

export interface LeaderboardRow {
  rank: number;
  wallet: string;
  x_handle: string | null;
  points: number;
  referrals: number;
}

export interface LedgerEntry {
  id: number;
  amount: number;
  type: string;
  description: string | null;
  at: string;
}

export interface Referrals {
  code: string;
  link: string;
  invited: number;
  qualified: number;
  points_earned: number;
  rules: { qualify_points: number; referrer_bonus: number; welcome_bonus: number; share_percent: number };
  members: { wallet: string; joined_at: string; qualified: boolean; progress: number }[];
}

export interface AdminOverview {
  members: { total: number; last_24h: number; flagged: number; banned: number; x_linked: number; referred: number };
  submissions: Record<SubmissionStatus, number>;
  points_issued: number;
}

export interface Page<T> {
  data: T;
  meta?: { page?: number; has_more?: boolean; current_page?: number; last_page?: number; total?: number };
}

/** A failed API call. `message` is written for the person using the app. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  token?: string | null;
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
}

async function request<T>(path: string, { method = 'GET', token, body, query }: RequestOptions = {}): Promise<T> {
  if (!isApiConfigured) {
    throw new ApiError('The airdrop program is not configured for this build.', 0);
  }

  const url = new URL(API_URL + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the airdrop server. Check your connection and try again.', 0);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const fields: Record<string, string[]> = payload?.errors ?? {};
    const first = Object.values(fields)[0]?.[0];
    const fallback =
      response.status === 429
        ? 'Too many requests. Wait a minute and try again.'
        : response.status === 401
          ? 'Your session has ended. Sign in again.'
          : 'Something went wrong. Try again.';
    throw new ApiError(first ?? payload?.message ?? fallback, response.status, fields);
  }

  return payload as T;
}

const data = <T,>(promise: Promise<{ data: T }>): Promise<T> => promise.then((r) => r.data);

export const api = {
  stats: () => data<Stats>(request('/stats')),
  exchanges: () => data<Exchange[]>(request('/exchanges')),
  leaderboard: () => data<LeaderboardRow[]>(request('/leaderboard')),
  tasks: (token?: string | null) => data<Task[]>(request('/tasks', { token })),

  nonce: (address: string, chainId?: number) =>
    data<{ nonce: string; message: string; expires_at: string; registered: boolean }>(
      request('/auth/nonce', { method: 'POST', body: { address, chain_id: chainId } }),
    ),
  verify: (body: { nonce: string; signature: string; referral_code?: string | null; accept_terms?: boolean }) =>
    data<{ token: string; expires_at: string; is_new: boolean; user: Member }>(
      request('/auth/verify', { method: 'POST', body }),
    ),
  logout: (token: string) => request('/auth/logout', { method: 'POST', token }),

  me: (token: string) => data<Member>(request('/me', { token })),
  submit: (token: string, slug: string, body: Record<string, unknown> = {}) =>
    data<Submission>(request(`/tasks/${slug}/submissions`, { method: 'POST', token, body })),
  points: (token: string, page = 1) => request<Page<LedgerEntry[]>>('/me/points', { token, query: { page } }),
  submissions: (token: string, page = 1) => request<Page<Submission[]>>('/me/submissions', { token, query: { page } }),
  referrals: (token: string, page = 1) => request<Page<Referrals>>('/me/referrals', { token, query: { page } }),

  admin: {
    overview: (token: string) => data<AdminOverview>(request('/admin/overview', { token })),
    submissions: (token: string, query: { status?: string; type?: string; exchange?: string; wallet?: string; page?: number }) =>
      request<Page<Submission[]>>('/admin/submissions', { token, query }),
    approve: (token: string, id: number) =>
      data<Submission>(request(`/admin/submissions/${id}/approve`, { method: 'POST', token })),
    reject: (token: string, id: number, note: string) =>
      data<Submission>(request(`/admin/submissions/${id}/reject`, { method: 'POST', token, body: { note } })),
    bulk: (token: string, action: 'approve' | 'reject', ids: number[], note?: string) =>
      data<{ processed: number }>(request('/admin/submissions/bulk', { method: 'POST', token, body: { action, ids, note } })),
  },
};

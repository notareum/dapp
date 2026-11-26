'use client';

import { useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AirdropContext, type AirdropContextValue } from '@/components/airdrop/AirdropProvider';
import { api, isApiConfigured, type Task } from '@/lib/airdrop/api';

function hasPostBeingChecked(task: Task): boolean {
  if (task.me?.submission?.status === 'verifying') return true;
  return Object.values(task.me?.exchanges ?? {}).some((progress) => progress.status === 'verifying');
}

/** The signed-in member and the sign-in controls. Use inside the airdrop routes. */
export function useAirdrop(): AirdropContextValue {
  const context = useContext(AirdropContext);
  if (!context) throw new Error('useAirdrop must be used inside <AirdropProvider>.');
  return context;
}

/** Open tasks. Carries the member's progress when signed in. */
export function useTasks() {
  const { token, address } = useAirdrop();
  return useQuery({
    queryKey: ['airdrop', 'tasks', token ? address : 'public'],
    queryFn: () => api.tasks(token),
    enabled: isApiConfigured,
    staleTime: 15_000,
    // While a post is being checked on X, keep looking until it settles.
    refetchInterval: (query) => (query.state.data?.some(hasPostBeingChecked) ? 5_000 : false),
  });
}

export function useExchanges() {
  return useQuery({
    queryKey: ['airdrop', 'exchanges'],
    queryFn: api.exchanges,
    enabled: isApiConfigured,
    staleTime: 30_000,
  });
}

export function useCampaignStats() {
  return useQuery({
    queryKey: ['airdrop', 'stats'],
    queryFn: api.stats,
    enabled: isApiConfigured,
    staleTime: 60_000,
  });
}

export function useLeaderboard() {
  return useQuery({
    queryKey: ['airdrop', 'leaderboard'],
    queryFn: api.leaderboard,
    enabled: isApiConfigured,
    staleTime: 60_000,
  });
}

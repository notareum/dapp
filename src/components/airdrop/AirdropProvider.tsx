'use client';

import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccount, useChainId, useSignMessage } from 'wagmi';
import { ApiError, api, type Member } from '@/lib/airdrop/api';
import { clearReferralCode, clearToken, loadToken, saveToken } from '@/lib/airdrop/session';

/** A sign-in that has been issued a message but not yet signed it. */
export interface PendingSignIn {
  nonce: string;
  message: string;
  /** False when this wallet has never joined: terms must be accepted first. */
  registered: boolean;
}

export interface AirdropContextValue {
  address: string | undefined;
  token: string | null;
  /** True once the stored session for the connected wallet has been looked up. */
  ready: boolean;
  member: Member | undefined;
  memberLoading: boolean;
  /** Step one: ask the server for the message to sign. */
  begin: () => Promise<PendingSignIn>;
  /** Step two: sign it and exchange the signature for a session. */
  complete: (pending: PendingSignIn, options?: { referralCode?: string | null; acceptTerms?: boolean }) => Promise<Member>;
  signOut: () => void;
  /** Refetch everything that depends on the member after they did something. */
  refresh: () => Promise<void>;
}

export const AirdropContext = createContext<AirdropContextValue | null>(null);

const SUPPORTED_CHAINS = new Set([1, 11155111, 31337]);

export default function AirdropProvider({ children }: { children: React.ReactNode }) {
  const { address } = useAccount();
  const chainId = useChainId();
  const { signMessageAsync } = useSignMessage();
  const queryClient = useQueryClient();

  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // Sessions are per wallet: switching accounts switches (or drops) the session.
  useEffect(() => {
    setToken(address ? loadToken(address) : null);
    setReady(true);
  }, [address]);

  const drop = useCallback(() => {
    if (address) clearToken(address);
    setToken(null);
    queryClient.removeQueries({ queryKey: ['airdrop', 'member'] });
  }, [address, queryClient]);

  const memberQuery = useQuery({
    queryKey: ['airdrop', 'member', 'me', address, token],
    queryFn: () => api.me(token as string),
    enabled: Boolean(token && address),
    staleTime: 30_000,
    retry: (count, error) => !(error instanceof ApiError && [401, 403].includes(error.status)) && count < 2,
  });

  // A token the server no longer accepts is not a session.
  useEffect(() => {
    const error = memberQuery.error;
    if (error instanceof ApiError && [401, 403].includes(error.status)) drop();
  }, [memberQuery.error, drop]);

  const begin = useCallback(async (): Promise<PendingSignIn> => {
    if (!address) throw new ApiError('Connect a wallet first.', 0);
    const issued = await api.nonce(address, SUPPORTED_CHAINS.has(chainId) ? chainId : undefined);
    return { nonce: issued.nonce, message: issued.message, registered: issued.registered };
  }, [address, chainId]);

  const complete = useCallback<AirdropContextValue['complete']>(
    async (pending, options) => {
      if (!address) throw new ApiError('Connect a wallet first.', 0);

      let signature: string;
      try {
        signature = await signMessageAsync({ message: pending.message });
      } catch {
        throw new ApiError('The signature request was cancelled.', 0);
      }

      const session = await api.verify({
        nonce: pending.nonce,
        signature,
        referral_code: options?.referralCode ?? null,
        accept_terms: options?.acceptTerms ?? false,
      });

      saveToken(address, session.token, session.expires_at);
      clearReferralCode();
      setToken(session.token);
      queryClient.setQueryData(['airdrop', 'member', 'me', address, session.token], session.user);
      await queryClient.invalidateQueries({ queryKey: ['airdrop', 'tasks'] });

      return session.user;
    },
    [address, queryClient, signMessageAsync],
  );

  const signOut = useCallback(() => {
    if (token) api.logout(token).catch(() => undefined);
    drop();
  }, [token, drop]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['airdrop'] });
  }, [queryClient]);

  const value = useMemo<AirdropContextValue>(
    () => ({
      address,
      token,
      ready,
      member: memberQuery.data,
      memberLoading: Boolean(token) && memberQuery.isLoading,
      begin,
      complete,
      signOut,
      refresh,
    }),
    [address, token, ready, memberQuery.data, memberQuery.isLoading, begin, complete, signOut, refresh],
  );

  return <AirdropContext.Provider value={value}>{children}</AirdropContext.Provider>;
}

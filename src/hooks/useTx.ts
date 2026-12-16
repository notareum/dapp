'use client';

import { useCallback, useRef, useState } from 'react';
import { useAccount, useConfig, useWriteContract } from 'wagmi';
import { simulateContract, waitForTransactionReceipt } from 'wagmi/actions';
import type { Abi, Address, Hash, TransactionReceipt } from 'viem';
import { CHAIN } from '@/lib/contracts';
import { describeError } from '@/lib/txErrors';
import { ensureWalletNetwork } from '@/lib/walletNetwork';

export type TxPhase = 'idle' | 'wallet' | 'confirming' | 'confirmed' | 'failed';

export interface TxState {
  phase: TxPhase;
  /** What is being done, e.g. "Approve NOTA". */
  label?: string;
  hash?: Hash;
  error?: string;
}

export interface TxCall {
  address: Address;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
}

export interface UseTx extends TxState {
  /** True from the wallet prompt until the transaction is mined or fails. */
  busy: boolean;
  /**
   * Simulates the call, asks the wallet to send it and waits for the receipt.
   * Resolves with the receipt, or `null` when anything failed (the reason is in `error`).
   */
  send(label: string, call: TxCall): Promise<TransactionReceipt | null>;
  /** Reports a failure that happened before any transaction was built. */
  fail(label: string, message: string): void;
  reset(): void;
}

/**
 * One transaction at a time: simulate (so reverts are decoded before the wallet
 * opens), move the wallet to the selected network, write, then wait for the receipt.
 */
export function useTx(onConfirmed?: (receipt: TransactionReceipt) => void): UseTx {
  const config = useConfig();
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [state, setState] = useState<TxState>({ phase: 'idle' });
  const onConfirmedRef = useRef(onConfirmed);
  onConfirmedRef.current = onConfirmed;

  const send = useCallback(
    async (label: string, call: TxCall): Promise<TransactionReceipt | null> => {
      if (!address) {
        setState({ phase: 'failed', label, error: 'Connect a wallet first.' });
        return null;
      }
      setState({ phase: 'wallet', label });
      try {
        const { request } = await simulateContract(config, {
          address: call.address,
          abi: call.abi as Abi,
          functionName: call.functionName,
          args: call.args,
          account: address,
          chainId: CHAIN.id,
        });
        await ensureWalletNetwork(config);
        const hash = await writeContractAsync(request);
        setState({ phase: 'confirming', label, hash });
        const receipt = await waitForTransactionReceipt(config, { hash, chainId: CHAIN.id });
        if (receipt.status !== 'success') {
          setState({ phase: 'failed', label, hash, error: 'The transaction was mined but reverted.' });
          return null;
        }
        setState({ phase: 'confirmed', label, hash });
        onConfirmedRef.current?.(receipt);
        return receipt;
      } catch (err) {
        setState((prev) => ({ phase: 'failed', label, hash: prev.hash, error: describeError(err) }));
        return null;
      }
    },
    [address, config, writeContractAsync],
  );

  const fail = useCallback((label: string, message: string) => {
    setState({ phase: 'failed', label, error: message });
  }, []);

  const reset = useCallback(() => setState({ phase: 'idle' }), []);

  return {
    ...state,
    busy: state.phase === 'wallet' || state.phase === 'confirming',
    send,
    fail,
    reset,
  };
}

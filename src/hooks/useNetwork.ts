'use client';

import {
  CHAIN_LABEL,
  CHAIN_SHORT_LABEL,
  DEFAULT_CHAIN_LABEL,
  DEFAULT_CHAIN_SHORT_LABEL,
  DEFAULT_NATIVE_SYMBOL,
  NATIVE_SYMBOL,
} from '@/lib/contracts';
import { useHydrated } from './useHydrated';

/*
 * Pages are pre-rendered on the build's default network, so what names the
 * network has to say the same during hydration and change right after.
 */

/** Display name of the selected network, safe to render from. */
export function useNetworkLabel(): string {
  return useHydrated() ? CHAIN_LABEL : DEFAULT_CHAIN_LABEL;
}

/** The selected network in a few letters, safe to render from. */
export function useNetworkShortLabel(): string {
  return useHydrated() ? CHAIN_SHORT_LABEL : DEFAULT_CHAIN_SHORT_LABEL;
}

/** Symbol of the selected network's gas coin, safe to render from. */
export function useNativeSymbol(): string {
  return useHydrated() ? NATIVE_SYMBOL : DEFAULT_NATIVE_SYMBOL;
}

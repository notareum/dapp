'use client';

import { useEffect, useState } from 'react';

// Set once the first client render has been committed. Pages opened later by
// client-side navigation are not hydrating, so they can skip the placeholder pass.
let hydrated = false;

/**
 * False during server rendering and the hydration pass, true afterwards.
 *
 * The site is a static export: every page is pre-rendered with no wallet. Wagmi
 * restores the previous session synchronously in the browser, so the first
 * client render would otherwise differ from the HTML. React does not repair
 * mismatched attributes during hydration, which leaves buttons that were
 * rendered `disabled` stuck that way. Gating wallet-derived values on this flag
 * keeps the first render identical to the HTML and applies the real values in a
 * normal update right after.
 */
export function useHydrated(): boolean {
  const [ready, setReady] = useState(hydrated);
  useEffect(() => {
    hydrated = true;
    setReady(true);
  }, []);
  return ready;
}

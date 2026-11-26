'use client';

import { WagmiProvider, createConfig, http } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConnectKitProvider, getDefaultConfig } from 'connectkit';
import { useTheme } from 'next-themes';
import { useState, useEffect } from 'react';
import { CHAIN, RPC_URL } from '@/lib/contracts';

const config = createConfig(
  getDefaultConfig({
    chains: [CHAIN],
    transports: {
      [CHAIN.id]: http(RPC_URL),
    },
    walletConnectProjectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || '',
    appName: 'Notareum',
    appDescription: 'The Trust Layer for Web3',
    appUrl: 'https://notareum.com',
    appIcon: 'https://notareum.com/logo.png',
  })
);

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider
          theme="auto"
          mode={mounted ? (resolvedTheme === 'dark' ? 'dark' : 'light') : 'auto'}
          options={{
            enforceSupportedChains: false,
            initialChainId: CHAIN.id,
          }}
        >
          {children}
        </ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

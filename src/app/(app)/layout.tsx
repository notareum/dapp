'use client';

import Sidebar from '@/components/Sidebar';
import { useAccount } from 'wagmi';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { captureReferralFromUrl, rememberDestination } from '@/lib/airdrop/session';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isConnected, isConnecting, isReconnecting } = useAccount();

  useEffect(() => {
    // If not connected and not mid-connect, send back to entry. Keep hold of an
    // invitation code and of where they were going, so connecting brings them back.
    if (!isConnected && !isConnecting && !isReconnecting) {
      captureReferralFromUrl();
      if (pathname && pathname !== '/') rememberDestination(pathname);
      router.replace('/');
    }
  }, [isConnected, isConnecting, isReconnecting, router, pathname]);

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
      <Sidebar />
      {/* Clipped, not hidden: `hidden` would make this a scroll container and stop `sticky` from working inside pages. */}
      <main className="flex-1 min-w-0 overflow-x-clip pt-14 lg:pt-0">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}

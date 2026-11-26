'use client';

import AirdropProvider from '@/components/airdrop/AirdropProvider';
import JoinPanel from '@/components/airdrop/JoinPanel';
import { useAirdrop } from '@/hooks/useAirdrop';
import { isApiConfigured } from '@/lib/airdrop/api';

function Gate({ children }: { children: React.ReactNode }) {
  const { ready, token, member, memberLoading } = useAirdrop();

  if (!isApiConfigured) {
    return (
      <div className="glass-panel p-10 text-center">
        <h1 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          The airdrop program is not open yet
        </h1>
        <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
          This build has no airdrop server configured. Set NEXT_PUBLIC_AIRDROP_API_URL and rebuild.
        </p>
      </div>
    );
  }

  if (!ready || (token && memberLoading && !member)) {
    return (
      <div className="glass-panel p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading your membership…
      </div>
    );
  }

  if (!token || !member) return <JoinPanel />;

  return <>{children}</>;
}

export default function AirdropLayout({ children }: { children: React.ReactNode }) {
  return (
    <AirdropProvider>
      <Gate>{children}</Gate>
    </AirdropProvider>
  );
}

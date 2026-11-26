'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function MyResourcesPage() {
  return (
    <div>
      <PageHeader
        title="My Resources"
        description="Resources registered by the connected wallet."
        actions={
          <Link href="/registry" className="btn-secondary text-sm whitespace-nowrap">
            Register resource
          </Link>
        }
      />

      {isDeployed(CONTRACTS.notaRegistry) ? (
        <div className="glass-panel p-8 sm:p-10 text-center">
          <div className="font-semibold text-base mb-1.5" style={{ color: 'var(--text)' }}>
            No list to show yet
          </div>
          <p className="text-sm max-w-lg mx-auto leading-relaxed mb-5" style={{ color: 'var(--text-muted)' }}>
            The registry stores resources by ID and has no way to list them by owner, so this page needs an indexer that
            is not running yet. Until then, look a resource up by its ID or alias.
          </p>
          <Link href="/registry/search" className="btn-primary text-sm">
            Search by ID or alias
          </Link>
        </div>
      ) : (
        <NotDeployed what="The registry" />
      )}
    </div>
  );
}

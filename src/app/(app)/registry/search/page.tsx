'use client';

import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import ResolveForm from '@/components/registry/ResolveForm';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function RegistrySearchPage() {
  return (
    <div>
      <PageHeader
        title="Search Registry"
        description="Resolve a registered resource by its 32-byte ID or by its alias, and see who owns it and whether it is verified."
      />
      {isDeployed(CONTRACTS.notaRegistry) ? (
        <div className="max-w-2xl">
          <ResolveForm />
        </div>
      ) : (
        <NotDeployed what="Registry search" />
      )}
    </div>
  );
}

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
        description="Find a minted .nota file by its notaId, its alias, or the ID of the resource it describes. See who issued it, its status, and whether it is the verified file for its resource."
      />
      {isDeployed(CONTRACTS.notaRegistry) ? (
        <div className="max-w-3xl">
          <ResolveForm />
        </div>
      ) : (
        <NotDeployed what="Registry search" />
      )}
    </div>
  );
}

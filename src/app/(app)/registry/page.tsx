'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import RegisterForm from '@/components/registry/RegisterForm';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function RegistryPage() {
  const deployed = isDeployed(CONTRACTS.notaRegistry);

  return (
    <div>
      <PageHeader
        title="Registry"
        description="Register blockchain resources. Every registration anchors a resource to the on-chain Notareum Registry, where anyone can resolve it by ID or alias."
        actions={
          <Link href="/registry/search" className="btn-secondary text-sm whitespace-nowrap">
            Search registry
          </Link>
        }
      />

      {deployed ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
          <RegisterForm />

          <div className="glass-panel p-6 space-y-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              What gets registered
            </h2>
            <ul className="space-y-3 text-sm" style={{ color: 'var(--text-body)' }}>
              <li>
                <span className="font-semibold">Type, chain and identifier</span> together define the resource. Its ID is
                their hash, so the same resource always gets the same ID.
              </li>
              <li>
                <span className="font-semibold">Alias</span> is an optional human-readable name that resolves to the
                resource. Registering one costs an alias fee in NOTA.
              </li>
              <li>
                <span className="font-semibold">Proof hash</span> commits to off-chain evidence. Leave it blank to use
                the hash of the identifier.
              </li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <Link href="/registry/my-resources" className="btn-secondary btn-secondary-fill-hover text-sm">
                My resources
              </Link>
              <Link href="/verification" className="btn-secondary btn-secondary-fill-hover text-sm">
                Request verification
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <NotDeployed what="The registry" />
      )}
    </div>
  );
}

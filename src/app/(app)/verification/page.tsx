'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import RequestVerificationForm from '@/components/verification/RequestVerificationForm';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function VerificationPage() {
  const deployed = isDeployed(CONTRACTS.verificationEngine, CONTRACTS.notaToken);

  return (
    <div>
      <PageHeader
        title="Verification"
        description="Request on-chain verification for a registered resource. Staked validators attest to it, and the request resolves once the level's quorum is reached."
        actions={
          <Link href="/verification/attest" className="btn-secondary text-sm whitespace-nowrap">
            Attest as validator
          </Link>
        }
      />

      {deployed ? (
        <div className="space-y-8">
          <RequestVerificationForm />

          <section>
            <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text)' }}>
              My Verification Requests
            </h2>
            <div className="glass-panel p-8 sm:p-10 text-center">
              <p className="text-sm max-w-lg mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Listing the requests a wallet has submitted needs an indexer that is not running yet. A resource&apos;s
                current status is shown when you{' '}
                <Link href="/registry/search" style={{ color: 'var(--brand)' }}>
                  look it up in the registry
                </Link>
                .
              </p>
            </div>
          </section>
        </div>
      ) : (
        <NotDeployed what="Verification" />
      )}
    </div>
  );
}

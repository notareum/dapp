'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import RequestVerificationForm from '@/components/verification/RequestVerificationForm';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function VerificationPage() {
  const deployed = isDeployed(CONTRACTS.verificationEngine, CONTRACTS.notaRegistry, CONTRACTS.notaToken);

  return (
    <div>
      <PageHeader
        title="Verification"
        description="Every minted file is registered. Social verification is the further step: staked validators attest to a file, and once the level's quorum approves, it becomes the verified file for its resource."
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
                Listing the requests a wallet has submitted needs an indexer that is not running yet. To follow one
                request, enter the file&apos;s notaId above, or find the file under{' '}
                <Link href="/registry/my-resources" style={{ color: 'var(--brand)' }}>
                  My files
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

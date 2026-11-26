'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import ImportNotaPanel from '@/components/nota/ImportNotaPanel';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function NotaImportPage() {
  return (
    <div>
      <PageHeader
        title="Import and Verify"
        description="Open a .nota file someone shared with you. The file is checked for tampering, its signature is checked against the issuer, and the registry is asked whether it was really minted."
        actions={
          <Link href="/nota" className="btn-secondary text-sm whitespace-nowrap">
            Create .nota
          </Link>
        }
      />

      {isDeployed(CONTRACTS.notaRegistry) ? (
        <div className="max-w-2xl">
          <ImportNotaPanel />
        </div>
      ) : (
        <NotDeployed what="Checking .nota files" />
      )}
    </div>
  );
}

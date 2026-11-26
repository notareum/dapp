'use client';

import Link from 'next/link';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import MintNotaForm from '@/components/nota/MintNotaForm';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function NotaPage() {
  return (
    <div>
      <PageHeader
        title=".nota Files"
        description="A .nota file is created by minting it. You describe a resource, sign the description, and the registry records it. The file you download carries the content, your signature and the registry's receipt."
        actions={
          <Link href="/nota/import" className="btn-secondary text-sm whitespace-nowrap">
            Open a file
          </Link>
        }
      />

      {isDeployed(CONTRACTS.notaRegistry) ? (
        <div className="max-w-2xl">
          <MintNotaForm heading="Create .nota" />
        </div>
      ) : (
        <NotDeployed what="Creating .nota files" />
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import CreateNotaForm from '@/components/nota/CreateNotaForm';

export default function NotaPage() {
  return (
    <div>
      <PageHeader
        title=".nota Files"
        description="Create and sign portable .nota files. A .nota file captures a resource reference plus a cryptographic signature that anyone can check."
        actions={
          <Link href="/nota/import" className="btn-secondary text-sm whitespace-nowrap">
            Import and verify
          </Link>
        }
      />

      <div className="max-w-2xl">
        <CreateNotaForm />
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import ImportNotaPanel from '@/components/nota/ImportNotaPanel';

export default function NotaImportPage() {
  return (
    <div>
      <PageHeader
        title="Import and Verify"
        description="Open a .nota file someone shared with you and inspect what it contains."
        actions={
          <Link href="/nota" className="btn-secondary text-sm whitespace-nowrap">
            Create .nota
          </Link>
        }
      />

      <div className="max-w-2xl">
        <ImportNotaPanel />
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { NotaStatus } from '@notareum/sdk';
import NotDeployed from '@/components/NotDeployed';
import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import ResourceCard from '@/components/ResourceCard';
import { MY_NOTAS_WINDOW_BLOCKS, useMyNotas } from '@/hooks/useMyNotas';
import { useRebuildNota } from '@/hooks/useRebuildNota';
import { CONTRACTS, isDeployed } from '@/lib/contracts';

export default function MyResourcesPage() {
  const deployed = isDeployed(CONTRACTS.notaRegistry);
  const files = useMyNotas();
  const download = useRebuildNota();

  return (
    <div>
      <PageHeader
        title="My Files"
        description="The .nota files the connected wallet has minted, with their current status on the registry."
        actions={
          <Link href="/registry" className="btn-secondary text-sm whitespace-nowrap">
            Mint a file
          </Link>
        }
      />

      {!deployed ? (
        <NotDeployed what="The registry" />
      ) : files.isLoading ? (
        <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Reading the registry…
        </div>
      ) : files.isError ? (
        <div className="glass-panel p-8 sm:p-10 text-center">
          <p className="text-sm max-w-lg mx-auto leading-relaxed mb-5" style={{ color: 'var(--text-muted)' }}>
            The list could not be read from this RPC endpoint. A file can still be looked up by its notaId or alias.
          </p>
          <Link href="/registry/search" className="btn-primary text-sm">
            Search by notaId or alias
          </Link>
        </div>
      ) : !files.data || files.data.items.length === 0 ? (
        <div className="glass-panel p-8 sm:p-10 text-center">
          <div className="font-semibold text-base mb-1.5" style={{ color: 'var(--text)' }}>
            No files yet
          </div>
          <p className="text-sm max-w-lg mx-auto leading-relaxed mb-5" style={{ color: 'var(--text-muted)' }}>
            {files.data?.partial
              ? `This wallet has minted nothing in the last ${MY_NOTAS_WINDOW_BLOCKS.toLocaleString('en-US')} blocks. Older files can be looked up by notaId or alias.`
              : 'This wallet has not minted a .nota file on this network.'}
          </p>
          <Link href="/registry" className="btn-primary text-sm">
            Mint a file
          </Link>
        </div>
      ) : (
        <div className="space-y-4 max-w-3xl">
          {files.data.partial && (
            <Notice
              message={{
                kind: 'info',
                text: 'This list may be incomplete: it is read from recent event logs, not from an index. Older files can be looked up by notaId or alias.',
              }}
            />
          )}
          <Notice message={download.message} />
          {files.data.items.map(({ minted, record }) => (
            <ResourceCard
              key={minted.notaId}
              record={record}
              resource={{
                resourceId: minted.resourceId,
                resourceType: -1,
                typeName: minted.type,
                chainId: minted.chain.chainId,
                identifier: minted.identifier,
                canonical: '',
              }}
              name={minted.name}
              alias={minted.alias}
              chainName={minted.chain.name}
              now={files.data.now}
              actions={
                <>
                  <button
                    type="button"
                    className="btn-secondary text-sm"
                    disabled={download.busy}
                    onClick={() => void download.rebuild(minted.notaId)}
                  >
                    Download .nota
                  </button>
                  {record.status === NotaStatus.REGISTERED && (
                    <Link href={`/verification/#${minted.notaId}`} className="btn-secondary text-sm">
                      Request verification
                    </Link>
                  )}
                </>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import { NotareumNotaRegistryABI } from '@notareum/sdk';
import { useReadContracts } from 'wagmi';
import InfoRow from '@/components/InfoRow';
import NotDeployed from '@/components/NotDeployed';
import PageHeader from '@/components/PageHeader';
import MintNotaForm from '@/components/nota/MintNotaForm';
import { CHAIN, CONTRACTS, isDeployed } from '@/lib/contracts';
import { formatTokenExact } from '@/lib/format';

const registry = { address: CONTRACTS.notaRegistry, abi: NotareumNotaRegistryABI, chainId: CHAIN.id } as const;

export default function RegistryPage() {
  const deployed = isDeployed(CONTRACTS.notaRegistry);
  const fees = useReadContracts({
    allowFailure: true,
    contracts: [
      { ...registry, functionName: 'mintFee' },
      { ...registry, functionName: 'aliasFee' },
      { ...registry, functionName: 'ruleset' },
    ],
    query: { enabled: deployed },
  });
  const fee = (index: number) => {
    const entry = fees.data?.[index];
    if (entry?.status !== 'success') return '—';
    const value = entry.result as bigint;
    return value === 0n ? 'None' : formatTokenExact(value, 'NOTA');
  };
  const ruleset = fees.data?.[2]?.status === 'success' ? String(fees.data[2].result) : '—';

  return (
    <div>
      <PageHeader
        title="Registry"
        description="Every .nota file is created by minting it on the Notareum Registry. Minting checks the content against the registry's rules and records the file, so a file is on the registry from the moment it exists."
        actions={
          <Link href="/registry/search" className="btn-secondary text-sm whitespace-nowrap">
            Search registry
          </Link>
        }
      />

      {deployed ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
          <MintNotaForm heading="Mint a .nota file" />

          <div className="glass-panel p-6 space-y-4">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              What minting records
            </h2>
            <ul className="space-y-3 text-sm" style={{ color: 'var(--text-body)' }}>
              <li>
                <span className="font-semibold">The file</span>, under its notaId: your signature over the whole
                content. You are the issuer and the record cannot be transferred.
              </li>
              <li>
                <span className="font-semibold">The resource</span>, under a resource ID that is the hash of type,
                chain and identifier. Anyone can mint a file about a resource; only a socially verified file speaks
                for it.
              </li>
              <li>
                <span className="font-semibold">An alias</span>, if you give one. It resolves to your current file for
                the resource and stays with it when you replace the file.
              </li>
              <li>
                <span className="font-semibold">Registered is not verified.</span> A minted file has passed format and
                safety rules. Whether it is true is for validators, through social verification.
              </li>
            </ul>
            <div>
              <InfoRow label="Mint fee" value={fee(0)} />
              <InfoRow label="Alias fee" value={fee(1)} hint="Charged once, when an alias is first registered" />
              <InfoRow label="Gate ruleset" value={ruleset} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/registry/my-resources" className="btn-secondary btn-secondary-fill-hover text-sm">
                My files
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

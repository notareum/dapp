'use client';

import type { NotaRecord, ResourceRecord } from '@notareum/sdk';
import { NotaStatus } from '@notareum/sdk';
import ControlProofBadge from './nota/ControlProofBadge';
import StatusBadge from './StatusBadge';
import { formatDateTime, truncateMiddle } from '@/lib/format';
import { LEVEL_LABEL, ZERO_HASH, chainLabel, resourceTypeLabel } from '@/lib/resources';

interface ResourceCardProps {
  /** The registry's record of the minted .nota file. */
  record: NotaRecord;
  /** The resource the file describes, when the registry returned it. */
  resource: ResourceRecord | null;
  /** Display name from the file's content, when it is known (the record does not store it). */
  name?: string;
  /** Alias from the file's content, when it is known. */
  alias?: string;
  /** Chain name from the file's content, for chains without an EIP-155 ID. */
  chainName?: string;
  /** True when this file is the one that speaks for its resource. */
  canonical?: boolean;
  /** The chain's current time in seconds, to tell whether the file has expired. */
  now?: bigint | number;
  /** Buttons or links shown under the record. */
  actions?: React.ReactNode;
}

/** One minted .nota file as the registry records it. */
export default function ResourceCard({ record, resource, name, alias, chainName, canonical, now, actions }: ResourceCardProps) {
  const expired = record.expiresAt !== 0 && now !== undefined && Number(now) > record.expiresAt;
  const typeLabel = resource ? resourceTypeLabel(resource.typeName ?? resource.resourceType) : 'Resource';
  const chain = resource ? chainLabel(resource.chainId, chainName) : '';
  const title = alias || name || (resource ? truncateMiddle(resource.identifier, 14, 10) : truncateMiddle(record.notaId, 12, 8));
  const verified = record.status === NotaStatus.VERIFIED;

  const rows: Array<[string, string]> = [];
  if (resource) rows.push(['identifier', resource.identifier]);
  rows.push(['notaId', record.notaId], ['resourceId', record.resourceId], ['issuer', record.issuer]);
  rows.push(['minted', formatDateTime(record.mintedAt)]);
  if (record.expiresAt !== 0) rows.push([expired ? 'expired' : 'expires', formatDateTime(record.expiresAt)]);
  if (record.supersedes !== ZERO_HASH) rows.push(['replaces', record.supersedes]);
  if (record.supersededBy !== ZERO_HASH) rows.push(['replaced by', record.supersededBy]);

  return (
    <div className="card w-full text-left p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="font-semibold text-sm break-words" style={{ color: 'var(--text)' }}>
            {title}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{typeLabel}</span>
            {chain && (
              <>
                <span>·</span>
                <span>{chain}</span>
              </>
            )}
            {verified && (
              <>
                <span>·</span>
                <span>{LEVEL_LABEL[record.level] ?? 'Basic'} level</span>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ControlProofBadge value={record.controlProof} />
          <StatusBadge status={record.status} expired={expired} />
        </div>
      </div>

      <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="flex flex-col gap-1.5 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-3">
              <span className="opacity-60 w-24 flex-shrink-0">{label}</span>
              <span className="min-w-0 break-all">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {canonical !== undefined && (
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          {canonical
            ? 'This is the canonical file for its resource: the one validators verified.'
            : verified
              ? 'This file is verified but is not the canonical file for its resource.'
              : record.controlProof === 'self'
                ? 'Registered by the account that controls this address. Not socially verified.'
                : 'Registered, not socially verified. Anyone can mint a file about a resource, so this one does not speak for it.'}
        </p>
      )}

      {actions && <div className="flex flex-wrap gap-2 mt-4">{actions}</div>}
    </div>
  );
}

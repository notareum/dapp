'use client';

import Link from 'next/link';
import { NOTA_STATUS_STRINGS, type NotaFile, type NotaStanding } from '@notareum/sdk';
import ControlProofBadge from '@/components/nota/ControlProofBadge';
import DetailRow from '@/components/nota/DetailRow';
import DetailSection from '@/components/nota/DetailSection';
import StatusBadge from '@/components/StatusBadge';
import { formatDateTime } from '@/lib/format';
import { LEVEL_LABEL, STATUS_LABEL, chainLabel, resourceTypeLabel } from '@/lib/resources';

// One tone per reader state. Only a socially verified file is green; a registered
// one is deliberately neutral, and an unconfirmed one is visibly unsettled.
const STATE_TONE: Record<NotaStanding['state'], { color: string; bg: string; title: string }> = {
  invalid: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)', title: 'Invalid. Do not use this file.' },
  unconfirmed: { color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)', title: 'Not confirmed' },
  registered: { color: 'var(--brand)', bg: 'color-mix(in srgb, var(--brand) 10%, transparent)', title: 'Registered. Not socially verified.' },
  'socially-verified': { color: '#059669', bg: 'rgba(5, 150, 105, 0.12)', title: 'Socially verified' },
  warning: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)', title: 'Warning' },
};

const STATE_EXPLANATION: Record<NotaStanding['state'], string> = {
  invalid: 'The registry was asked and has no matching record, so the receipt in this file was not produced by a mint.',
  unconfirmed:
    'The file is well formed and signed by its issuer, but the registry has not confirmed it. Do not treat it as registered or verified, whatever it says about itself.',
  registered:
    'The registry holds this file. That means its content passed the Conformance Gate and was signed by the issuer. It does not mean that validators have checked it.',
  'socially-verified': 'A quorum of staked validators attested to this file.',
  warning: 'Do not use this resource as a destination for a transaction unless you have another reason to trust it.',
};

/**
 * A .nota file that passed the offline checks, with the state a reader is
 * allowed to present for it (protocol v1.1, "Trust Rules for Readers") and
 * never a stronger one.
 */
export default function NotaFileView({
  fileName,
  file,
  standing,
  busy,
  onRecheck,
}: {
  fileName: string;
  file: NotaFile;
  standing: NotaStanding;
  busy: boolean;
  onRecheck: () => void;
}) {
  const tone = STATE_TONE[standing.state];
  const content = file.content;
  const record = standing.record;
  const snapshot = file.statusSnapshot;
  // After an invalid verdict from the registry the content is not shown as if it were a file.
  const showContent = standing.state !== 'invalid';

  return (
    <div className="space-y-5">
      <div className="rounded-lg px-4 py-3" style={{ background: tone.bg, color: tone.color }} role={standing.state === 'registered' || standing.state === 'socially-verified' ? 'status' : 'alert'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold">
            {standing.state === 'socially-verified' || standing.state === 'warning' ? standing.label : tone.title}
          </div>
          <button type="button" className="text-xs underline" disabled={busy} onClick={onRecheck}>
            Check the registry again
          </button>
        </div>
        <div className="text-xs mt-1 font-mono break-all">{fileName}</div>
        <p className="text-xs mt-2">{STATE_EXPLANATION[standing.state]}</p>
        {standing.notes.map((note) => (
          <p key={note} className="text-xs mt-1.5">
            {note}
          </p>
        ))}
      </div>

      {showContent && (
        <>
          <DetailSection title="Resource">
            <DetailRow label="Type">{resourceTypeLabel(content.type)}</DetailRow>
            <DetailRow label="Chain">
              {chainLabel(content.chain.chainId, content.chain.name)} ({content.chain.name}, {content.chain.network}
              {content.chain.chainId ? `, ${content.chain.chainId}` : ''})
            </DetailRow>
            <DetailRow label="Identifier">{content.resource.identifier}</DetailRow>
            {content.resource.name && <DetailRow label="Name">{content.resource.name}</DetailRow>}
            {content.resource.alias && <DetailRow label="Alias">{content.resource.alias}</DetailRow>}
            {content.resource.description && <DetailRow label="Description">{content.resource.description}</DetailRow>}
            <DetailRow label="Control">
              <ControlProofBadge value={standing.controlProof} />
            </DetailRow>
            {content.expiresAt !== 0 && (
              <DetailRow label={standing.expired ? 'Expired' : 'Expires'}>{formatDateTime(content.expiresAt)}</DetailRow>
            )}
          </DetailSection>

          <DetailSection title="Issuer">
            <DetailRow label="Account">{content.issuer.account}</DetailRow>
            {content.issuer.name && <DetailRow label="Name">{content.issuer.name}</DetailRow>}
            {content.issuer.entityType && <DetailRow label="Type">{content.issuer.entityType}</DetailRow>}
            <DetailRow label="Signature">
              {file.signatureVerified
                ? 'Signed by the issuer account (checked in your browser)'
                : 'Contract account signature. It can only be checked by the registry.'}
            </DetailRow>
            <DetailRow label="Issued">{formatDateTime(content.issuedAt)}</DetailRow>
          </DetailSection>

          <DetailSection title="Registry">
            {record ? (
              <>
                <DetailRow label="Status">
                  <StatusBadge status={record.status} expired={standing.expired} />
                </DetailRow>
                {standing.level && <DetailRow label="Level">{LEVEL_LABEL[record.level] ?? standing.level}</DetailRow>}
                {standing.canonical !== null && (
                  <DetailRow label="Canonical">
                    {standing.canonical ? 'Yes. This is the verified file for its resource.' : 'No'}
                  </DetailRow>
                )}
                <DetailRow label="Minted">{formatDateTime(record.mintedAt)}</DetailRow>
                {standing.supersededBy && <DetailRow label="Replaced by">{standing.supersededBy}</DetailRow>}
              </>
            ) : (
              <DetailRow label="Status">Not confirmed with the registry</DetailRow>
            )}
            <DetailRow label="notaId">{file.notaId}</DetailRow>
            <DetailRow label="resourceId">{file.resourceId}</DetailRow>
            <DetailRow label="Registry">
              {file.receipt.registry.address} (chain {file.receipt.registry.chainId})
            </DetailRow>
            <DetailRow label="Mint tx">{file.receipt.transactionHash}</DetailRow>
            <DetailRow label="Block">{file.receipt.blockNumber}</DetailRow>
            <DetailRow label="Ruleset">{file.receipt.ruleset}</DetailRow>
          </DetailSection>

          {snapshot && (
            <DetailSection title="Snapshot carried in the file">
              <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                A copy of the status as of {formatDateTime(snapshot.asOfTime)}, written into the file by whoever held it.
                It is not proof and may be out of date. The registry status above is the one that counts.
              </p>
              <DetailRow label="Status then">{STATUS_LABEL[NOTA_STATUS_STRINGS.indexOf(snapshot.status)] ?? snapshot.status}</DetailRow>
              {snapshot.level && <DetailRow label="Level then">{snapshot.level}</DetailRow>}
            </DetailSection>
          )}

          {file.metadata && (
            <DetailSection title="Metadata">
              <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Supplied by the issuer and not checked by anyone. Links are shown as text on purpose.
              </p>
              <pre className="text-xs max-h-64 overflow-auto">{JSON.stringify(file.metadata, null, 2)}</pre>
            </DetailSection>
          )}

          {standing.state === 'registered' && record && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/verification/#${file.notaId}`} className="btn-secondary text-sm">
                Request verification
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}

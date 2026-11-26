'use client';

import type { LegacyImport } from '@notareum/sdk';
import DetailRow from '@/components/nota/DetailRow';
import DetailSection from '@/components/nota/DetailSection';
import { chainLabel, resourceTypeLabel } from '@/lib/resources';
import { describeConformanceIssue } from '@/lib/sdkErrors';

/**
 * A v1.0 JSON document read as a draft. It is never shown as registered or
 * verified: whatever it says about itself is dropped on import.
 */
export default function LegacyDraftView({
  fileName,
  imported,
  onContinue,
}: {
  fileName: string;
  imported: LegacyImport;
  onContinue: (imported: LegacyImport, fileName: string) => void;
}) {
  const content = imported.draft.content;
  return (
    <div className="space-y-5">
      <div className="rounded-lg px-4 py-3" style={{ background: 'rgba(217, 119, 6, 0.12)', color: '#d97706' }} role="alert">
        <div className="text-sm font-semibold">Legacy v1.0 document. Not registered, not verified.</div>
        <div className="text-xs mt-1 font-mono break-all">{fileName}</div>
        <p className="text-xs mt-2">
          This is a v1.0 JSON document, which is no longer a .nota file. Anything it says about being verified is
          ignored. It has been read as a draft: to make it a .nota file, its issuer signs the draft and mints it.
        </p>
      </div>

      <DetailSection title="Draft">
        <DetailRow label="Type">{resourceTypeLabel(content.type)}</DetailRow>
        <DetailRow label="Chain">
          {chainLabel(content.chain.chainId, content.chain.name)} ({content.chain.name}, {content.chain.network})
        </DetailRow>
        <DetailRow label="Identifier">{content.resource.identifier}</DetailRow>
        {content.resource.name && <DetailRow label="Name">{content.resource.name}</DetailRow>}
        {content.resource.alias && <DetailRow label="Alias">{content.resource.alias}</DetailRow>}
        {content.resource.description && <DetailRow label="Description">{content.resource.description}</DetailRow>}
        {content.issuer.account && <DetailRow label="v1.0 issuer">{content.issuer.account}</DetailRow>}
        {content.issuer.name && <DetailRow label="Issuer name">{content.issuer.name}</DetailRow>}
      </DetailSection>

      {imported.notes.length > 0 && (
        <DetailSection title="Changed while importing">
          <ul className="text-xs space-y-1 list-disc pl-5" style={{ color: 'var(--text-muted)' }}>
            {imported.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </DetailSection>
      )}

      {imported.issues.length > 0 && (
        <DetailSection title="To fix before it can be minted">
          <ul className="text-xs space-y-1 list-disc pl-5" style={{ color: '#dc2626' }}>
            {imported.issues.map((issue) => (
              <li key={`${issue.field}-${issue.rule}-${issue.message}`}>{describeConformanceIssue(issue)}</li>
            ))}
          </ul>
        </DetailSection>
      )}

      <div>
        <button type="button" className="btn-primary text-sm" onClick={() => onContinue(imported, fileName)}>
          Continue to mint this draft
        </button>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          The connected wallet becomes the issuer of the new file. The form opens with these values filled in, and you
          can correct them before signing.
        </p>
      </div>
    </div>
  );
}

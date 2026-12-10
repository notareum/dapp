'use client';

import Chip from '@/components/airdrop/Chip';
import TallyMeter from '@/components/verification/TallyMeter';
import type { QueuedRequest } from '@/hooks/useVerificationQueue';
import { truncateMiddle } from '@/lib/format';
import { LEVEL_LABEL, chainLabel, resourceTypeLabel } from '@/lib/resources';

interface RequestQueueProps {
  requests: QueuedRequest[];
  /** The connected wallet's votes by request ID: `true` for an approval. */
  votes: Record<string, boolean>;
  /** `notaId` of the request open in the review panel. */
  selected: string | null;
  /** The registry chain's time in seconds, to mark a file that has expired. */
  now: number;
  onSelect: (request: QueuedRequest) => void;
}

/** The open verification requests as a list a validator picks from. */
export default function RequestQueue({ requests, votes, selected, now, onSelect }: RequestQueueProps) {
  return (
    <ul className="space-y-2">
      {requests.map((request) => {
        const { record, resource } = request;
        const active = selected === request.notaId;
        const vote = votes[request.requestId.toString()];
        const expired = !!record && record.expiresAt !== 0 && now > record.expiresAt;
        const title = resource ? truncateMiddle(resource.identifier, 12, 8) : truncateMiddle(request.notaId, 10, 8);
        const kind = resource
          ? `${resourceTypeLabel(resource.typeName ?? resource.resourceType)} · ${chainLabel(resource.chainId)}`
          : 'File details unavailable';

        return (
          <li key={request.requestId.toString()}>
            <button
              type="button"
              onClick={() => onSelect(request)}
              aria-pressed={active}
              className="w-full text-left rounded-xl p-3.5 transition-colors"
              style={{
                background: active ? 'color-mix(in srgb, var(--brand) 7%, var(--bg))' : 'var(--bg)',
                border: `1px solid ${active ? 'var(--brand)' : 'var(--border)'}`,
                boxShadow: active ? '0 0 0 3px color-mix(in srgb, var(--brand) 16%, transparent)' : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold font-mono truncate" style={{ color: 'var(--text)' }}>
                    {title}
                  </div>
                  <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                    {kind}
                  </div>
                </div>
                <span className="text-xs font-mono flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                  #{request.requestId.toString()}
                </span>
              </div>

              <div className="flex items-center gap-2.5 mt-3">
                <TallyMeter approvals={request.approvals} rejections={request.rejections} quorum={request.quorum} size="sm" />
                <span className="text-xs font-mono whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  {request.approvals + request.rejections}/{request.quorum}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <Chip tone="brand">{LEVEL_LABEL[request.level] ?? 'Basic'}</Chip>
                {record && (
                  <Chip tone="neutral">{record.controlProof === 'self' ? 'Issuer controls it' : 'Claimed by issuer'}</Chip>
                )}
                {expired && <Chip tone="err">Expired</Chip>}
                {vote !== undefined && <Chip tone={vote ? 'ok' : 'warn'}>{vote ? 'You approved' : 'You rejected'}</Chip>}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

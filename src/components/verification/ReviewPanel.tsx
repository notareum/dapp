'use client';

import Link from 'next/link';
import { useState } from 'react';
import { NotaStatus, NotareumVerificationEngineABI } from '@notareum/sdk';
import Notice, { type NoticeMessage } from '@/components/Notice';
import StatusBadge from '@/components/StatusBadge';
import TxNotice from '@/components/TxNotice';
import ControlProofBadge from '@/components/nota/ControlProofBadge';
import DetailRow from '@/components/nota/DetailRow';
import DetailSection from '@/components/nota/DetailSection';
import ReviewChecks from '@/components/verification/ReviewChecks';
import TallyMeter from '@/components/verification/TallyMeter';
import { useResourceFiles, useReviewFile, useReviewTarget, type ReviewRequest } from '@/hooks/useReview';
import { useTx } from '@/hooks/useTx';
import { CONTRACTS } from '@/lib/contracts';
import { formatDateTime, formatTokenAmount, formatTokenExact, truncateMiddle } from '@/lib/format';
import { saveNotaFile } from '@/lib/notaFile';
import { LEVEL_LABEL, STATUS_LABEL, ZERO_HASH, chainLabel, resourceTypeLabel } from '@/lib/resources';
import { buildReviewChecks } from '@/lib/reviewChecks';
import { describeSdkError } from '@/lib/sdkErrors';
import { MIN_STAKE } from '@/lib/staking';
import { tally, thresholdFor } from '@/lib/verification';

interface ReviewPanelProps {
  /** The file under review. */
  notaId: string;
  /** The request the queue listed for the file, when the review was opened from the queue. */
  requestId?: bigint;
  /** The connected wallet's votes by request ID: `true` for an approval. */
  votes: Record<string, boolean>;
  /** True when the connected wallet has enough stake to attest. */
  isValidator: boolean;
  /** Attestations the validator has left today. `null` for no limit. */
  left: bigint | null;
  /** Called after an attestation was sent, whether or not it went through. */
  onAttested: () => void;
  /** Opens the next request waiting for this validator, when there is one. */
  onNext?: () => void;
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/** How a resolved request ended, in one sentence. */
function outcome(request: ReviewRequest, status: number): NoticeMessage {
  const total = request.approvals + request.rejections;
  const passed = total > 0 && Math.floor((request.approvals * 10_000) / total) >= thresholdFor(request.level);
  const votes = `${count(request.approvals, 'approval')} and ${count(request.rejections, 'rejection')}`;
  if (!passed) {
    return { kind: 'info', text: `Request #${request.requestId} resolved as not verified, with ${votes}.` };
  }
  if (status === NotaStatus.VERIFIED) {
    return { kind: 'ok', text: `Request #${request.requestId} resolved with ${votes}. The file is socially verified.` };
  }
  return {
    kind: 'info',
    text: `Request #${request.requestId} resolved with ${votes}. The file's status is now: ${(STATUS_LABEL[status] ?? 'unknown').toLowerCase()}.`,
  };
}

/**
 * Everything a validator needs to attest to one request: the file as it was
 * minted, the votes so far, the checks the protocol asks for, and the vote.
 */
export default function ReviewPanel({ notaId, requestId, votes, isValidator, left, onAttested, onNext }: ReviewPanelProps) {
  const tx = useTx();
  const target = useReviewTarget(notaId, requestId);
  const rebuilt = useReviewFile(notaId);
  const siblings = useResourceFiles(target.data?.record.resourceId);
  // The vote cast from this panel, known before the logs are read again.
  const [cast, setCast] = useState<boolean | null>(null);

  if (target.isLoading) {
    return (
      <div className="glass-panel p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Reading the registry…
      </div>
    );
  }
  if (target.isError || !target.data) {
    return (
      <div className="glass-panel p-6 space-y-3">
        <div className="text-xs font-mono break-all" style={{ color: 'var(--text-muted)' }}>
          {notaId}
        </div>
        <Notice message={{ kind: 'err', text: describeSdkError(target.error, 'The registry could not be read.') }} />
      </div>
    );
  }

  const { record, resource, request, slotTaken, now } = target.data;
  const file = rebuilt.data?.file ?? null;
  const content = file?.content;

  const type = content?.type ?? resource?.typeName ?? resource?.resourceType ?? '';
  const chainId = content ? content.chain.chainId : Number(resource?.chainId ?? 0);
  const identifier = content?.resource.identifier ?? resource?.identifier ?? '';
  const chain = content || resource ? chainLabel(chainId, content?.chain.name) : '';
  const expired = record.expiresAt !== 0 && now > record.expiresAt;
  const title =
    content?.resource.alias || content?.resource.name || (identifier ? truncateMiddle(identifier, 14, 10) : truncateMiddle(notaId, 12, 8));

  const others = (siblings.data?.items ?? []).filter((m) => m.issuer.toLowerCase() !== record.issuer.toLowerCase());
  // Finding none in part of the history does not mean there are none.
  const otherIssuers =
    siblings.data && (others.length > 0 || !siblings.data.partial)
      ? new Set(others.map((m) => m.issuer.toLowerCase())).size
      : null;
  const checks = buildReviewChecks({ record, resource, file, otherIssuers });

  const open = request !== null && !request.resolved;
  const standing = request ? tally(request.level, request.approvals, request.rejections) : null;
  const vote = cast !== null ? cast : request ? votes[request.requestId.toString()] : undefined;

  async function attest(approved: boolean) {
    tx.reset();
    const receipt = await tx.send(approved ? 'Approve' : 'Reject', {
      address: CONTRACTS.verificationEngine,
      abi: NotareumVerificationEngineABI,
      functionName: 'submitAttestation',
      args: [notaId, approved],
    });
    if (receipt) setCast(approved);
    void target.refetch();
    onAttested();
  }

  function download() {
    if (rebuilt.data) saveNotaFile(rebuilt.data.bytes, content?.resource.alias || `${notaId.slice(0, 18)}.nota`);
  }

  // What the validator can do now, in the bar at the bottom of the panel.
  let decision: React.ReactNode;
  if (!request) {
    decision = (
      <Notice
        message={{ kind: 'info', text: 'There is no open verification request for this file, so there is nothing to attest to.' }}
      />
    );
  } else if (request.resolved) {
    decision = <Notice message={outcome(request, record.status)} />;
  } else if (vote !== undefined) {
    decision = (
      <Notice
        message={{
          kind: 'ok',
          text: `You ${vote ? 'approved' : 'rejected'} this request. It resolves when ${count(standing?.remaining ?? 0, 'more validator')} ${standing?.remaining === 1 ? 'attests' : 'attest'}.`,
        }}
      />
    );
  } else if (!isValidator) {
    decision = (
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        Only wallets with at least {formatTokenAmount(MIN_STAKE, { symbol: 'NOTA' })} staked can attest.{' '}
        <Link href="/staking" style={{ color: 'var(--brand)' }}>
          Stake NOTA
        </Link>{' '}
        to become a validator.
      </p>
    );
  } else if (left === 0n) {
    decision = (
      <Notice
        message={{ kind: 'info', text: "This validator has used all of today's attestations for its tier. The limit resets at midnight UTC." }}
      />
    );
  } else {
    decision = (
      // Wraps by the panel's own width: the panel is narrow beside the queue on a small laptop.
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => void attest(true)}
            disabled={tx.busy}
            className="btn-primary text-sm"
            style={{ opacity: tx.busy ? 0.5 : 1, cursor: tx.busy ? 'not-allowed' : 'pointer' }}
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => void attest(false)}
            disabled={tx.busy}
            className="btn-secondary text-sm"
            style={{ opacity: tx.busy ? 0.5 : 1, cursor: tx.busy ? 'not-allowed' : 'pointer' }}
          >
            Reject
          </button>
        </div>
        <p className="text-xs leading-relaxed flex-1 basis-56 min-w-0" style={{ color: 'var(--text-muted)' }}>
          Approve only if every check holds. A wrong approval can be disputed and slashed.
          {left !== null && ` ${left.toLocaleString('en-US')} left today.`}
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel">
      <div className="p-5 sm:p-6 space-y-6">
        {/* What is being asked */}
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="stat-label">
                {request ? `Request #${request.requestId} · ${LEVEL_LABEL[request.level] ?? 'Basic'} level` : 'No open request'}
              </div>
              <h2 className="text-xl font-bold mt-1 break-words" style={{ color: 'var(--text)', letterSpacing: '-0.01em' }}>
                {title}
              </h2>
              <div className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {resourceTypeLabel(type)}
                {chain && ` · ${chain}`}
              </div>
            </div>
            <StatusBadge status={record.status} expired={expired} />
          </div>

          {request && standing && (
            <div className="mt-5">
              <TallyMeter approvals={request.approvals} rejections={request.rejections} quorum={request.quorum} />
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>
                  {request.approvals} approved · {request.rejections} rejected
                  {open && ` · ${standing.remaining} still needed`}
                </span>
                {open && (
                  <span>
                    Verifies with {standing.needed} of {request.quorum} approvals
                  </span>
                )}
              </div>
              <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                {open &&
                  `Fee ${formatTokenExact(request.fee, 'NOTA')}, shared equally by the validators who approve if the file is verified. `}
                Requested by <span className="font-mono">{truncateMiddle(request.requester, 8, 6)}</span>
                {request.requester.toLowerCase() === record.issuer.toLowerCase() ? ', the issuer.' : ', who is not the issuer.'}
              </p>
            </div>
          )}

          {open && slotTaken && (
            <div className="mt-3">
              <Notice
                message={{
                  kind: 'err',
                  text: "Another issuer's file is already the verified file for this resource. This request cannot end as verified, whatever the votes.",
                }}
              />
            </div>
          )}
          {open && !slotTaken && standing && !standing.canStillVerify && (
            <div className="mt-3">
              <Notice
                message={{
                  kind: 'info',
                  text: `With ${count(request?.rejections ?? 0, 'rejection')}, this request can no longer reach the ${standing.needed} approvals it needs. It will resolve as not verified.`,
                }}
              />
            </div>
          )}
          {expired && (
            <div className="mt-3">
              <Notice message={{ kind: 'err', text: 'This file has expired. An expired file is no longer valid.' }} />
            </div>
          )}
        </div>

        {/* The file as it was minted */}
        <div className="space-y-5">
          {rebuilt.isLoading && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Rebuilding the file from its mint event…
            </p>
          )}
          {rebuilt.isError && (
            <Notice
              message={{
                kind: 'err',
                text: `The file's content could not be rebuilt from this RPC endpoint, so its name, alias, description and metadata are missing below. Do not approve a file you have not read. ${describeSdkError(rebuilt.error, '')}`.trim(),
              }}
            />
          )}

          <DetailSection title="Resource">
            <DetailRow label="Type">{resourceTypeLabel(type)}</DetailRow>
            {chain && (
              <DetailRow label="Chain">
                {chain}
                {content && ` (${content.chain.name}, ${content.chain.network}${chainId ? `, ${chainId}` : ''})`}
              </DetailRow>
            )}
            {identifier && <DetailRow label="Identifier">{identifier}</DetailRow>}
            {content?.resource.name && <DetailRow label="Name">{content.resource.name}</DetailRow>}
            {content?.resource.alias && <DetailRow label="Alias">{content.resource.alias}</DetailRow>}
            {content?.resource.description && <DetailRow label="Description">{content.resource.description}</DetailRow>}
            <DetailRow label="Control">
              <ControlProofBadge value={record.controlProof} />
            </DetailRow>
            {record.expiresAt !== 0 && <DetailRow label={expired ? 'Expired' : 'Expires'}>{formatDateTime(record.expiresAt)}</DetailRow>}
          </DetailSection>

          <DetailSection title="Issuer">
            <DetailRow label="Account">{record.issuer}</DetailRow>
            {content?.issuer.name && <DetailRow label="Name">{content.issuer.name}</DetailRow>}
            {content?.issuer.entityType && <DetailRow label="Type">{content.issuer.entityType}</DetailRow>}
            {content && <DetailRow label="Signed">{formatDateTime(content.issuedAt)}</DetailRow>}
            {others.length > 0 && (
              <DetailRow label="Other issuers">
                {others.slice(0, 5).map((m) => (
                  <span key={m.notaId} className="block">
                    {m.issuer}
                    {m.name && ` "${m.name}"`}
                    {resource?.canonical === m.notaId && ' (holds the verified file)'}
                  </span>
                ))}
                {others.length > 5 && <span className="block">and {others.length - 5} more</span>}
              </DetailRow>
            )}
          </DetailSection>

          <DetailSection title="Registry">
            <DetailRow label="notaId">{record.notaId}</DetailRow>
            <DetailRow label="resourceId">{record.resourceId}</DetailRow>
            <DetailRow label="Minted">{formatDateTime(record.mintedAt)}</DetailRow>
            {record.supersedes !== ZERO_HASH && <DetailRow label="Replaces">{record.supersedes}</DetailRow>}
            {file && <DetailRow label="Mint tx">{file.receipt.transactionHash}</DetailRow>}
          </DetailSection>

          {file?.metadata && (
            <DetailSection title="Metadata">
              <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Supplied by the issuer and not checked by anyone. Links are shown as text on purpose.
              </p>
              <pre className="text-xs max-h-64 overflow-auto">{JSON.stringify(file.metadata, null, 2)}</pre>
            </DetailSection>
          )}

          {rebuilt.data && (
            <button type="button" className="text-xs underline" style={{ color: 'var(--text-muted)' }} onClick={download}>
              Download the .nota file
            </button>
          )}
        </div>

        {/* What the protocol asks a validator to check */}
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            Before you approve
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Approve only if all six hold. What can be checked mechanically has been; the rest is your judgment.
          </p>
          <div className="mt-1">
            <ReviewChecks checks={checks} />
          </div>
        </div>
      </div>

      {/* The vote stays in reach while the file is read */}
      <div
        className="sticky bottom-0 px-5 sm:px-6 py-4 space-y-3 rounded-b-2xl"
        style={{ background: 'var(--bg-alt)', borderTop: '1px solid var(--border)' }}
      >
        <TxNotice tx={tx} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 basis-64 min-w-0">{decision}</div>
          {onNext && (vote !== undefined || !open) && (
            <button type="button" className="btn-secondary text-sm flex-shrink-0 whitespace-nowrap" onClick={onNext}>
              Next request
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

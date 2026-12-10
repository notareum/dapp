'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NotDeployed from '@/components/NotDeployed';
import Notice from '@/components/Notice';
import PageHeader from '@/components/PageHeader';
import TierBadge from '@/components/TierBadge';
import RequestQueue from '@/components/verification/RequestQueue';
import ReviewPanel from '@/components/verification/ReviewPanel';
import { useChainNow } from '@/hooks/useChainNow';
import { useMyAttestations } from '@/hooks/useMyAttestations';
import { lookupNota } from '@/hooks/useRegistryLookup';
import { EMPTY_POSITION, useStaking } from '@/hooks/useStaking';
import { QUEUE_WINDOW, useVerificationQueue, type QueuedRequest } from '@/hooks/useVerificationQueue';
import { useWallet } from '@/hooks/useWallet';
import { CONTRACTS, isDeployed } from '@/lib/contracts';
import { formatTokenAmount } from '@/lib/format';
import { isAlias, isBytes32 } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';
import { MIN_STAKE, dailyRemaining } from '@/lib/staking';

/** The file open in the review panel, and the request the queue listed for it. */
interface Selection {
  notaId: string;
  requestId?: bigint;
}

type Filter = 'todo' | 'all';

const NO_REQUESTS: QueuedRequest[] = [];
const NO_VOTES: Record<string, boolean> = {};

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="stat-label">{label}</span>
      <span className="text-sm font-mono font-semibold" style={{ color: 'var(--text)' }}>
        {value}
      </span>
    </div>
  );
}

export default function AttestPage() {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const staking = useStaking();
  const { now } = useChainNow();
  const queue = useVerificationQueue();
  const mine = useMyAttestations();
  const deployed = isDeployed(CONTRACTS.verificationEngine, CONTRACTS.notaRegistry, CONTRACTS.validatorStaking);

  const [selection, setSelection] = useState<Selection | null>(null);
  const [filter, setFilter] = useState<Filter>('todo');
  const [find, setFind] = useState('');
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const autoPicked = useRef(false);

  const position = staking.position ?? EMPTY_POSITION;
  const isValidator = position.stakedAmount >= MIN_STAKE;
  const left = dailyRemaining(position.tier, position.dailyVerifications, position.lastResetDay, now);

  const open = queue.data?.open ?? NO_REQUESTS;
  const votes = mine.data?.votes ?? NO_VOTES;
  // The requests this wallet has not attested on yet.
  const todo = useMemo(() => open.filter((r) => votes[r.requestId.toString()] === undefined), [open, votes]);
  const visible = filter === 'todo' ? todo : open;
  const next = todo.find((r) => r.notaId !== selection?.notaId);

  const show = useCallback((target: Selection, scroll = false) => {
    setSelection(target);
    // Keep the file in the address bar, so a review can be linked to.
    window.history.replaceState(window.history.state, '', `#${target.notaId}`);
    // On a narrow screen the panel sits under the list.
    if (scroll && window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, []);

  const openByQuery = useCallback(
    async (query: string, scroll = false) => {
      setFindError(null);
      setFinding(true);
      try {
        const found = await lookupNota(query, address);
        show({ notaId: found.record.notaId }, scroll);
      } catch (err) {
        setFindError(describeSdkError(err, 'The registry could not be read.'));
      } finally {
        setFinding(false);
      }
    },
    [address, show],
  );

  // A file in the URL fragment (`/verification/attest/#0x…`) opens straight in the panel.
  useEffect(() => {
    const fromFragment = () => {
      const fragment = window.location.hash.slice(1);
      if (isBytes32(fragment)) {
        const notaId = fragment.toLowerCase();
        setSelection((current) => (current?.notaId === notaId ? current : { notaId }));
      } else if (isAlias(fragment)) {
        void openByQuery(fragment);
      }
    };
    fromFragment();
    window.addEventListener('hashchange', fromFragment);
    return () => window.removeEventListener('hashchange', fromFragment);
  }, [openByQuery]);

  // Otherwise the page opens on the request that has waited longest for this
  // wallet. Not on a narrow screen, where the panel sits under the list and
  // would open out of sight.
  useEffect(() => {
    if (autoPicked.current || selection || !queue.data) return;
    if (address && mine.isLoading) return;
    autoPicked.current = true;
    const fragment = window.location.hash.slice(1);
    if (isBytes32(fragment) || isAlias(fragment)) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;
    const first = todo[0];
    if (first) setSelection({ notaId: first.notaId, requestId: first.requestId });
  }, [selection, queue.data, mine.isLoading, address, todo]);

  function refresh() {
    void queue.refetch();
    void mine.refetch();
    staking.refetch();
    // The request open in the review panel is read on its own.
    void queryClient.invalidateQueries({ queryKey: ['review-target'] });
  }

  return (
    <div>
      <PageHeader
        title="Attest"
        description="The open verification requests, each with the file it is about. Read the file, make the checks the protocol asks for, then approve or reject. A wrong approval can be disputed and slashed."
      />

      {deployed ? (
        <div className="space-y-6">
          {/* The connected wallet as a validator */}
          <div className="glass-panel px-5 py-4 flex flex-wrap items-center gap-x-8 gap-y-2">
            {staking.isLoading ? (
              <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Reading your stake…
              </span>
            ) : isValidator ? (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: '#059669' }} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Active validator
                  </span>
                  <TierBadge tier={position.tier} size="sm" />
                </div>
                <Fact label="Staked" value={formatTokenAmount(position.stakedAmount, { symbol: 'NOTA' })} />
                <Fact label="Left today" value={left === null ? 'Unlimited' : left.toLocaleString('en-US')} />
                <Fact label="Attested" value={position.verificationCount.toLocaleString('en-US')} />
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: 'var(--text-muted)' }} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Not a validator
                  </span>
                </div>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  You can read the queue. Attesting takes at least {formatTokenAmount(MIN_STAKE, { symbol: 'NOTA' })} staked.{' '}
                  <Link href="/staking" style={{ color: 'var(--brand)' }}>
                    Stake NOTA
                  </Link>
                </p>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] gap-6 items-start">
            {/* The queue */}
            <section className="glass-panel p-4 lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  Open requests
                </h2>
                <button
                  type="button"
                  className="text-xs underline"
                  style={{ color: 'var(--text-muted)' }}
                  disabled={queue.isFetching}
                  onClick={refresh}
                >
                  {queue.isFetching ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>

              <div className="segmented-nav mt-3" role="tablist" aria-label="Which requests to list">
                <button type="button" className="flex-1" role="tab" aria-selected={filter === 'todo'} data-active={filter === 'todo'} onClick={() => setFilter('todo')}>
                  To attest ({todo.length})
                </button>
                <button type="button" className="flex-1" role="tab" aria-selected={filter === 'all'} data-active={filter === 'all'} onClick={() => setFilter('all')}>
                  All open ({open.length})
                </button>
              </div>

              <div className="mt-3 p-1 -m-1 lg:max-h-[calc(100vh-24rem)] lg:overflow-y-auto">
                {queue.isLoading ? (
                  <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                    Reading the open requests…
                  </p>
                ) : queue.isError ? (
                  <Notice
                    message={{
                      kind: 'err',
                      text: `The requests could not be read. ${describeSdkError(queue.error, 'The network may be unreachable.')} A file can still be opened by its notaId below.`,
                    }}
                  />
                ) : open.length === 0 ? (
                  <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                    No request is open. Nothing is waiting for validators right now.
                  </p>
                ) : visible.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                      You have attested on every open request.
                    </p>
                    <button type="button" className="text-xs underline mt-2" style={{ color: 'var(--brand)' }} onClick={() => setFilter('all')}>
                      Show all open requests
                    </button>
                  </div>
                ) : (
                  <RequestQueue
                    requests={visible}
                    votes={votes}
                    selected={selection?.notaId ?? null}
                    now={queue.data?.now ?? 0}
                    onSelect={(request) => show({ notaId: request.notaId, requestId: request.requestId }, true)}
                  />
                )}
              </div>

              {(queue.data?.partial || mine.data?.partial) && (
                <p className="text-xs mt-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {queue.data?.partial &&
                    `Only the most recent ${QUEUE_WINDOW} requests are checked, so an older open request may be missing. Open it by its notaId. `}
                  {mine.data?.partial && 'Your older attestations could not be read from this RPC endpoint, so a request you already attested on may still be listed.'}
                </p>
              )}

              <form
                className="mt-4 pt-4"
                style={{ borderTop: '1px solid var(--border)' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (find.trim()) void openByQuery(find.trim(), true);
                }}
              >
                <label className="label-field" htmlFor="attest-find">
                  Open a file by notaId or alias
                </label>
                <div className="flex gap-2">
                  <input
                    id="attest-find"
                    className="input input-mono min-w-0"
                    placeholder="0x… or alice.nota"
                    value={find}
                    onChange={(e) => {
                      setFindError(null);
                      setFind(e.target.value);
                    }}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="submit"
                    className="btn-secondary text-sm flex-shrink-0"
                    disabled={finding || !find.trim()}
                    style={{ opacity: finding || !find.trim() ? 0.5 : 1 }}
                  >
                    {finding ? 'Opening…' : 'Open'}
                  </button>
                </div>
                {findError && (
                  <p className="text-xs mt-1.5" style={{ color: '#dc2626' }} role="alert">
                    {findError}
                  </p>
                )}
              </form>
            </section>

            {/* The review */}
            <div ref={panelRef} className="min-w-0 scroll-mt-20">
              {selection ? (
                <ReviewPanel
                  key={selection.notaId}
                  notaId={selection.notaId}
                  requestId={selection.requestId}
                  votes={votes}
                  isValidator={isValidator}
                  left={left}
                  onAttested={refresh}
                  onNext={next ? () => show({ notaId: next.notaId, requestId: next.requestId }, true) : undefined}
                />
              ) : (
                <div className="glass-panel p-8 sm:p-10 text-center">
                  <div className="font-semibold text-base mb-1.5" style={{ color: 'var(--text)' }}>
                    {queue.isLoading ? 'Reading the open requests…' : open.length === 0 ? 'Nothing to review' : 'Choose a request'}
                  </div>
                  <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {open.length === 0
                      ? 'When someone requests social verification of a file, the request appears here with the file to review.'
                      : 'Pick a request from the list to read its file and attest.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <NotDeployed what="Attestation" />
      )}
    </div>
  );
}

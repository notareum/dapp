'use client';

import { useState } from 'react';
import type { Exchange, Progress, Task } from '@/lib/airdrop/api';
import { formatCount, formatPoints } from '@/lib/airdrop/text';
import Chip, { type ChipTone } from './Chip';
import Meter from './Meter';
import TaskAction from './TaskAction';

const STATUS: Record<Exchange['status'], { label: string; tone: ChipTone }> = {
  targeted: { label: 'Asking', tone: 'brand' },
  in_talks: { label: 'In talks', tone: 'warn' },
  integrated: { label: 'Supports .nota', tone: 'ok' },
  declined: { label: 'Declined', tone: 'neutral' },
};

function StepState({ label, progress, points }: { label: string; progress: Progress | undefined; points: number }) {
  return (
    <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
      <span>{label}</span>
      {progress ? <Chip status={progress.status} /> : <span className="font-mono font-semibold" style={{ color: 'var(--brand)' }}>+{formatPoints(points)}</span>}
    </div>
  );
}

/**
 * One exchange on the campaign board: how many members have asked so far and,
 * opened, the tasks a member can do for it.
 */
export default function ExchangeRow({ exchange, tasks, defaultOpen = false }: { exchange: Exchange; tasks: Task[]; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const status = STATUS[exchange.status];
  const allDone = tasks.length > 0 && tasks.every((task) => task.me?.exchanges?.[exchange.slug]?.status === 'approved');

  return (
    <div className="glass-panel" style={{ borderColor: open ? 'color-mix(in srgb, var(--brand) 35%, var(--card-border))' : undefined }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_auto] gap-4 md:items-center p-4 sm:p-5 text-left"
        aria-expanded={open}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold"
            style={{
              background: allDone ? 'rgba(5, 150, 105, 0.14)' : 'color-mix(in srgb, var(--brand) 12%, transparent)',
              color: allDone ? '#059669' : 'var(--brand)',
            }}
          >
            {allDone ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              exchange.name.slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-base" style={{ color: 'var(--text)' }}>
                {exchange.name}
              </span>
              <Chip tone={status.tone}>{status.label}</Chip>
            </div>
            {exchange.x_handle && (
              <div className="text-xs font-mono mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                @{exchange.x_handle}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 mb-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>
              <span className="font-semibold font-mono text-sm" style={{ color: 'var(--text)' }}>
                {formatCount(exchange.requesters)}
              </span>{' '}
              of {formatCount(exchange.goal)} members asking
            </span>
            <span className="whitespace-nowrap">
              {formatCount(exchange.posts)} {exchange.posts === 1 ? 'post' : 'posts'} · {formatCount(exchange.tickets)}{' '}
              {exchange.tickets === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>
          <Meter value={exchange.progress} label={`${exchange.name}: progress toward ${exchange.goal} members asking`} />
        </div>

        <div className="flex md:flex-col md:items-end gap-x-4 gap-y-1.5 flex-wrap">
          {tasks.map((task) => (
            <StepState
              key={task.slug}
              label={task.type === 'support_ticket' ? 'Help desk' : 'Post'}
              progress={task.me?.exchanges?.[exchange.slug]}
              points={task.points}
            />
          ))}
        </div>
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5" style={{ borderTop: '1px solid var(--border)' }}>
          {!exchange.accepts_requests ? (
            <p className="text-sm pt-4" style={{ color: 'var(--text-muted)' }}>
              {exchange.status === 'integrated'
                ? `${exchange.name} supports .nota. No more requests are needed here.`
                : `${exchange.name} is not taking requests at the moment.`}
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-5">
              {tasks.map((task) => (
                <div key={task.slug} className="space-y-3 min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {task.type === 'support_ticket' ? 'Ask through the help desk' : 'Ask in public on X'}
                      </h3>
                      <span className="text-xs font-bold font-mono" style={{ color: 'var(--brand)' }}>
                        +{formatPoints(task.points)}
                      </span>
                    </div>
                    {task.instructions && (
                      <p className="text-xs sm:text-sm leading-relaxed mt-1.5" style={{ color: 'var(--text-muted)' }}>
                        {task.instructions}
                      </p>
                    )}
                  </div>
                  <TaskAction task={task} exchange={exchange} progress={task.me?.exchanges?.[exchange.slug]} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

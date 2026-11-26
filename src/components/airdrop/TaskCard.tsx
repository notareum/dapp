'use client';

import { useState } from 'react';
import type { Task } from '@/lib/airdrop/api';
import { formatPoints } from '@/lib/airdrop/text';
import Chip from './Chip';
import TaskAction from './TaskAction';

/**
 * One task that is done once (or once per period): its title and reward, and,
 * opened, its instructions and the form to complete it.
 */
export default function TaskCard({ task, defaultOpen = false }: { task: Task; defaultOpen?: boolean }) {
  const progress = task.me?.submission ?? null;
  const done = progress?.status === 'approved';
  const [open, setOpen] = useState(defaultOpen && !done);

  return (
    <div id={task.slug} className="glass-panel scroll-mt-24" style={{ borderColor: open ? 'color-mix(in srgb, var(--brand) 35%, var(--card-border))' : undefined }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center gap-4 p-4 sm:p-5 text-left"
        aria-expanded={open}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: done ? 'rgba(5, 150, 105, 0.14)' : 'color-mix(in srgb, var(--brand) 12%, transparent)',
            color: done ? '#059669' : 'var(--brand)',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {done ? <polyline points="20 6 9 17 4 12" /> : <polyline points="9 18 15 12 9 6" style={{ transformOrigin: 'center', transform: open ? 'rotate(90deg)' : 'none' }} />}
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm sm:text-base" style={{ color: 'var(--text)' }}>
            {task.title}
          </div>
          {task.summary && (
            <div className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {task.summary}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <span className="text-sm font-bold font-mono" style={{ color: done ? '#059669' : 'var(--brand)' }}>
            +{formatPoints(done ? progress.points_awarded : task.points)}
          </span>
          {progress && !done && <Chip status={progress.status} />}
          {!progress && task.repeat !== 'once' && <Chip>{task.repeat === 'daily' ? 'Daily' : 'Weekly'}</Chip>}
        </div>
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4" style={{ borderTop: '1px solid var(--border)' }}>
          {task.instructions && (
            <p className="text-sm leading-relaxed pt-4" style={{ color: 'var(--text-body)' }}>
              {task.instructions}
            </p>
          )}
          <div className={task.instructions ? '' : 'pt-4'}>
            <TaskAction task={task} progress={progress} />
          </div>
        </div>
      )}
    </div>
  );
}

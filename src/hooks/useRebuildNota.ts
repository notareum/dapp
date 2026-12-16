'use client';

import { useState } from 'react';
import type { NoticeMessage } from '@/components/Notice';
import { notareum } from './useNotareum';
import { saveNotaFile } from '@/lib/notaFile';
import { rebuildFile } from '@/lib/registryLogs';
import { describeSdkError } from '@/lib/sdkErrors';

/** Rebuilds a minted file from its NotaMinted event and offers it as a download. */
export function useRebuildNota() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeMessage | null>(null);

  async function rebuild(notaId: string) {
    setMessage(null);
    setBusy(true);
    try {
      const bytes = await rebuildFile(notaId);
      const file = notareum().nota.read(bytes);
      saveNotaFile(bytes, file.content.resource.alias || `${notaId.slice(0, 18)}.nota`);
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'The file could not be rebuilt from the registry.') });
    } finally {
      setBusy(false);
    }
  }

  return { rebuild, busy, message };
}

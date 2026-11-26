/**
 * Saving and handing over .nota files in the browser.
 */

import { NOTA_MIME_TYPE } from '@notareum/sdk';

/** Offers a minted .nota file as a download. The bytes are the container, written as they are. */
export function saveNotaFile(file: Uint8Array, fileName: string): void {
  const name = fileName.toLowerCase().endsWith('.nota') ? fileName : `${fileName}.nota`;
  // Copy into a fresh buffer: the bytes may be a view onto a larger one.
  const blob = new Blob([file.slice().buffer as ArrayBuffer], { type: NOTA_MIME_TYPE });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[^a-zA-Z0-9._-]/g, '-');
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DRAFT_KEY = 'notareum.draft';

/** What the mint form can be prefilled with. Every value is plain text the user can still edit. */
export interface DraftPrefill {
  type: string;
  chainName: string;
  chainId: number;
  network: string;
  identifier: string;
  name: string;
  alias: string;
  description: string;
  issuerName: string;
  issuerEntityType: string;
  /** Metadata as JSON text, or an empty string. */
  metadata: string;
  /** Where the values came from, shown above the form. */
  source: string;
}

/** Hands a draft to the mint form on another page. Kept for this tab only. */
export function stashDraft(draft: DraftPrefill): void {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* storage unavailable: the form simply starts empty */
  }
}

/** Takes the stashed draft, if there is one. It is removed so that a reload starts clean. */
export function takeDraft(): DraftPrefill | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(DRAFT_KEY);
    return JSON.parse(raw) as DraftPrefill;
  } catch {
    return null;
  }
}

/**
 * Readable messages for failures coming out of `@notareum/sdk`: content the
 * Conformance Gate would refuse, files the strict reader rejects, and failed
 * registry reads.
 */

import {
  ConformanceFailedError,
  ContractCallError,
  NotaConformanceError,
  NotaContainerError,
  NotaNotFoundError,
  NotaParseError,
  NotaSignatureError,
  UntrustedRegistryError,
} from '@notareum/sdk';
import { BaseError } from 'viem';
import { networkOfRegistry } from './contracts';
import { describeError, describeRevert } from './txErrors';

/** What each member of the content layer is called on screen. */
const FIELD_LABEL: Record<string, string> = {
  type: 'Type',
  'chain.name': 'Chain',
  'chain.chainId': 'Chain',
  'chain.network': 'Network',
  'resource.identifier': 'Identifier',
  'resource.name': 'Name',
  'resource.alias': 'Alias',
  'resource.description': 'Description',
  'issuer.account': 'Issuer account',
  'issuer.name': 'Issuer name',
  'issuer.entityType': 'Issuer type',
  metadata: 'Metadata',
  metadataHash: 'Metadata',
  supersedes: 'Supersedes',
  issuedAt: 'Issued at',
  expiresAt: 'Expiry',
};

const REJECTED = /ACTION_REJECTED|user rejected|rejected the request/i;

/** A conformance problem as one sentence: "Name must not contain '://' (rule G6)." */
export function describeConformanceIssue(issue: { rule: string; field: string; message: string }): string {
  const label = FIELD_LABEL[issue.field] ?? issue.field;
  // NotaConformanceError messages arrive as "[field] RULE: text"; issues arrive as bare text.
  const text = issue.message.replace(/^\[[^\]]*\]\s*/, '').replace(/^[A-Z]+\d*:\s*/, '');
  return `${label} ${text} (rule ${issue.rule}).`;
}

export function describeSdkError(err: unknown, fallback = 'Something went wrong.'): string {
  // Wallet and contract failures raised through wagmi are described by the transaction layer.
  if (err instanceof BaseError) return describeError(err);
  if (err instanceof NotaConformanceError) return describeConformanceIssue(err);
  if (err instanceof ConformanceFailedError) {
    return `The Conformance Gate refused this content (rule ${err.ruleId}): ${err.requirement}.`;
  }
  if (err instanceof UntrustedRegistryError) {
    const network = networkOfRegistry(err.registry.chainId, err.registry.address);
    if (network) return `This file was minted on ${network}. Switch the app to that network to check it.`;
    return `This file was minted on a registry this app does not trust (chain ${err.registry.chainId}, ${err.registry.address}). It cannot be confirmed here.`;
  }
  if (err instanceof NotaContainerError) {
    if (err.code === 'LEGACY_DOCUMENT') return 'This is a v1.0 JSON document, not a v1.1 .nota file.';
    if (err.code === 'BAD_MAGIC') return 'This is not a .nota file: it does not start with the .nota signature.';
    return `The file is not a valid .nota container (${err.code.toLowerCase().replace(/_/g, ' ')}).`;
  }
  if (err instanceof NotaSignatureError || err instanceof NotaParseError || err instanceof NotaNotFoundError) {
    return err.message;
  }
  if (err instanceof ContractCallError) {
    if (err.revertName) return describeRevert(err.revertName, err.revertArgs ?? []);
    const cause = err.cause instanceof Error ? err.cause.message : '';
    if (/ECONNREFUSED|failed to fetch|NETWORK_ERROR|could not detect network|fetch failed/i.test(cause + err.message)) {
      return 'The network could not be reached. Check the RPC endpoint and try again.';
    }
    if (/pruned|history unavailable|block range|range limit|limited to a/i.test(cause + err.message)) {
      return "This network's RPC endpoint does not have the event logs for that part of the chain, so this could not be read from it.";
    }
    if (/missing revert data|could not decode result data|BAD_DATA/i.test(err.message)) {
      return 'The contract on this network did not answer this call. It may not be a v1.1 deployment.';
    }
    return fallback;
  }
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (REJECTED.test(raw)) return 'The request was rejected in the wallet.';
  const summary = raw.split('\n')[0].trim();
  if (!summary) return fallback;
  return summary.length > 220 ? `${summary.slice(0, 220)}…` : summary;
}

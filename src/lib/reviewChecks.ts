/**
 * The checks a validator makes before approving a file (protocol v1.1,
 * 03-verification, "What Validators Check"): what this app can establish for
 * each one from the chain, and what is left to the validator's judgment.
 *
 * Nothing here decides for the validator. A check is only marked as done when
 * it is mechanical, such as a checksum or a recomputation.
 */

import type { NotaFile, NotaRecord, ResourceRecord } from '@notareum/sdk';
import { getAddress } from 'viem';
import { chainLabel, resourceExplorerUrl, resourceTypeLabel } from './resources';

export type CheckState =
  /** Established here, from the chain or by recomputation. */
  | 'checked'
  /** For the validator to decide. */
  | 'judgment'
  /** Something found here makes this check harder to pass. */
  | 'attention'
  /** Could not be evaluated here. */
  | 'unchecked';

export interface ReviewCheck {
  key: 'conformance' | 'identifier' | 'existence' | 'control' | 'identity' | 'safety';
  title: string;
  state: CheckState;
  /** What was established, or what the validator has to establish. */
  text: string;
  /** Findings that call for a closer look. */
  notes: string[];
  /** The resource's page on a block explorer, when the app can build one. */
  link?: string;
}

export interface ReviewFacts {
  record: NotaRecord;
  resource: ResourceRecord | null;
  /** The file rebuilt from its mint event, or `null` when it could not be rebuilt. */
  file: NotaFile | null;
  /** How many other issuers minted a file for the same resource, or `null` when that could not be read. */
  otherIssuers: number | null;
}

function isChecksummed(address: string): boolean {
  try {
    return /^0x[0-9a-fA-F]{40}$/.test(address) && getAddress(address) === address;
  } catch {
    return false;
  }
}

/** True, false, or `null` when the identifier's grammar cannot be decided here. */
function identifierIsWellFormed(type: string, chainId: number, identifier: string): boolean | null {
  if (chainId === 0) return null;
  if (type === 'address' || type === 'contract') return isChecksummed(identifier);
  if (type === 'transaction') return /^0x[0-9a-f]{64}$/.test(identifier);
  if (type === 'nft') {
    const slash = identifier.indexOf('/');
    return slash > 0 && isChecksummed(identifier.slice(0, slash)) && /^\d+$/.test(identifier.slice(slash + 1));
  }
  return null;
}

const EXISTENCE: Record<string, (chain: string) => string> = {
  contract: (chain) => `Check that a contract is deployed at this address on ${chain}.`,
  transaction: (chain) => `Check that this transaction is mined on ${chain}.`,
  nft: (chain) => `Check that this token is minted on ${chain}.`,
  ipfs: () => 'Check that the CID resolves.',
};

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function buildReviewChecks({ record, resource, file, otherIssuers }: ReviewFacts): ReviewCheck[] {
  const content = file?.content;
  const type = content?.type ?? resource?.typeName ?? '';
  const chainId = content ? content.chain.chainId : Number(resource?.chainId ?? 0);
  const identifier = content?.resource.identifier ?? resource?.identifier ?? '';
  const chain = content || resource ? chainLabel(chainId, content?.chain.name) : 'the named chain';
  const typeLabel = resourceTypeLabel(type).toLowerCase();

  // Conformance
  let conformance: ReviewCheck;
  if (!file || !content) {
    conformance = {
      key: 'conformance',
      title: 'Conformance',
      state: 'unchecked',
      text: 'The file could not be rebuilt from its mint event here, so its container was not read.',
      notes: [],
    };
  } else {
    const texts = [content.resource.name, content.resource.alias, content.resource.description, content.issuer.name];
    const notNfc = texts.some((text) => text !== text.normalize('NFC'));
    const signature = file.signatureVerified
      ? "the signature is the issuer account's"
      : "the signature is a contract account's, which the registry checked at mint";
    conformance = {
      key: 'conformance',
      title: 'Conformance',
      state: notNfc ? 'attention' : file.metadata ? 'judgment' : 'checked',
      text:
        `Rebuilt from its mint event and read strictly: the container parses, the notaId and resourceId recompute, and ${signature}.` +
        (file.metadata ? ` Its metadata is valid JSON. Whether it fits the schema for a ${typeLabel} file is yours to check.` : ''),
      notes: notNfc ? ['A text field is not in Unicode NFC, which the protocol requires.'] : [],
    };
  }

  // Identifier
  const wellFormed = identifier ? identifierIsWellFormed(type, chainId, identifier) : null;
  const identifierCheck: ReviewCheck = {
    key: 'identifier',
    title: 'Identifier',
    state: wellFormed === true ? 'checked' : wellFormed === false ? 'attention' : 'judgment',
    text:
      wellFormed === true
        ? type === 'transaction'
          ? 'A well-formed transaction hash.'
          : 'Well formed for an EVM chain, with a valid EIP-55 checksum.'
        : wellFormed === false
          ? `This is not the form a ${typeLabel} identifier takes on an EVM chain.`
          : `Check that this is a valid ${typeLabel} identifier for ${chain}, including the chain's own checksum or encoding. The Conformance Gate cannot evaluate those.`,
    notes: [],
  };

  // Existence
  const existence: ReviewCheck = {
    key: 'existence',
    title: 'Existence',
    state: 'judgment',
    text: (EXISTENCE[type] ?? ((c: string) => `Check that the resource exists on ${c}.`))(chain),
    notes: [],
    link: identifier ? resourceExplorerUrl(type, chainId, identifier) : undefined,
  };

  // Control
  const self = record.controlProof === 'self';
  const contested =
    otherIssuers !== null && otherIssuers > 0
      ? [`${otherIssuers} other ${otherIssuers === 1 ? 'issuer has' : 'issuers have'} minted a file for this resource too.`]
      : [];
  const control: ReviewCheck = {
    key: 'control',
    title: 'Control',
    state: self ? 'checked' : contested.length > 0 ? 'attention' : 'judgment',
    text: self
      ? 'The Conformance Gate established on-chain that the issuer controls this address.'
      : "The issuer only claims this resource. Approve only on evidence that ties the issuer to it: a native control proof in the metadata, an ERC-1271 check on the resource's own chain, the contract's deployer or owner, the transaction's sender, or the token's current owner.",
    notes: contested,
  };

  // Identity
  let identity: ReviewCheck;
  if (!content) {
    identity = {
      key: 'identity',
      title: 'Identity',
      state: 'unchecked',
      text: "The name and the issuer name are in the file's content, which could not be rebuilt here.",
      notes: [],
    };
  } else {
    const named: Array<[string, string]> = [
      ['name', content.resource.name],
      ['alias', content.resource.alias],
      ['issuer name', content.issuer.name],
    ];
    // Printable ASCII only. Anything else may be a letter chosen to look like another.
    const unusual = named.filter(([, value]) => /[^\x20-\x7e]/.test(value)).map(([label]) => label);
    identity = {
      key: 'identity',
      title: 'Identity',
      state: unusual.length > 0 ? 'attention' : 'judgment',
      text: 'The name, the alias and the issuer name must not impersonate another entity.',
      notes:
        unusual.length > 0
          ? [`The ${list(unusual)} ${unusual.length === 1 ? 'contains' : 'contain'} characters outside basic Latin. Look for letters that imitate others.`]
          : [],
    };
  }

  // Safety
  const safety: ReviewCheck = {
    key: 'safety',
    title: 'Safety',
    state: 'judgment',
    text: 'The resource must not be a known phishing address, a drainer contract or a counterfeit of another asset.',
    notes: [],
  };

  return [conformance, identifierCheck, existence, control, identity, safety];
}

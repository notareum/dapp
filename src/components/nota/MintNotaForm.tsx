'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  NotareumNotaRegistryABI,
  deriveControlProof,
  mintArguments,
  type MintFees,
  type MintResult,
  type NotaDraft,
  type PreflightResult,
} from '@notareum/sdk';
import { useConfig, useSignTypedData } from 'wagmi';
import Notice, { type NoticeMessage } from '@/components/Notice';
import TxNotice from '@/components/TxNotice';
import ControlProofBadge from '@/components/nota/ControlProofBadge';
import DetailRow from '@/components/nota/DetailRow';
import { notareum } from '@/hooks/useNotareum';
import { useNetworkLabel } from '@/hooks/useNetwork';
import { ensureAllowance, useNotaToken } from '@/hooks/useNotaToken';
import { useTx } from '@/hooks/useTx';
import { useWallet } from '@/hooks/useWallet';
import { CONTRACTS, MINT_CONFIRMATIONS } from '@/lib/contracts';
import { formatDate, formatTokenExact, truncateMiddle } from '@/lib/format';
import { saveNotaFile, takeDraft } from '@/lib/notaFile';
import { RESOURCE_CHAINS, RESOURCE_TYPES, ZERO_HASH, chainLabel, normalizeIdentifier, resourceTypeLabel } from '@/lib/resources';
import { describeSdkError } from '@/lib/sdkErrors';
import { ensureWalletNetwork } from '@/lib/walletNetwork';

interface Prepared {
  draft: NotaDraft;
  preflight: PreflightResult;
  fees: MintFees;
  /** What the gate will record about control of the resource, for an externally owned account. */
  control: 'self' | 'claimed';
}

/** A mint that confirmed but whose file has not been written yet. */
interface Unfinished {
  hash: string;
  notaId: string;
}

type Phase = 'edit' | 'checking' | 'review' | 'working' | 'done';

/**
 * Creates a .nota file by minting it: compose the content, run the Conformance
 * Gate's preflight, sign the content as EIP-712 typed data, send `mint`, wait
 * for it to confirm, and write the container from the `NotaMinted` event.
 *
 * Nothing is a .nota file until the mint has confirmed, so there is nothing to
 * download before then.
 */
export default function MintNotaForm({ heading = 'Mint a .nota file' }: { heading?: string }) {
  const { address } = useWallet();
  const token = useNotaToken(CONTRACTS.notaRegistry);
  const tx = useTx();
  const config = useConfig();
  const network = useNetworkLabel();
  const { signTypedDataAsync } = useSignTypedData();

  const [typeKey, setTypeKey] = useState<string>('address');
  const [chainIdx, setChainIdx] = useState(0);
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [description, setDescription] = useState('');
  const [issuerName, setIssuerName] = useState('');
  const [entityType, setEntityType] = useState<'' | 'individual' | 'organization'>('');
  const [expires, setExpires] = useState('');
  const [metadataText, setMetadataText] = useState('');

  const [phase, setPhase] = useState<Phase>('edit');
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [minted, setMinted] = useState<MintResult | null>(null);
  const [unfinished, setUnfinished] = useState<Unfinished | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [message, setMessage] = useState<NoticeMessage | null>(null);
  const [source, setSource] = useState<string | null>(null);

  // A draft handed over from the import page (a legacy v1.0 document).
  useEffect(() => {
    const draft = takeDraft();
    if (!draft) return;
    setTypeKey(RESOURCE_TYPES.some((t) => t.key === draft.type) ? draft.type : 'address');
    const index = RESOURCE_CHAINS.findIndex((c) => c.chainId === draft.chainId && (c.chainId !== 0 || c.chainName === draft.chainName));
    if (index !== -1) setChainIdx(index);
    setIdentifier(draft.identifier);
    setName(draft.name);
    setAlias(draft.alias);
    setDescription(draft.description);
    setIssuerName(draft.issuerName);
    setEntityType(draft.issuerEntityType === 'individual' || draft.issuerEntityType === 'organization' ? draft.issuerEntityType : '');
    setMetadataText(draft.metadata);
    setSource(draft.source);
  }, []);

  const type = RESOURCE_TYPES.find((t) => t.key === typeKey) ?? RESOURCE_TYPES[0];
  const chain = RESOURCE_CHAINS[chainIdx] ?? RESOURCE_CHAINS[0];
  const locked = phase !== 'edit';

  /** Any edit makes the checked draft stale. */
  function edited<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setMessage(null);
    };
  }

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    tx.reset();
    if (!address) {
      setMessage({ kind: 'err', text: 'Connect a wallet first. The connected account is the issuer.' });
      return;
    }
    if (!identifier.trim()) {
      setMessage({ kind: 'err', text: 'Identifier is required.' });
      return;
    }

    let metadata: Record<string, unknown> | null = null;
    if (metadataText.trim()) {
      try {
        const parsed: unknown = JSON.parse(metadataText);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('not an object');
        metadata = parsed as Record<string, unknown>;
      } catch {
        setMessage({ kind: 'err', text: 'Metadata must be a JSON object, for example {"tags":["treasury"]}.' });
        return;
      }
    }

    let expiresAt = 0;
    if (expires) {
      const [y, m, d] = expires.split('-').map(Number);
      expiresAt = Math.floor(Date.UTC(y, m - 1, d, 23, 59, 59) / 1000);
    }

    // v1.1 allows one spelling per value, so tidy what can be tidied without guessing.
    const cleanIdentifier = normalizeIdentifier(type.key, chain.chainId, identifier);
    let cleanAlias = alias.trim().toLowerCase();
    if (cleanAlias && !cleanAlias.endsWith('.nota')) cleanAlias = `${cleanAlias}.nota`;
    setIdentifier(cleanIdentifier);
    setAlias(cleanAlias);

    setPhase('checking');
    try {
      const ntm = notareum();
      const draft = await ntm.nota.compose({
        type: type.key,
        chainName: chain.chainName,
        chainId: chain.chainId,
        network: chain.network,
        identifier: cleanIdentifier,
        name: name.trim(),
        alias: cleanAlias,
        description: description.trim(),
        issuer: address,
        issuerName: issuerName.trim(),
        issuerEntityType: entityType,
        metadata,
        expiresAt,
      });
      const preflight = await ntm.registry.check(draft);
      if (!preflight.readyToSign) {
        setMessage({
          kind: 'err',
          text: `The Conformance Gate would refuse this content (rule ${preflight.ruleId}): ${preflight.message}.`,
        });
        setPhase('edit');
        return;
      }
      const [fees, registry] = await Promise.all([ntm.registry.quoteMintFees(draft), ntm.registry.deployment()]);
      setPrepared({
        draft,
        preflight,
        fees,
        control: deriveControlProof(draft.content, 'eip712-secp256k1', registry),
      });
      setPhase('review');
    } catch (err) {
      setMessage({ kind: 'err', text: describeSdkError(err, 'The content could not be checked.') });
      setPhase('edit');
    }
  }

  async function finish(hash: string, notaId: string) {
    setStep(
      MINT_CONFIRMATIONS > 1 ? `Waiting for ${MINT_CONFIRMATIONS} confirmations before writing the file…` : 'Writing the .nota file…',
    );
    try {
      const result = await notareum().nota.fromTransaction(hash, { notaId });
      setMinted(result);
      setUnfinished(null);
      setPhase('done');
    } catch (err) {
      // The mint itself is final. Only the local step of writing the file failed.
      setUnfinished({ hash, notaId });
      setMessage({
        kind: 'err',
        text: `The mint confirmed, but the file could not be written: ${describeSdkError(err)} Nothing needs to be minted again.`,
      });
      setPhase('review');
    } finally {
      setStep(null);
      token.refetch();
    }
  }

  async function handleMint() {
    if (!prepared || !address) return;
    const { draft, fees, preflight } = prepared;
    setMessage(null);
    tx.reset();
    setPhase('working');
    try {
      const ntm = notareum();

      // The registry pulls its fees from the account that submits the mint.
      if (fees.total > 0n) {
        if (token.balance !== undefined && token.balance < fees.total) {
          setMessage({
            kind: 'err',
            text: `This mint costs ${formatTokenExact(fees.total, 'NOTA')} and the wallet holds ${formatTokenExact(token.balance, 'NOTA')}.`,
          });
          setPhase('review');
          return;
        }
        const approved = await ensureAllowance(tx, CONTRACTS.notaRegistry, fees.total, token.allowance);
        if (!approved) {
          setPhase('review');
          return;
        }
      }

      setStep(`Switch your wallet to ${network} if it asks.`);
      await ensureWalletNetwork(config);
      setStep('Sign the content in your wallet. Your wallet shows each field you are signing.');
      const typed = await ntm.nota.typedData(draft);
      const raw = await signTypedDataAsync({
        domain: typed.domain,
        types: typed.types,
        primaryType: typed.primaryType,
        message: typed.message,
      } as never);
      const signature = await ntm.nota.signatureFromWallet(raw, draft);
      setStep(null);

      const receipt = await tx.send('Mint .nota', {
        address: CONTRACTS.notaRegistry,
        abi: NotareumNotaRegistryABI,
        functionName: 'mint',
        args: mintArguments(draft, signature),
      });
      if (!receipt) {
        setPhase('review');
        return;
      }
      await finish(receipt.transactionHash, preflight.notaId);
    } catch (err) {
      setStep(null);
      setMessage({ kind: 'err', text: describeSdkError(err, 'The mint could not be completed.') });
      setPhase('review');
    }
  }

  function backToEdit() {
    setPrepared(null);
    setUnfinished(null);
    setMessage(null);
    tx.reset();
    setPhase('edit');
  }

  function startOver() {
    setIdentifier('');
    setName('');
    setAlias('');
    setDescription('');
    setExpires('');
    setMetadataText('');
    setMinted(null);
    setSource(null);
    backToEdit();
  }

  // ----- Done: the file exists -----
  if (phase === 'done' && minted) {
    const content = minted.nota.content;
    return (
      <div className="glass-panel p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Minted
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            The file is on the registry. It is <span className="font-semibold">registered</span>, which means it passed
            the Conformance Gate. It is not socially verified.
          </p>
        </div>

        <div>
          <DetailRow label="File">{minted.fileName}</DetailRow>
          <DetailRow label="Resource">
            {resourceTypeLabel(content.type)} on {chainLabel(content.chain.chainId, content.chain.name)}: {content.resource.identifier}
          </DetailRow>
          <DetailRow label="notaId">{minted.notaId}</DetailRow>
          <DetailRow label="Transaction">{minted.transactionHash}</DetailRow>
          <DetailRow label="Block">{minted.blockNumber}</DetailRow>
          <DetailRow label="Control">
            <ControlProofBadge value={minted.nota.receipt.controlProof} />
          </DetailRow>
          <DetailRow label="Size">{minted.file.length.toLocaleString('en-US')} bytes</DetailRow>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary text-sm" onClick={() => saveNotaFile(minted.file, minted.fileName)}>
            Download .nota
          </button>
          <Link href={`/verification/#${minted.notaId}`} className="btn-secondary text-sm">
            Request verification
          </Link>
          <button type="button" className="btn-secondary text-sm" onClick={startOver}>
            Mint another
          </button>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          If the file is ever lost it can be rebuilt from the registry, byte for byte, from its notaId.
        </p>
      </div>
    );
  }

  // ----- Review: checked, waiting for the issuer to sign -----
  if ((phase === 'review' || phase === 'working') && prepared) {
    const { draft, fees, preflight, control } = prepared;
    const content = draft.content;
    const working = phase === 'working' || tx.busy;
    const needsApproval = fees.total > 0n && (token.allowance === undefined || token.allowance < fees.total);
    return (
      <div className="glass-panel p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Ready to sign
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            The content passed every Conformance Gate rule that can be checked before it is signed. Review it: once
            minted it cannot be changed, only replaced by a newer file.
          </p>
        </div>

        <div>
          <DetailRow label="Type">{resourceTypeLabel(content.type)}</DetailRow>
          <DetailRow label="Chain">
            {chainLabel(content.chain.chainId, content.chain.name)} ({content.chain.name}, {content.chain.network}
            {content.chain.chainId ? `, ${content.chain.chainId}` : ''})
          </DetailRow>
          <DetailRow label="Identifier">{content.resource.identifier}</DetailRow>
          {content.resource.name && <DetailRow label="Name">{content.resource.name}</DetailRow>}
          {content.resource.alias && <DetailRow label="Alias">{content.resource.alias}</DetailRow>}
          {content.resource.description && <DetailRow label="Description">{content.resource.description}</DetailRow>}
          <DetailRow label="Issuer">
            {content.issuer.account}
            {content.issuer.name ? ` (${content.issuer.name})` : ''}
          </DetailRow>
          {content.expiresAt !== 0 && <DetailRow label="Expires">{formatDate(content.expiresAt)}</DetailRow>}
          {draft.metadata && <DetailRow label="Metadata">{draft.metadata.length.toLocaleString('en-US')} bytes</DetailRow>}
          <DetailRow label="notaId">{preflight.notaId}</DetailRow>
          <DetailRow label="Control">
            <ControlProofBadge value={control} />
          </DetailRow>
          <DetailRow label="Fee">
            {fees.total === 0n
              ? 'None'
              : `${formatTokenExact(fees.total, 'NOTA')}${fees.aliasFee > 0n ? ' (alias registration)' : ''}`}
          </DetailRow>
        </div>

        {content.supersedes !== ZERO_HASH && (
          <Notice
            message={{
              kind: 'info',
              text: `You already have a file for this resource (${truncateMiddle(content.supersedes, 10, 8)}). This mint replaces it: the earlier file becomes superseded, or stays verified until the new one is verified.`,
            }}
          />
        )}
        {control === 'claimed' && (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            The registry cannot check that this account controls the resource, so the file will be recorded as a claim.
            Validators establish control during social verification.
          </p>
        )}
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Minting publishes everything above, and any metadata, on-chain permanently. A file can be revoked later, but
          a revoked record is not erased.
        </p>

        <TxNotice tx={tx} />
        <Notice message={step ? { kind: 'info', text: step } : message} />

        <div className="flex flex-wrap gap-2">
          {unfinished ? (
            <button
              type="button"
              className="btn-primary text-sm"
              disabled={working}
              onClick={() => {
                setMessage(null);
                setPhase('working');
                void finish(unfinished.hash, unfinished.notaId);
              }}
            >
              Write the file again
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary text-sm"
              disabled={working}
              style={{ opacity: working ? 0.5 : 1, cursor: working ? 'not-allowed' : 'pointer' }}
              onClick={() => void handleMint()}
            >
              {working ? 'Working…' : needsApproval ? 'Approve NOTA, sign and mint' : 'Sign and mint'}
            </button>
          )}
          <button type="button" className="btn-secondary text-sm" disabled={working} onClick={backToEdit}>
            {unfinished ? 'Start over' : 'Edit'}
          </button>
        </div>
      </div>
    );
  }

  // ----- Edit: the form -----
  const checking = phase === 'checking';
  const disabled = checking || !address;
  return (
    <form onSubmit={handleCheck} className="glass-panel p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          {heading}
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Describe the resource. The content is checked against the registry&apos;s rules before you sign anything, and
          the file exists once the mint confirms on {network}.
        </p>
      </div>

      {source && <Notice message={{ kind: 'info', text: `${source} Review every field before minting.` }} />}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="mint-type">
            Type
          </label>
          <select id="mint-type" className="input" value={typeKey} disabled={locked} onChange={(e) => edited(setTypeKey)(e.target.value)}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-field" htmlFor="mint-chain">
            Chain
          </label>
          <select id="mint-chain" className="input" value={chainIdx} disabled={locked} onChange={(e) => edited(setChainIdx)(Number(e.target.value))}>
            {RESOURCE_CHAINS.map((c, i) => (
              <option key={`${c.chainName}-${c.chainId}`} value={i}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label className="label-field" htmlFor="mint-identifier">
            Identifier
          </label>
          {type.key === 'address' && chain.chainId !== 0 && address && (
            <button
              type="button"
              className="text-xs mb-2"
              style={{ color: 'var(--brand)' }}
              onClick={() => edited(setIdentifier)(address)}
            >
              Use my address
            </button>
          )}
        </div>
        <input
          id="mint-identifier"
          className="input input-mono"
          placeholder={type.placeholder}
          value={identifier}
          disabled={locked}
          onChange={(e) => edited(setIdentifier)(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
          {chain.chainId === 0 ? `The resource's native identifier on ${chain.label}, without spaces.` : type.hint}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="mint-name">
            Name (optional)
          </label>
          <input id="mint-name" className="input" maxLength={64} value={name} disabled={locked} onChange={(e) => edited(setName)(e.target.value)} />
        </div>
        <div>
          <label className="label-field" htmlFor="mint-alias">
            Alias (optional)
          </label>
          <input
            id="mint-alias"
            className="input"
            placeholder="alice.nota"
            value={alias}
            disabled={locked}
            onChange={(e) => edited(setAlias)(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      <div>
        <label className="label-field" htmlFor="mint-description">
          Description (optional)
        </label>
        <textarea
          id="mint-description"
          className="input"
          rows={2}
          maxLength={512}
          value={description}
          disabled={locked}
          onChange={(e) => edited(setDescription)(e.target.value)}
        />
        <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
          Names and descriptions cannot contain links or addresses. Put links in metadata.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label-field" htmlFor="mint-issuer-name">
            Issuer name (optional)
          </label>
          <input
            id="mint-issuer-name"
            className="input"
            maxLength={64}
            value={issuerName}
            disabled={locked}
            onChange={(e) => edited(setIssuerName)(e.target.value)}
          />
        </div>
        <div>
          <label className="label-field" htmlFor="mint-entity">
            Issuer type
          </label>
          <select
            id="mint-entity"
            className="input"
            value={entityType}
            disabled={locked}
            onChange={(e) => edited(setEntityType)(e.target.value as '' | 'individual' | 'organization')}
          >
            <option value="">Not stated</option>
            <option value="individual">Individual</option>
            <option value="organization">Organization</option>
          </select>
        </div>
      </div>

      <details>
        <summary className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--text-muted)' }}>
          Expiry and metadata
        </summary>
        <div className="space-y-4 mt-4">
          <div>
            <label className="label-field" htmlFor="mint-expires">
              Expires (optional)
            </label>
            <input
              id="mint-expires"
              type="date"
              className="input"
              value={expires}
              disabled={locked}
              onChange={(e) => edited(setExpires)(e.target.value)}
            />
            <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
              After the end of this day (UTC) readers warn that the file is no longer valid.
            </p>
          </div>
          <div>
            <label className="label-field" htmlFor="mint-metadata">
              Metadata (optional JSON object)
            </label>
            <textarea
              id="mint-metadata"
              className="input input-mono"
              rows={4}
              placeholder='{"tags":["treasury"],"website":"https://example.com"}'
              value={metadataText}
              disabled={locked}
              onChange={(e) => edited(setMetadataText)(e.target.value)}
              spellCheck={false}
            />
            <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
              Published on-chain with the file, permanently. Do not include personal data or secrets.
            </p>
          </div>
        </div>
      </details>

      <Notice message={message} />

      <button
        type="submit"
        disabled={disabled}
        className="btn-primary text-sm"
        style={{ opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
      >
        {checking ? 'Checking…' : address ? 'Check content' : 'Connect wallet'}
      </button>
    </form>
  );
}

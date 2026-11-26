'use client';

import { useConnect } from 'wagmi';
import { useWallet } from '@/hooks/useWallet';

/**
 * Connects the development wallet (a public Hardhat test account).
 *
 * The connector is only registered in development builds that set
 * `NEXT_PUBLIC_DEV_WALLET`, so this renders nothing anywhere else.
 */
export default function DevWalletButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const { connect, connectors, isPending, error } = useConnect();
  const { isConnected } = useWallet();

  const connector = connectors.find((c) => c.id === 'devWallet');
  if (!connector || isConnected) return null;

  return (
    <div className={fullWidth ? 'w-full' : ''}>
      <button
        type="button"
        onClick={() => connect({ connector })}
        disabled={isPending}
        className={`text-xs font-mono px-3 py-2 rounded-full transition-colors ${fullWidth ? 'w-full' : ''}`}
        style={{
          color: 'var(--text-muted)',
          border: '1px dashed var(--border)',
          background: 'transparent',
          cursor: isPending ? 'wait' : 'pointer',
        }}
        title="Development only. Signs with a public Hardhat test account."
      >
        {isPending ? 'Connecting…' : `Use ${connector.name}`}
      </button>
      {error && (
        <p className="text-xs mt-2" style={{ color: '#dc2626' }}>
          {error.message}
        </p>
      )}
    </div>
  );
}

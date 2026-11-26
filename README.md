<div align="center">

# Notareum dApp

**The Trust Layer for Web3**

Register resources, create .nota files, stake NOTA, and participate in the verification network.

[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![wagmi](https://img.shields.io/badge/wagmi-Web3-black)](https://wagmi.sh/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[Live App](https://app.notareum.com) · [Website](https://notareum.com) · [Protocol Spec](https://github.com/notareum/protocol)

</div>

## Overview

The Notareum dApp is the primary interface for interacting with the Notareum Protocol. It connects to the on-chain smart contracts via the [`@notareum/sdk`](https://github.com/notareum/notareum-ts-sdk) and provides a complete workflow for resource registration, verification, staking, and governance.

## Pages

| Route | Description |
|-------|-------------|
| `/` | Entry page: wallet connection, and where invitation links (`/?ref=CODE`) land |
| `/dashboard` | Wallet, staking position, voting power, quick actions |
| `/airdrop` | Airdrop overview: points, rank, daily check-in, setup tasks |
| `/airdrop/campaign` | The exchanges being asked to support .nota, with progress and the request forms |
| `/airdrop/leaderboard` | Top members by points |
| `/airdrop/referrals` | Invitation link, rules and the people invited |
| `/airdrop/activity` | The member's submissions and points ledger |
| `/airdrop/review` | Review queue for program administrators |
| `/registry`, `/registry/search`, `/registry/my-resources` | Register and resolve resources |
| `/nota`, `/nota/import` | Create and sign .nota files; import and inspect them |
| `/verification`, `/verification/attest`, `/verification/disputes` | Request verification, attest as a validator, file disputes |
| `/staking`, `/staking/position` | Stake and unstake NOTA, unbonding, rewards |
| `/governance`, `/governance/locks` | Lock NOTA for veNOTA and manage locks |
| `/explorer` | Search resources, recent protocol activity |

The registry, .nota and verification pages still use the v1.0 SDK. The v1.1 mint flow needs a published v1.1 SDK and is not in this build.

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 14** | React framework (App Router) |
| **TypeScript 5** | Type safety |
| **Tailwind CSS 3** | Styling |
| **wagmi + viem** | Wallet connection and chain interaction |
| **ConnectKit** | Wallet modal UI |
| **@notareum/sdk** | Protocol SDK (contract clients + core) |
| **ethers v6** | Signer bridge for SDK |
| **next-themes** | Dark/light mode |

## Project Structure

```
src/
├── app/
│   ├── (entry)/page.tsx        # Landing/connect page
│   ├── (app)/layout.tsx        # Sidebar layout wrapper
│   ├── (app)/dashboard/        # Dashboard
│   ├── (app)/airdrop/          # Airdrop program (overview, campaign, leaderboard, ...)
│   ├── (app)/registry/         # Resource registry
│   ├── (app)/nota/             # .nota file operations
│   ├── (app)/verification/     # Verification requests
│   ├── (app)/staking/          # Validator staking
│   ├── (app)/governance/       # veNOTA governance
│   ├── (app)/explorer/         # Protocol explorer
│   ├── layout.tsx              # Root layout (providers)
│   └── globals.css             # Design system (CSS vars)
├── components/
│   ├── Sidebar.tsx             # Collapsible sidebar nav
│   ├── Web3Provider.tsx        # wagmi + ConnectKit provider
│   ├── ConnectButton.tsx       # Wallet connect button
│   ├── StatusBadge.tsx         # Verification status badge
│   ├── TierBadge.tsx           # Validator tier badge
│   ├── ResourceCard.tsx        # Resource display card
│   └── PageHeader.tsx          # Page title component
├── hooks/                      # Contract reads, transactions, airdrop data
├── lib/
│   ├── contracts.ts            # Network and contract addresses, from the environment
│   ├── airdrop/                # Airdrop API client and browser session
│   └── format.ts               # Token amount formatting
└── public/                     # Logos, favicons, assets
```

## Getting Started

### Prerequisites

- Node.js >= 18
- npm >= 9

### Installation

```bash
git clone https://github.com/notareum/dapp.git
cd dapp
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Connect a wallet on Sepolia testnet.

### Environment Variables

Copy `.env.example` to `.env.local`. Every value is a `NEXT_PUBLIC_*` build-time setting, documented in that file:

- `NEXT_PUBLIC_WC_PROJECT_ID`: WalletConnect project ID from [WalletConnect Cloud](https://cloud.walletconnect.com/).
- `NEXT_PUBLIC_CHAIN`, `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_ADDR_*`: the network and deployed contract addresses. A page whose contract is not set says so instead of calling it.
- `NEXT_PUBLIC_AIRDROP_API_URL`: the airdrop API, including `/api/v1`. Development builds default to `http://localhost:8000/api/v1`; a production build without it shows the airdrop as not open.
- `NEXT_PUBLIC_DEV_WALLET`: development only. Connects one of Hardhat's public test accounts so flows can be driven without a wallet extension. Never part of a production build.

The production deploy reads the same names from the repository's Actions variables.

### Airdrop program

The airdrop pages talk to the Laravel API in `../backend`. Members sign in with a wallet signature (EIP-4361), so there are no passwords. To run both locally:

```bash
cd ../backend && php artisan migrate --seed && php artisan serve
```

```bash
npm run dev
```

Set `AIRDROP_SIWE_DOMAIN`, `AIRDROP_SIWE_URI` and `CORS_ALLOWED_ORIGINS` in `backend/.env` to the address the dApp is served from.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |

## Network

Targets **Ethereum Sepolia** by default, or a local Hardhat node with `NEXT_PUBLIC_CHAIN=localhost`. Contract addresses come from the environment (see `.env.example`); none are deployed on a public network yet.

## Contributing

1. Branch from `main`
2. Follow [Conventional Commits](https://www.conventionalcommits.org/)
3. One logical change per commit
4. Run `npm run lint` before opening a PR

## License

[MIT](LICENSE)

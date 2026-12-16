<p align="center">
  <a href="https://notareum.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_dark.png" />
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_light.png" />
      <img src="https://raw.githubusercontent.com/notareum/.github/main/assets/lockup_horizontal_light.png" alt="Notareum" width="320" />
    </picture>
  </a>
</p>

<h1 align="center">Notareum dApp</h1>

<p align="center">
  The reference application for the Notareum Protocol.<br />
  Mint and check <code>.nota</code> files, request verification, stake NOTA, and take part in governance.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js" alt="Next.js 14" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
  <img src="https://img.shields.io/badge/wagmi-viem-black" alt="wagmi and viem" />
  <a href="https://github.com/notareum/protocol/tree/main/v1.1"><img src="https://img.shields.io/badge/protocol-v1.1%20draft-blue" alt="Protocol v1.1 (draft)" /></a>
</p>

<p align="center">
  <a href="https://app.notareum.com">Live app</a> ·
  <a href="https://notareum.com">Website</a> ·
  <a href="https://docs.notareum.com">Docs</a> ·
  <a href="https://github.com/notareum/protocol">Protocol spec</a> ·
  <a href="https://github.com/notareum/notareum-ts-sdk">TypeScript SDK</a>
</p>

---

## Overview

The Notareum dApp is the primary interface for interacting with the Notareum Protocol (v1.1). It connects to the on-chain smart contracts via the [`@notareum/sdk`](https://github.com/notareum/notareum-ts-sdk) and provides a complete workflow for minting .nota files, checking them, social verification, staking, and governance.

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
| `/registry` | Mint a .nota file: form, Conformance Gate preflight, EIP-712 signature, mint, download |
| `/registry/search` | Look a minted file up by notaId, alias or resource ID; rebuild its .nota file from the chain |
| `/registry/my-resources` | The files the connected wallet has minted, with their current status |
| `/nota` | Create a .nota file (the same mint flow), including from an imported v1.0 draft |
| `/nota/import` | Open a .nota file and show what the registry says about it; import a v1.0 JSON document as a draft |
| `/verification` | Request social verification of a file by notaId |
| `/verification/attest` | The validator queue: every open request with its file, the protocol's six checks, and approve or reject |
| `/verification/disputes` | File a dispute against a validator |
| `/staking`, `/staking/position` | Stake and unstake NOTA, unbonding, rewards |
| `/governance`, `/governance/locks` | Lock NOTA for veNOTA and manage locks |
| `/explorer` | Search resources, recent protocol activity |

### Protocol v1.1 in the dApp

In v1.1 a `.nota` file is a binary container that exists only once its content has been minted through the registry, so "register a resource" and "create a .nota file" are one action. What the screens are careful about:

- **Nothing is a .nota file before the mint confirms.** The download appears only after the transaction has `NEXT_PUBLIC_MINT_CONFIRMATIONS` confirmations, and the file is written from the registry's `NotaMinted` event.
- **Registered is not verified.** A minted file has passed the Conformance Gate. Only a file that validators attested to is shown as socially verified.
- **An imported file is never taken at its word.** `/nota/import` reads the container strictly, recomputes its identifiers, checks the signature, refuses a file minted on any registry but the configured one, and then asks the registry for the record. It shows one of: invalid, not confirmed, registered, socially verified, or a warning (disputed, revoked, superseded, expired).
- **A v1.0 JSON document is a draft.** Whatever it says about being verified is dropped. It can be loaded into the mint form and minted by the connected wallet.
- **A validator attests to a file they have read.** `/verification/attest` lists the open requests from the engine's own state (requests have sequential IDs, so no event logs or indexer are needed), rebuilds each file from its `NotaMinted` event, and lays out the six checks of the verification spec. The mechanical ones (strict parse, recomputed IDs, signature, EIP-55 checksum, on-chain control proof) are marked as done; existence, identity and safety stay the validator's call. `/verification/attest/#<notaId>` opens one file directly.

The dispute page still files disputes by resource ID, which is what the deployed `NotareumSlashingManager` takes.

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 14** | React framework (App Router) |
| **TypeScript 5** | Type safety |
| **Tailwind CSS 3** | Styling |
| **wagmi + viem** | Wallet connection and chain interaction |
| **ConnectKit** | Wallet modal UI |
| **@notareum/sdk** | Protocol SDK: the .nota format, the mint flow, registry reads, contract ABIs |
| **ethers v6** | Read-only provider for the SDK |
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
│   ├── StatusBadge.tsx         # Registry status of a file (Registered ... Superseded)
│   ├── TierBadge.tsx           # Validator tier badge
│   ├── ResourceCard.tsx        # A minted file's registry record
│   ├── nota/                   # Mint form, file reader, legacy draft view
│   ├── registry/               # Registry search
│   ├── verification/           # Request form, validator queue and review panel
│   └── PageHeader.tsx          # Page title component
├── hooks/                      # Contract reads, transactions, registry lookups, airdrop data
├── lib/
│   ├── contracts.ts            # Selected network, its contracts and RPC endpoint
│   ├── deployments.ts          # Contract addresses on the public testnets
│   ├── logs.ts                 # Event log reads within public RPC limits
│   ├── resources.ts            # Resource types, chains, status labels
│   ├── txErrors.ts             # Contract reverts as sentences
│   ├── sdkErrors.ts            # SDK and .nota reader errors as sentences
│   ├── airdrop/                # Airdrop API client and browser session
│   └── format.ts               # Token amount formatting
scripts/
└── local-chain-setup.mjs       # Grants the engine its role on a local Hardhat node
public/                         # Logos, favicons, assets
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

Open [http://localhost:3000](http://localhost:3000) and connect a wallet. The app starts on Ethereum Sepolia and can be switched to the other testnets.

### Environment Variables

Copy `.env.example` to `.env.local`. Every value is a `NEXT_PUBLIC_*` build-time setting, documented in that file:

- `NEXT_PUBLIC_WC_PROJECT_ID`: WalletConnect project ID from [WalletConnect Cloud](https://cloud.walletconnect.com/).
- `NEXT_PUBLIC_CHAIN`: the network the app opens on. Default `sepolia`.
- `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_RPC_URL_<NETWORK>`: RPC endpoints. Public ones are used when these are empty.
- `NEXT_PUBLIC_ADDR_*`: contract addresses. The testnets need none; a local chain needs them all. Setting any of them replaces the whole built-in set for the network in `NEXT_PUBLIC_CHAIN`, and a page whose contract is then not set says so instead of calling it.
- `NEXT_PUBLIC_ADDR_CONFORMANCE_GATE`: optional. When unset the dApp asks the registry for its current gate.
- `NEXT_PUBLIC_MINT_CONFIRMATIONS`: confirmations to wait for before a minted file is offered for download. Default 2 on a testnet, 1 on a local chain.
- `NEXT_PUBLIC_AIRDROP_API_URL`: the airdrop API, including `/api/v1`. Development builds default to `http://localhost:8000/api/v1`; a production build without it shows the airdrop as not open.
- `NEXT_PUBLIC_DEV_WALLET`: development only. Connects one of Hardhat's public test accounts so flows can be driven without a wallet extension. Never part of a production build.

The production deploy reads the same names from the repository's Actions variables.

### The SDK dependency

The registry, .nota and verification pages use `@notareum/sdk` 2.x, the SDK for protocol v1.1. The 1.x line is the v1.0 protocol and is not compatible.

To try an SDK build that is not released yet, pack it in the SDK checkout and install the tarball here:

```bash
# in ../notareum-ts-sdk
npm run build && npm pack
# in this repository
npm install ../notareum-ts-sdk/notareum-sdk-<version>.tgz
```

Do not commit that dependency: `npm ci` in CI cannot resolve a local path, so the branch would not deploy.

### Local chain

To run the registry, .nota and verification pages against a local Hardhat node:

```bash
# in ../contracts
npx hardhat node
npx hardhat run scripts/deploy-all.ts --network localhost
```

Put the printed addresses in `.env.local` with `NEXT_PUBLIC_CHAIN=localhost` and `NEXT_PUBLIC_DEV_WALLET=0`, then:

```bash
node scripts/local-chain-setup.mjs --validators
npm run dev -- --port 3110
```

`deploy-all.ts` grants no roles, and without `ROLE_OPERATOR` the VerificationEngine cannot change a file's status, so requesting verification reverts. `local-chain-setup.mjs` grants that role and, with `--validators`, stakes Hardhat accounts #1 to #3 so that a Basic request can reach its quorum of three. It refuses to run on any chain but 31337.

The Hardhat node's clock starts at the date pinned in `contracts/hardhat.config.ts`, not at the current time. The mint flow takes `issuedAt` from the chain's clock, so this needs no adjustment.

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

## Deployment

The app is a static export (`output: 'export'` in `next.config.js`): `npm run build` writes a self-contained site to `out/` that any static host can serve.

A push to the `prod/deploy` branch runs [`.github/workflows/deploy-prod.yml`](.github/workflows/deploy-prod.yml), which builds the site with the `NEXT_PUBLIC_*` values from the repository's Actions variables and uploads `out/` over FTP. The workflow needs the `FTP_SERVER`, `FTP_USERNAME`, and `FTP_PASSWORD` secrets and the `FTP_SERVER_DIR` variable.

## Network

The app runs on four public testnets, and visitors pick one in the app:

| Network | Chain ID | `NEXT_PUBLIC_CHAIN` |
| --- | --- | --- |
| Ethereum Sepolia | 11155111 | `sepolia` (default) |
| Polygon Amoy | 80002 | `polygonAmoy` |
| BNB Smart Chain Testnet | 97 | `bscTestnet` |
| Base Sepolia | 84532 | `baseSepolia` |

The choice is kept in the browser and applied by reloading, so one page never mixes two networks. Before a signature or a transaction, the app asks the wallet to move to the selected network.

The addresses are in [`src/lib/deployments.ts`](src/lib/deployments.ts), copied from [`deployments/`](https://github.com/notareum/contracts/tree/main/deployments) in the contracts repository. `NEXT_PUBLIC_CHAIN=localhost` targets a local Hardhat node instead and turns the network picker off.

There is no indexer. Lists such as "My files" are read from event logs through the RPC endpoint, and they say so when the endpoint does not serve the whole history. The default endpoint for BNB testnet is missing logs for parts of the chain; set `NEXT_PUBLIC_RPC_URL_BSC_TESTNET` to a provider that keeps them all.

## Contributing

Issues and pull requests are welcome.

1. Branch from `main`.
2. Follow [Conventional Commits](https://www.conventionalcommits.org/), one logical change per commit.
3. Run `npm run lint` before opening a pull request.

A change to how the protocol behaves belongs in the [protocol](https://github.com/notareum/protocol), [contracts](https://github.com/notareum/contracts), or [SDK](https://github.com/notareum/notareum-ts-sdk) repository first. To report a vulnerability, email **security@notareum.com** instead of opening an issue.

## License

[MIT](./LICENSE) © Notareum Labs

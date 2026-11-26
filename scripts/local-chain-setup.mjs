#!/usr/bin/env node
/**
 * Prepares a local Hardhat node for the verification pages. Development only.
 *
 * contracts/scripts/deploy-all.ts deploys the protocol but grants no roles, so
 * on a fresh node the VerificationEngine cannot move a file to PENDING and
 * `requestVerification` reverts with AccessManagedUnauthorized. This script
 * does what a real deployment does separately:
 *
 *   1. grants ROLE_OPERATOR to the VerificationEngine (as Hardhat account #0,
 *      the deployer and AccessManager admin);
 *   2. with --validators, funds Hardhat accounts #1 to #3 with 10,000 NOTA each
 *      and stakes it, so there is a BASIC quorum to attest with. Connect as one
 *      of them by setting NEXT_PUBLIC_DEV_WALLET=1 (or 2, 3).
 *
 * Usage: node scripts/local-chain-setup.mjs [--validators]
 *
 * Addresses are read from .env.local. The script refuses to run against
 * anything but chain 31337: it signs with Hardhat's published test keys.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Contract, HDNodeWallet, JsonRpcProvider, Mnemonic, NonceManager, parseEther } from "ethers";
import {
  NotareumAccessManagerABI,
  NotareumNOTATokenABI,
  NotareumValidatorStakingABI,
} from "@notareum/sdk";

const HARDHAT_MNEMONIC = "test test test test test test test test test test test junk";
const ROLE_OPERATOR = 6n;
const STAKE = parseEther("10000");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(join(root, ".env.local"), "utf8")
    .split("\n")
    .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]])
);

function address(name) {
  const value = env[name];
  if (!value) throw new Error(`${name} is not set in .env.local`);
  return value;
}

const provider = new JsonRpcProvider(env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545");
const { chainId } = await provider.getNetwork();
if (chainId !== 31337n) {
  throw new Error(`Refusing to run on chain ${chainId}: this script is for a local Hardhat node (31337).`);
}

const account = (index) =>
  new NonceManager(
    HDNodeWallet.fromMnemonic(Mnemonic.fromPhrase(HARDHAT_MNEMONIC), `m/44'/60'/0'/0/${index}`).connect(provider)
  );
const admin = account(0);

const accessManager = new Contract(address("NEXT_PUBLIC_ADDR_ACCESS_MANAGER"), NotareumAccessManagerABI, admin);
const engine = address("NEXT_PUBLIC_ADDR_VERIFICATION_ENGINE");

const [isMember] = await accessManager.hasRole(ROLE_OPERATOR, engine);
if (isMember) {
  console.log("VerificationEngine already holds ROLE_OPERATOR.");
} else {
  await (await accessManager.grantRole(ROLE_OPERATOR, engine, 0)).wait();
  console.log("Granted ROLE_OPERATOR to the VerificationEngine.");
}

if (process.argv.includes("--validators")) {
  const tokenAddress = address("NEXT_PUBLIC_ADDR_TOKEN");
  const stakingAddress = address("NEXT_PUBLIC_ADDR_STAKING");
  const token = new Contract(tokenAddress, NotareumNOTATokenABI, admin);
  for (const index of [1, 2, 3]) {
    const validator = account(index);
    const who = await validator.getAddress();
    const staking = new Contract(stakingAddress, NotareumValidatorStakingABI, validator);
    if (await staking.isValidator(who)) {
      console.log(`Account #${index} (${who}) is already a validator.`);
      continue;
    }
    await (await token.transfer(who, STAKE)).wait();
    await (await new Contract(tokenAddress, NotareumNOTATokenABI, validator).approve(stakingAddress, STAKE)).wait();
    await (await staking.stake(STAKE)).wait();
    console.log(`Account #${index} (${who}) staked 10,000 NOTA and can attest.`);
  }
}

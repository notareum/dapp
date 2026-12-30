/**
 * The protocol v1.1 contracts on public testnets.
 *
 * Copied from `deployments/*.json` in the contracts repository, which is where
 * a new deployment is recorded first.
 */

import type { Address } from 'viem';

export type PublicNetworkKey = 'sepolia' | 'polygonAmoy' | 'bscTestnet' | 'baseSepolia';

export interface DeployedContracts {
  accessManager: Address;
  notaToken: Address;
  veNota: Address;
  validatorStaking: Address;
  notaRegistry: Address;
  conformanceGate: Address;
  verificationEngine: Address;
  slashingManager: Address;
  feeManager: Address;
}

export interface Deployment {
  /** Block of the first contract. Nothing the protocol emitted is older. */
  startBlock: bigint;
  contracts: DeployedContracts;
}

/** The deployer had sent the same transactions on these three networks, so the addresses came out the same. */
const SHARED: DeployedContracts = {
  accessManager: '0x6F04c6f7671cb0f1Ae0EE363deaA65eC12f08b13',
  notaToken: '0xE45cd178eA93E342eEBE146e0233E777c6369479',
  veNota: '0xb5AE56893aA630a0fC9AD96944620775915C598E',
  validatorStaking: '0xb979dD8b3e9635d3FC10dcE05C3C824833FDE7B3',
  notaRegistry: '0x5075990fFb6b59286138286EA60db06Bcc0c6156',
  conformanceGate: '0xf21Ae21B8a5A6F48C27c8367740BbbA503fAC0C0',
  verificationEngine: '0x1Ab7a90a8Bb683A47dB39a5C27121c94566743d0',
  slashingManager: '0xb5804E99e066B87782A0575cA401CCEB95b4B062',
  feeManager: '0xf383E5fc7E1083EDf7efd9c5FBD6EC901E9974b6',
};

export const DEPLOYMENTS: Record<PublicNetworkKey, Deployment> = {
  sepolia: {
    startBlock: 12_441_891n,
    contracts: {
      accessManager: '0x432aD3CE16Fc6058e6fA6C730f40e7bBa0336959',
      notaToken: '0xb20b635fA6ffb22524AA2c741b75Ff036f49E3D4',
      veNota: '0x467a6C975DA7bf8EFedA119e4BD36Cdc2257602B',
      validatorStaking: '0xdC3096A4ff8bb3D54391E4c098E2bD80F7837E8D',
      notaRegistry: '0x958E9052b50C1b3a70AbFACEd6f58D806B63BEBE',
      conformanceGate: '0xe1cD8f2d4257Ddba52bD733A3fC60aDa448ECe95',
      verificationEngine: '0xfF4d06aeA585187c230796A3924Ce4e335F3FD30',
      slashingManager: '0xdE83f3943E80318144EEEF9bc510C6d9b3E82261',
      feeManager: '0x10a59BA9Bd853d253743655D20D38A365fd80D06',
    },
  },
  polygonAmoy: { startBlock: 56_809_692n, contracts: SHARED },
  bscTestnet: { startBlock: 151_461_993n, contracts: SHARED },
  baseSepolia: { startBlock: 78_488_636n, contracts: SHARED },
};

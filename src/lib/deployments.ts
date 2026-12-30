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

/** The deployer had sent the same transactions on these two networks, so the addresses came out the same. */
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
  // Still the deployment of 2026-12-15, from before the contracts became upgradeable.
  polygonAmoy: {
    startBlock: 55_546_548n,
    contracts: {
      accessManager: '0x9A51579F2D7A43Ec76037635B9500F1690aa1De1',
      notaToken: '0x8e97fb4A4F789E5dDf90C55d7bd2251BF77bBdDE',
      veNota: '0x7D46a0b09b93c45f722997cea2c37A9cd6B63707',
      validatorStaking: '0x0F7dc15E004b434bD5BDDF48782FeA483754047A',
      notaRegistry: '0x92580851818Bd4CcAc7D622902c1e797b899Ce38',
      conformanceGate: '0xF716e410cCbD2eFd7b84b90894624cf778028db5',
      verificationEngine: '0x0beCA40cb0fB42eF547ffc38aE2AF506AB65DEF8',
      slashingManager: '0x41B970D04260024065A70Ab50B974EAF57079241',
      feeManager: '0xC234D4E38A42efeF680ED5557E7Ee9FB8F1a52d5',
    },
  },
  bscTestnet: { startBlock: 151_461_993n, contracts: SHARED },
  baseSepolia: { startBlock: 78_488_636n, contracts: SHARED },
};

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

/** The deployer was a new account on these three networks, so the addresses came out the same. */
const SHARED: DeployedContracts = {
  accessManager: '0x9A51579F2D7A43Ec76037635B9500F1690aa1De1',
  notaToken: '0x8e97fb4A4F789E5dDf90C55d7bd2251BF77bBdDE',
  veNota: '0x7D46a0b09b93c45f722997cea2c37A9cd6B63707',
  validatorStaking: '0x0F7dc15E004b434bD5BDDF48782FeA483754047A',
  notaRegistry: '0x92580851818Bd4CcAc7D622902c1e797b899Ce38',
  conformanceGate: '0xF716e410cCbD2eFd7b84b90894624cf778028db5',
  verificationEngine: '0x0beCA40cb0fB42eF547ffc38aE2AF506AB65DEF8',
  slashingManager: '0x41B970D04260024065A70Ab50B974EAF57079241',
  feeManager: '0xC234D4E38A42efeF680ED5557E7Ee9FB8F1a52d5',
};

export const DEPLOYMENTS: Record<PublicNetworkKey, Deployment> = {
  sepolia: {
    startBlock: 12_344_625n,
    contracts: {
      accessManager: '0x75A8431b6C1371A1388d82B2B55Cb454689615d4',
      notaToken: '0x1c8b99e850Ecf2dCEe1895D98eBC4f8f9fa51010',
      veNota: '0xb8F446e4C6a2ac9dCae42dc9F87C73d6868b540f',
      validatorStaking: '0xF8b94cb73dB1Ce15DFaC3Af055cC109d16c43ab1',
      notaRegistry: '0xD3246f4524E97224ddEe101Cf17869515EB65B08',
      conformanceGate: '0x36de4dc39e42ebe4A8FF2b66a453C9D6A8e87B84',
      verificationEngine: '0x270EA2Da0dF1f63bEe78c3bED4921Ad5cf149978',
      slashingManager: '0xD887c7f4eC6493cE7a828676A06e0BD011AD7Bad',
      feeManager: '0xF9E1bA65374Bf1190BAd900bc98AD7D10cc1A08A',
    },
  },
  polygonAmoy: { startBlock: 55_546_548n, contracts: SHARED },
  bscTestnet: { startBlock: 148_670_718n, contracts: SHARED },
  baseSepolia: { startBlock: 72_193_467n, contracts: SHARED },
};

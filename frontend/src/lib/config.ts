export const RED = {
  rpcUrl: 'https://soroban-testnet.stellar.org',
  networkPassphrase: 'Test SDF Network ; September 2015',
  horizonUrl: 'https://horizon-testnet.stellar.org',
}

export const CONTRATOS = {
  vaca: 'CCXO3JVYXN2I4PYD7FQJYAVD6VJ2QYZKVCDP325N7HYPFTRSWCDPFK6Y',
  usdc: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',
  reconocimiento: 'CBS7Y6R4LDQ7ZHWBNYOMUR3F7OJWGWKRO52FJW4VJ525DGDTF63H7VID',
}

export const DECIMALES_USDC = 7

export function enlaceStellarExpert(tipo: 'contract' | 'account' | 'tx', valor: string) {
  return `https://stellar.expert/explorer/testnet/${tipo}/${valor}`
}

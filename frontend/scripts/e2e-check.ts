// Verificacion manual del aporte real contra el contrato ya desplegado en
// Testnet, firmando con una cuenta de prueba en vez del popup de Freighter.
// La cuenta necesita USDC de Testnet y su trustline (friendbot solo da XLM);
// la forma mas simple es `npx @sozu/faucet@latest claim`.
//
// Uso: APORTANTE_SECRET=S... npx tsx scripts/e2e-check.ts
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { Client as VacaClient } from "../src/lib/contract-client.js";
import { Client as TokenClient } from "../src/lib/token-client.js";
import { CONTRATOS, RED } from "../src/lib/config.js";
import { ledgerActual } from "../src/lib/rpc.js";

async function main() {
  const secret = process.env.APORTANTE_SECRET;
  if (!secret) {
    throw new Error(
      "Falta APORTANTE_SECRET. Conseguí una cuenta con USDC de Testnet con " +
        "`npx @sozu/faucet@latest claim` y pasá su secret acá.",
    );
  }
  const keypair = Keypair.fromSecret(secret);
  const publicKey = keypair.publicKey();
  console.log("Aportante de prueba:", publicKey);

  const firmar = async (xdr: string, opts?: { networkPassphrase?: string }) => {
    const tx = TransactionBuilder.fromXDR(xdr, opts?.networkPassphrase ?? RED.networkPassphrase);
    tx.sign(keypair);
    return { signedTxXdr: tx.toXDR(), signerAddress: publicKey };
  };

  const vaca = new VacaClient({
    contractId: CONTRATOS.vaca,
    networkPassphrase: RED.networkPassphrase,
    rpcUrl: RED.rpcUrl,
    publicKey,
    signTransaction: firmar,
  });
  const usdc = new TokenClient({
    contractId: CONTRATOS.usdc,
    networkPassphrase: RED.networkPassphrase,
    rpcUrl: RED.rpcUrl,
    publicKey,
    signTransaction: firmar,
  });

  const monto = 1_0000000n; // 1 USDC de Testnet

  const estadoInicial = (await vaca.estado()).result;
  if (estadoInicial.cerrada) {
    throw new Error("La vaca ya esta cerrada -- no se puede probar un aporte nuevo.");
  }
  const aporteInicial = (await vaca.aporte_de({ aportante: publicKey })).result;

  const ledger = await ledgerActual();
  const aprobar = await usdc.approve({
    from: publicKey,
    spender: CONTRATOS.vaca,
    amount: monto,
    live_until_ledger: ledger + 1000,
  });
  await aprobar.signAndSend();
  console.log("Aprobado:", monto.toString(), "stroops de USDC");

  const aportar = await vaca.aportar({ aportante: publicKey, monto });
  await aportar.signAndSend();
  console.log("Aporte enviado on-chain.");

  const estadoFinal = (await vaca.estado()).result;
  const aporteFinal = (await vaca.aporte_de({ aportante: publicKey })).result;

  if (estadoFinal.total_aportado !== estadoInicial.total_aportado + monto) {
    throw new Error("total_aportado no subio exactamente lo aportado -- revisar aportar().");
  }
  if (aporteFinal !== aporteInicial + monto) {
    throw new Error("aporte_de() no refleja el aporte acumulado -- revisar aportar().");
  }

  console.log("OK: el aporte quedo custodiado en el contrato y el estado es consistente.");
  console.log("Total aportado ahora:", estadoFinal.total_aportado.toString());
}

main().catch((err) => {
  console.error("FALLO:", err);
  process.exit(1);
});

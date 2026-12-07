import {
  getAddress,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { RED } from "./config";

export async function conectarFreighter(): Promise<string> {
  const conectado = await isConnected();
  if (conectado.error) throw new Error(conectado.error.message);
  if (!conectado.isConnected) {
    throw new Error("Instala la extension Freighter para continuar.");
  }

  const acceso = await requestAccess();
  if (acceso.error) throw new Error(acceso.error.message);
  return acceso.address;
}

export async function direccionActual(): Promise<string | null> {
  const resultado = await getAddress();
  if (resultado.error) return null;
  return resultado.address || null;
}

export async function firmarConFreighter(xdr: string, address: string): Promise<string> {
  const firmada = await signTransaction(xdr, {
    networkPassphrase: RED.networkPassphrase,
    address,
  });
  if (firmada.error) throw new Error(firmada.error.message);
  return firmada.signedTxXdr;
}

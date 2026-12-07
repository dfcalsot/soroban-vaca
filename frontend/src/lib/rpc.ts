import { rpc } from "./token-client";
import { RED } from "./config";

let servidor: InstanceType<typeof rpc.Server> | null = null;

export function servidorRpc() {
  servidor ??= new rpc.Server(RED.rpcUrl);
  return servidor;
}

export async function ledgerActual(): Promise<number> {
  const info = await servidorRpc().getLatestLedger();
  return info.sequence;
}

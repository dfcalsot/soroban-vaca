import { useCallback, useEffect, useState } from "react";
import { ConectarWallet } from "./components/ConectarWallet";
import { Aportar } from "./components/Aportar";
import { Transparencia } from "./components/Transparencia";
import { Client as VacaClient, type Beneficiario, type EstadoVaca } from "./lib/contract-client";
import { Client as TokenClient } from "./lib/token-client";
import { CONTRATOS, RED } from "./lib/config";
import { aStroops, formatearMontoUsdc } from "./lib/format";
import { conectarFreighter, direccionActual, firmarConFreighter } from "./lib/wallet";
import { ledgerActual } from "./lib/rpc";
import { puedeLiquidar as puedeLiquidarAhora, puedeReclamarReembolso } from "./lib/estado-vaca";

const LECTOR_PUBLICO = "GARMPANIAGS6MVVBQI6KUPQFDSYK2FVMDRYWS47N4FJBABZ7PRUH56CH";

function clienteVaca(direccion: string) {
  return new VacaClient({
    contractId: CONTRATOS.vaca,
    networkPassphrase: RED.networkPassphrase,
    rpcUrl: RED.rpcUrl,
    publicKey: direccion,
    signTransaction: (xdr: string) => firmarConFreighter(xdr, direccion).then((signedTxXdr) => ({ signedTxXdr })),
  });
}

function clienteUsdc(direccion: string) {
  return new TokenClient({
    contractId: CONTRATOS.usdc,
    networkPassphrase: RED.networkPassphrase,
    rpcUrl: RED.rpcUrl,
    publicKey: direccion,
    signTransaction: (xdr: string) => firmarConFreighter(xdr, direccion).then((signedTxXdr) => ({ signedTxXdr })),
  });
}

function clienteReconocimiento(direccion: string) {
  return new TokenClient({
    contractId: CONTRATOS.reconocimiento,
    networkPassphrase: RED.networkPassphrase,
    rpcUrl: RED.rpcUrl,
    publicKey: direccion,
    signTransaction: (xdr: string) => firmarConFreighter(xdr, direccion).then((signedTxXdr) => ({ signedTxXdr })),
  });
}

export default function App() {
  const [direccion, setDireccion] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [estado, setEstado] = useState<EstadoVaca | null>(null);
  const [beneficiarios, setBeneficiarios] = useState<Beneficiario[]>([]);
  const [aportes, setAportes] = useState<{ direccion: string; monto: bigint }[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [balanceReconocimiento, setBalanceReconocimiento] = useState<bigint | null>(null);
  const [balanceUsdc, setBalanceUsdc] = useState<bigint | null>(null);

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!direccion) {
      setBalanceReconocimiento(null);
      setBalanceUsdc(null);
      return;
    }
    clienteReconocimiento(direccion)
      .balance({ id: direccion })
      .then((tx) => setBalanceReconocimiento(BigInt(tx.result)))
      .catch(() => setBalanceReconocimiento(null));
    clienteUsdc(direccion)
      .balance({ id: direccion })
      .then((tx) => setBalanceUsdc(BigInt(tx.result)))
      .catch(() => setBalanceUsdc(null));
  }, [direccion, estado]);

  const cargarEstado = useCallback(async () => {
    const vaca = clienteVaca(LECTOR_PUBLICO);
    const [txEstado, txBeneficiarios, txAportantes] = await Promise.all([
      vaca.estado(),
      vaca.beneficiarios(),
      vaca.aportantes(),
    ]);
    setEstado(txEstado.result);
    setBeneficiarios(txBeneficiarios.result);

    const direcciones = txAportantes.result;
    const montos = await Promise.all(
      direcciones.map((d) => vaca.aporte_de({ aportante: d }).then((tx) => tx.result)),
    );
    setAportes(direcciones.map((d, i) => ({ direccion: d, monto: BigInt(montos[i]) })));
  }, []);

  useEffect(() => {
    cargarEstado().catch((err) => setMensaje(`No se pudo leer el estado: ${err.message}`));
    direccionActual().then(setDireccion);
  }, [cargarEstado]);

  async function conectar() {
    setConectando(true);
    setMensaje(null);
    try {
      const addr = await conectarFreighter();
      setDireccion(addr);
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : String(err));
    } finally {
      setConectando(false);
    }
  }

  async function aportar(montoUsdc: number) {
    if (!direccion || estado?.cerrada) return;
    setEnviando(true);
    setMensaje(null);
    try {
      const monto = aStroops(montoUsdc);
      const ledger = await ledgerActual();

      const usdc = clienteUsdc(direccion);
      const txAprobar = await usdc.approve({
        from: direccion,
        spender: CONTRATOS.vaca,
        amount: monto,
        live_until_ledger: ledger + 1000,
      });
      await txAprobar.signAndSend();

      const vaca = clienteVaca(direccion);
      const txAportar = await vaca.aportar({ aportante: direccion, monto });
      await txAportar.signAndSend();

      setMensaje(`Aportaste ${montoUsdc} USDC. Gracias por sumarte a la vaca.`);
      await cargarEstado();
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : String(err));
    } finally {
      setEnviando(false);
    }
  }

  async function reclamarReembolso() {
    if (!direccion) return;
    setEnviando(true);
    setMensaje(null);
    try {
      const vaca = clienteVaca(direccion);
      const tx = await vaca.reclamar_reembolso({ aportante: direccion });
      await tx.signAndSend();
      setMensaje("Reembolso reclamado.");
      await cargarEstado();
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : String(err));
    } finally {
      setEnviando(false);
    }
  }

  async function liquidar() {
    if (!direccion) return;
    setEnviando(true);
    setMensaje(null);
    try {
      const vaca = clienteVaca(direccion);
      const tx = await vaca.liquidar();
      await tx.signAndSend();
      setMensaje("Vaca liquidada.");
      await cargarEstado();
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : String(err));
    } finally {
      setEnviando(false);
    }
  }

  const puedeReclamar = puedeReclamarReembolso(estado, direccion);
  const liquidarHabilitado = puedeLiquidarAhora(estado, direccion, ahora);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-black">
            🔔 La Vaca
          </h1>
          <p className="text-sm text-[#233021]/60">
            Crowdfunding transparente en Soroban — Pura Vida Bootcamp, Campamento 4
          </p>
        </div>
        <div className="flex items-center gap-2">
          {direccion && balanceReconocimiento !== null && balanceReconocimiento > 0n && (
            <span className="rounded-full bg-[#c77b2e]/15 px-3 py-2 font-[family-name:var(--font-dato)] text-xs text-[#8a5a3b]">
              {formatearMontoUsdc(balanceReconocimiento)} $VACA
            </span>
          )}
          <ConectarWallet direccion={direccion} cargando={conectando} onConectar={conectar} />
        </div>
      </header>

      <p className="rounded-2xl border border-[#233021]/15 bg-[#eef2e2] p-4 text-sm text-[#233021]/80">
        "Hacer una vaca" es juntar plata en grupo para una meta común. Acá la plata
        queda guardada en un contrato de Stellar en vez de en la mano de alguien: nadie
        puede gastarla antes de la fecha límite, y si no se junta lo necesario cada
        quien recupera exactamente lo que puso.
      </p>

      {mensaje && (
        <p className="rounded-lg bg-[#233021]/5 p-3 text-sm">{mensaje}</p>
      )}

      <Transparencia estado={estado} beneficiarios={beneficiarios} aportes={aportes} />

      <Aportar
        direccion={direccion}
        enviando={enviando}
        onAportar={aportar}
        balanceUsdc={balanceUsdc}
        cerrada={Boolean(estado?.cerrada)}
      />

      <div className="flex gap-3">
        {puedeReclamar && (
          <button
            onClick={reclamarReembolso}
            disabled={enviando}
            className="rounded-full bg-[#b3412c] px-5 py-2 font-semibold text-white disabled:opacity-50"
          >
            Reclamar mi reembolso
          </button>
        )}
        {liquidarHabilitado && (
          <button
            onClick={liquidar}
            disabled={enviando}
            className="rounded-full bg-[#4f7a3f] px-5 py-2 font-semibold text-white disabled:opacity-50"
          >
            Liquidar vaca (ya llego la fecha limite)
          </button>
        )}
      </div>
    </div>
  );
}

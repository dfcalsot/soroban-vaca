import { useState } from "react";
import { aStroops, formatearMontoUsdc } from "../lib/format";

interface Props {
  direccion: string | null;
  enviando: boolean;
  onAportar: (montoUsdc: number) => Promise<void>;
  balanceUsdc: bigint | null;
  cerrada: boolean;
}

export function Aportar({ direccion, enviando, onAportar, balanceUsdc, cerrada }: Props) {
  const [monto, setMonto] = useState("10");

  const montoValido = Number(monto) > 0 && !Number.isNaN(Number(monto));

  if (cerrada) {
    return (
      <section className="rounded-2xl border border-[#233021]/15 bg-[#eef2e2] p-6 text-sm text-[#233021]/60">
        Esta vaca ya cerró — ya no se pueden recibir más aportes.
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-[#233021]/15 bg-[#eef2e2] p-6">
      <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
        Aportar a la vaca
      </h2>
      <p className="text-sm text-[#233021]/70">
        Primero autorizas (<code>approve</code>) que el contrato pueda tomar tus USDC de
        Testnet, y despues el contrato los cobra (<code>transfer_from</code>) y los guarda
        hasta la fecha limite.
      </p>
      <div className="flex gap-2">
        <label htmlFor="monto-aporte" className="sr-only">
          Monto a aportar en USDC de Testnet
        </label>
        <input
          id="monto-aporte"
          type="number"
          min="1"
          step="1"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          className="w-32 rounded-lg border border-[#233021]/20 bg-white px-3 py-2 font-[family-name:var(--font-dato)]"
        />
        <span className="self-center text-sm text-[#233021]/60">USDC de Testnet</span>
      </div>
      <button
        disabled={!direccion || !montoValido || enviando}
        onClick={() => onAportar(Number(monto))}
        className="self-start rounded-full bg-[#c77b2e] px-5 py-2 font-semibold text-[#2b1a08] transition hover:opacity-90 disabled:opacity-50"
      >
        {enviando ? "Procesando…" : `Aportar ${monto || 0} USDC`}
      </button>
      {!direccion && (
        <p className="text-xs text-[#b3412c]">Conecta tu wallet primero.</p>
      )}
      {direccion && balanceUsdc !== null && (
        <p className="text-xs text-[#233021]/60">
          Tenes {formatearMontoUsdc(balanceUsdc)} USDC de Testnet disponibles.
        </p>
      )}
      <p className="text-xs text-[#233021]/50">
        Monto en unidades enteras de USDC ({aStroops(Number(monto) || 0).toString()} stroops).
      </p>
    </section>
  );
}

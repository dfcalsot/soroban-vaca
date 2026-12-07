import type { Beneficiario, EstadoVaca } from "../lib/contract-client";
import { CONTRATOS, enlaceStellarExpert } from "../lib/config";
import { formatearFecha, formatearMontoUsdc, tiempoRestante, truncarDireccion } from "../lib/format";

interface Aporte {
  direccion: string;
  monto: bigint;
}

interface Props {
  estado: EstadoVaca | null;
  beneficiarios: Beneficiario[];
  aportes: Aporte[];
}

function estadoTexto(estado: EstadoVaca): { texto: string; color: string } {
  if (!estado.cerrada) return { texto: "abierta", color: "text-[#4f7a3f]" };
  if (estado.exito) return { texto: "exitosa — ya se repartio", color: "text-[#4f7a3f]" };
  return { texto: "no alcanzo la meta — reembolso disponible", color: "text-[#b3412c]" };
}

export function Transparencia({ estado, beneficiarios, aportes }: Props) {
  if (!estado) {
    return <p className="text-[#233021]/60">Cargando estado del contrato…</p>;
  }

  const progreso = estado.meta_usdc > 0n
    ? Math.min(100, Number((estado.total_aportado * 100n) / estado.meta_usdc))
    : 0;
  const { texto, color } = estadoTexto(estado);

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-[#233021]/15 bg-[#eef2e2] p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
          Transparencia de la vaca
        </h2>
        <a
          href={enlaceStellarExpert("contract", CONTRATOS.vaca)}
          target="_blank"
          rel="noreferrer"
          className="font-[family-name:var(--font-dato)] text-xs text-[#8a5a3b] underline"
        >
          ver contrato en Stellar Expert ↗
        </a>
      </header>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between font-[family-name:var(--font-dato)] text-sm">
          <span>{formatearMontoUsdc(estado.total_aportado)} USDC aportados</span>
          <span>meta: {formatearMontoUsdc(estado.meta_usdc)} USDC</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-[#d7e0bf]">
          <div
            className="h-full rounded-full bg-[#c77b2e] transition-all"
            style={{ width: `${progreso}%` }}
          />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 font-[family-name:var(--font-dato)] text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[#233021]/60">Estado</dt>
          <dd className={color}>{texto}</dd>
        </div>
        <div>
          <dt className="text-[#233021]/60">Fecha limite</dt>
          <dd>{formatearFecha(estado.fecha_limite)}</dd>
        </div>
        <div>
          <dt className="text-[#233021]/60">Tiempo restante</dt>
          <dd>{tiempoRestante(estado.fecha_limite)}</dd>
        </div>
      </dl>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#233021]/70">
          Beneficiarios (reparto si se alcanza la meta)
        </h3>
        <ul className="flex flex-col gap-1 font-[family-name:var(--font-dato)] text-sm">
          {beneficiarios.map((b) => (
            <li key={b.direccion} className="flex justify-between">
              <a
                href={enlaceStellarExpert("account", b.direccion)}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {truncarDireccion(b.direccion)}
              </a>
              <span>{(b.porcentaje_bps / 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#233021]/70">
          Aportantes ({aportes.length})
        </h3>
        {aportes.length === 0 ? (
          <p className="text-sm text-[#233021]/50">Todavia nadie ha aportado.</p>
        ) : (
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto font-[family-name:var(--font-dato)] text-sm">
            {aportes.map((a) => (
              <li key={a.direccion} className="flex justify-between">
                <a
                  href={enlaceStellarExpert("account", a.direccion)}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {truncarDireccion(a.direccion)}
                </a>
                <span>{formatearMontoUsdc(a.monto)} USDC</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

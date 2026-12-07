import { truncarDireccion } from "../lib/format";

interface Props {
  direccion: string | null;
  cargando: boolean;
  onConectar: () => void;
}

export function ConectarWallet({ direccion, cargando, onConectar }: Props) {
  if (direccion) {
    return (
      <span className="rounded-full bg-[#4f7a3f]/15 px-4 py-2 font-[family-name:var(--font-dato)] text-sm text-[#4f7a3f]">
        {truncarDireccion(direccion)}
      </span>
    );
  }
  return (
    <button
      onClick={onConectar}
      disabled={cargando}
      className="rounded-full bg-[#233021] px-5 py-2 font-semibold text-[#eef2e2] transition hover:opacity-90 disabled:opacity-50"
    >
      {cargando ? "Conectando…" : "Conectar Freighter"}
    </button>
  );
}

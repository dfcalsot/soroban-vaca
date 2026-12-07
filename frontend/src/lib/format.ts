import { DECIMALES_USDC } from "./config";

export function formatearMontoUsdc(montoEnStroops: bigint | string | number): string {
  const monto = typeof montoEnStroops === "bigint" ? montoEnStroops : BigInt(montoEnStroops);
  const divisor = 10n ** BigInt(DECIMALES_USDC);
  const entero = monto / divisor;
  const resto = monto % divisor;
  const decimales = resto.toString().padStart(DECIMALES_USDC, "0").slice(0, 2);
  return `${entero.toString()}.${decimales}`;
}

export function aStroops(montoUsdc: number): bigint {
  return BigInt(Math.round(montoUsdc * 10 ** DECIMALES_USDC));
}

export function truncarDireccion(direccion: string): string {
  if (direccion.length <= 10) return direccion;
  return `${direccion.slice(0, 4)}…${direccion.slice(-4)}`;
}

export function formatearFecha(timestampSegundos: number | bigint): string {
  const ms = Number(timestampSegundos) * 1000;
  return new Date(ms).toLocaleString("es-CR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function tiempoRestante(fechaLimiteSegundos: number | bigint, ahoraMs = Date.now()): string {
  const fin = Number(fechaLimiteSegundos) * 1000;
  const diffMs = fin - ahoraMs;
  if (diffMs <= 0) return "cerrada";
  const horas = Math.floor(diffMs / 3_600_000);
  const dias = Math.floor(horas / 24);
  if (dias > 0) return `${dias}d ${horas % 24}h`;
  const minutos = Math.floor((diffMs % 3_600_000) / 60_000);
  return `${horas}h ${minutos}m`;
}

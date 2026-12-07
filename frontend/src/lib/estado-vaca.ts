import type { EstadoVaca } from "./contract-client";

export function puedeReclamarReembolso(estado: EstadoVaca | null, direccion: string | null): boolean {
  return Boolean(estado?.cerrada && !estado.exito && direccion);
}

export function puedeLiquidar(
  estado: EstadoVaca | null,
  direccion: string | null,
  ahoraMs: number,
): boolean {
  if (!estado || estado.cerrada || !direccion) return false;
  return Number(estado.fecha_limite) * 1000 <= ahoraMs;
}

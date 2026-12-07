import { describe, expect, it } from "vitest";
import { puedeLiquidar, puedeReclamarReembolso } from "./estado-vaca";
import type { EstadoVaca } from "./contract-client";

function estado(parcial: Partial<EstadoVaca>): EstadoVaca {
  return {
    cerrada: false,
    exito: false,
    fecha_limite: 0n,
    meta_usdc: 1000n,
    total_aportado: 0n,
    ...parcial,
  };
}

describe("puedeReclamarReembolso", () => {
  it("es falso si todavia esta abierta", () => {
    expect(puedeReclamarReembolso(estado({ cerrada: false }), "G...")).toBe(false);
  });

  it("es falso si tuvo exito", () => {
    expect(puedeReclamarReembolso(estado({ cerrada: true, exito: true }), "G...")).toBe(false);
  });

  it("es verdadero si cerro sin exito y hay wallet conectada", () => {
    expect(puedeReclamarReembolso(estado({ cerrada: true, exito: false }), "G...")).toBe(true);
  });

  it("es falso sin wallet conectada aunque haya fallado", () => {
    expect(puedeReclamarReembolso(estado({ cerrada: true, exito: false }), null)).toBe(false);
  });
});

describe("puedeLiquidar", () => {
  it("es falso si ya esta cerrada", () => {
    expect(puedeLiquidar(estado({ cerrada: true, fecha_limite: 0n }), "G...", 1000)).toBe(false);
  });

  it("es falso si todavia no llega la fecha limite", () => {
    expect(puedeLiquidar(estado({ fecha_limite: 2000n }), "G...", 1000)).toBe(false);
  });

  it("es verdadero si ya paso la fecha limite y hay wallet conectada", () => {
    expect(puedeLiquidar(estado({ fecha_limite: 1n }), "G...", 5000)).toBe(true);
  });

  it("es falso sin wallet conectada", () => {
    expect(puedeLiquidar(estado({ fecha_limite: 1n }), null, 5000)).toBe(false);
  });
});

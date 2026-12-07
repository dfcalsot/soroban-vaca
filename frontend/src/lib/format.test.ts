import { describe, expect, it } from "vitest";
import { aStroops, formatearMontoUsdc, tiempoRestante, truncarDireccion } from "./format";

describe("formatearMontoUsdc", () => {
  it("convierte stroops (7 decimales) a una cifra legible", () => {
    expect(formatearMontoUsdc(500_0000000n)).toBe("500.00");
    expect(formatearMontoUsdc(1_2345678n)).toBe("1.23");
    expect(formatearMontoUsdc(0n)).toBe("0.00");
  });
});

describe("aStroops", () => {
  it("convierte un monto legible a stroops", () => {
    expect(aStroops(500)).toBe(500_0000000n);
    expect(aStroops(10.5)).toBe(10_5000000n);
  });
});

describe("truncarDireccion", () => {
  it("acorta direcciones largas conservando los extremos", () => {
    expect(truncarDireccion("GARMPANIAGS6MVVBQI6KUPQFDSYK2FVMDRYWS47N4FJBABZ7PRUH56CH")).toBe(
      "GARM…56CH",
    );
  });

  it("deja intactas las cadenas cortas", () => {
    expect(truncarDireccion("corto")).toBe("corto");
  });
});

describe("tiempoRestante", () => {
  it("marca cerrada cuando ya paso la fecha limite", () => {
    const haceUnMinuto = Math.floor(Date.now() / 1000) - 60;
    expect(tiempoRestante(haceUnMinuto)).toBe("cerrada");
  });

  it("muestra dias y horas cuando falta mas de un dia", () => {
    const ahora = Date.now();
    const enDosDias = Math.floor(ahora / 1000) + 2 * 24 * 3600 + 3600;
    expect(tiempoRestante(enDosDias, ahora)).toMatch(/^2d /);
  });
});

import { describe, expect, it } from "vitest";
import { enlaceStellarExpert } from "./config";

describe("enlaceStellarExpert", () => {
  it("arma el enlace al contrato en la red de Testnet", () => {
    expect(enlaceStellarExpert("contract", "CABC123")).toBe(
      "https://stellar.expert/explorer/testnet/contract/CABC123",
    );
  });

  it("arma el enlace a una cuenta", () => {
    expect(enlaceStellarExpert("account", "GABC123")).toBe(
      "https://stellar.expert/explorer/testnet/account/GABC123",
    );
  });
});

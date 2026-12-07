import { Buffer } from "buffer";
import {
  Client as ContractClient,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  AssembledTransaction,
  ClientOptions as ContractClientOptions,
  MethodOptions,
} from "@stellar/stellar-sdk/contract";
import type { u32, u64, i128 } from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}

export interface EstadoVaca {
  cerrada: boolean;
  exito: boolean;
  fecha_limite: u64;
  meta_usdc: i128;
  total_aportado: i128;
}

export interface Beneficiario {
  direccion: string;
  porcentaje_bps: u32;
}

export interface Client {
  estado: (options?: MethodOptions) => Promise<AssembledTransaction<EstadoVaca>>

  aportar: (
    { aportante, monto }: { aportante: string; monto: i128 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<null>>

  liquidar: (options?: MethodOptions) => Promise<AssembledTransaction<null>>

  aporte_de: ({ aportante }: { aportante: string }, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  aportantes: (options?: MethodOptions) => Promise<AssembledTransaction<Array<string>>>

  inicializar: (
    {
      admin,
      usdc_token,
      rec_token,
      beneficiarios,
      meta_usdc,
      fecha_limite,
    }: {
      admin: string;
      usdc_token: string;
      rec_token: string;
      beneficiarios: Array<Beneficiario>;
      meta_usdc: i128;
      fecha_limite: u64;
    },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<null>>

  beneficiarios: (options?: MethodOptions) => Promise<AssembledTransaction<Array<Beneficiario>>>

  reclamar_reembolso: ({ aportante }: { aportante: string }, options?: MethodOptions) => Promise<AssembledTransaction<null>>
}

export class Client extends ContractClient {
  static async deploy<T = Client>(
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        wasmHash: Buffer | string;
        salt?: Buffer | Uint8Array;
        format?: "hex" | "base64";
      },
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options);
  }
  public readonly options: ContractClientOptions;

  constructor(options: ContractClientOptions) {
    super(
      new ContractSpec([
        "AAAAAQAAAAAAAAAAAAAACkVzdGFkb1ZhY2EAAAAAAAUAAAAAAAAAB2NlcnJhZGEAAAAAAQAAAAAAAAAFZXhpdG8AAAAAAAABAAAAAAAAAAxmZWNoYV9saW1pdGUAAAAGAAAAAAAAAAltZXRhX3VzZGMAAAAAAAALAAAAAAAAAA50b3RhbF9hcG9ydGFkbwAAAAAACw==",
        "AAAAAQAAAAAAAAAAAAAADEJlbmVmaWNpYXJpbwAAAAIAAAAAAAAACWRpcmVjY2lvbgAAAAAAABMAAAAAAAAADnBvcmNlbnRhamVfYnBzAAAAAAAE",
        "AAAAAAAAAAAAAAAGZXN0YWRvAAAAAAAAAAAAAQAAB9AAAAAKRXN0YWRvVmFjYQAA",
        "AAAAAAAAAIlNZWNhbmljYSAxOiBjb2JyYSBVU0RDIHZpYSBhcHByb3ZlIHByZXZpbyAodG9rZW4uYXBwcm92ZSkgKyB0cmFuc2Zlcl9mcm9tLgpNZWNhbmljYSAyOiBjdXN0b2RpYSBlbCBtb250byBlbiBlbCBjb250cmF0byBoYXN0YSBsaXF1aWRhcigpLgAAAAAAAAdhcG9ydGFyAAAAAAIAAAAAAAAACWFwb3J0YW50ZQAAAAAAABMAAAAAAAAABW1vbnRvAAAAAAAACwAAAAA=",
        "AAAAAAAAARhNZWNhbmljYSAzOiBhbCBsbGVnYXIgbGEgZmVjaGEgbGltaXRlLCByZXBhcnRlIGVudHJlIGJlbmVmaWNpYXJpb3MgZmlqb3Mgc2kgc2UKYWxjYW56byBsYSBtZXRhLCBvIGRlamEgbGEgdmFjYSBhYmllcnRhIGEgcmVlbWJvbHNvIHNpIG5vIHNlIGFsY2Fuem8uCk1lY2FuaWNhIDQ6IHNpIGh1Ym8gZXhpdG8sIGFjdW5hIHRva2VuIGRlIHJlY29ub2NpbWllbnRvIDE6MSBwb3IgYXBvcnRlIC0KZXN0ZSBjb250cmF0byBlcyBlbCB1bmljbyBhZG1pbiBhdXRvcml6YWRvIHBhcmEgYWN1bmFybG8uAAAACGxpcXVpZGFyAAAAAAAAAAA=",
        "AAAAAAAAAAAAAAAJYXBvcnRlX2RlAAAAAAAAAQAAAAAAAAAJYXBvcnRhbnRlAAAAAAAAEwAAAAEAAAAL",
        "AAAAAAAAAAAAAAAKYXBvcnRhbnRlcwAAAAAAAAAAAAEAAAPqAAAAEw==",
        "AAAAAAAAAAAAAAALaW5pY2lhbGl6YXIAAAAABgAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAp1c2RjX3Rva2VuAAAAAAATAAAAAAAAAAlyZWNfdG9rZW4AAAAAAAATAAAAAAAAAA1iZW5lZmljaWFyaW9zAAAAAAAD6gAAB9AAAAAMQmVuZWZpY2lhcmlvAAAAAAAAAAltZXRhX3VzZGMAAAAAAAALAAAAAAAAAAxmZWNoYV9saW1pdGUAAAAGAAAAAA==",
        "AAAAAAAAAAAAAAANYmVuZWZpY2lhcmlvcwAAAAAAAAAAAAABAAAD6gAAB9AAAAAMQmVuZWZpY2lhcmlv",
        "AAAAAAAAAEtNZWNhbmljYSAzOiBkZXZ1ZWx2ZSBleGFjdGFtZW50ZSBsbyBhcG9ydGFkbyBzaSBsYSB2YWNhIG5vIGFsY2Fuem8gbGEgbWV0YS4AAAAAEnJlY2xhbWFyX3JlZW1ib2xzbwAAAAAAAQAAAAAAAAAJYXBvcnRhbnRlAAAAAAAAEwAAAAA=",
      ]),
      options,
    );
    this.options = options;
  }
  public readonly fromJSON = {
    estado: this.txFromJSON<EstadoVaca>,
    aportar: this.txFromJSON<null>,
    liquidar: this.txFromJSON<null>,
    aporte_de: this.txFromJSON<i128>,
    aportantes: this.txFromJSON<Array<string>>,
    inicializar: this.txFromJSON<null>,
    beneficiarios: this.txFromJSON<Array<Beneficiario>>,
    reclamar_reembolso: this.txFromJSON<null>,
  };
}

# La Vaca

[![Tests del contrato](https://github.com/dfcalsot/soroban-vaca/actions/workflows/contract-tests.yml/badge.svg)](https://github.com/dfcalsot/soroban-vaca/actions/workflows/contract-tests.yml)
[![Deploy frontend a GitHub Pages](https://github.com/dfcalsot/soroban-vaca/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/dfcalsot/soroban-vaca/actions/workflows/deploy-pages.yml)

Pura Vida Bootcamp (Oppia Climb) — Campamento 4, "Tu idea, con dinero adentro".
Contrato en Soroban (Stellar) que digitaliza "hacer una vaca": la práctica
tica de juntar plata en grupo para una meta común.

**Demo en vivo:** https://dfcalsot.github.io/soroban-vaca/ (necesita
[Freighter](https://www.freighter.app/) configurada en Testnet para aportar).

## El problema

Una vaca hoy se organiza a mano — WhatsApp, una hoja de cálculo, un fajo de
billetes con alguien de confianza. Eso deja huecos reales: nadie puede probar
cuánto aportó cada quien, el organizador puede gastar mal o quedarse con la
plata, y si la meta no se alcanza no hay una forma clara y automática de
devolverle a cada quien exactamente lo que puso.

## Para quién es

El caso de uso de esta entrega es una vaca real del propio campamento: los
155 compañeros de este Pura Vida Bootcamp juntando plata para el cierre del
curso, repartida entre dos destinos: el evento/regalo de cierre (90%) y un
fondo de imprevistos del campamento (10%). El contrato es genérico — sirve
para cualquier grupo que necesite juntar plata con reglas claras y auditables
(un equipo, una oficina, un vecindario).

## Por qué el dinero se mueve así

- **Nadie puede gastar antes de tiempo.** Los aportes quedan custodiados en
  el contrato hasta la fecha límite — ni el organizador puede tocarlos antes.
- **El reparto es fijo y conocido desde el inicio**, no "el que llega
  último se lo lleva todo". Los porcentajes de cada beneficiario se definen
  al crear la vaca y no se pueden cambiar después.
- **Si no se alcanza la meta, cada quien recupera exactamente lo suyo** —
  reembolso proporcional real, no una apuesta perdida.
- **El token de reconocimiento ($VACA) sólo se acuña si la vaca tuvo éxito**,
  1:1 por cada dólar aportado, como constancia on-chain de quién ayudó a
  cumplir la meta — no es un activo especulativo ni canjeable.

## Las 4 mecánicas on-chain

1. **Cobro con `approve` + `transfer_from` real** (no un simple `transfer`
   con firma): el aportante autoriza al contrato en el token de USDC y el
   contrato cobra la allowance — dos pasos reales, igual que en Ethereum.
2. **Custodia**: el USDC queda bloqueado en el contrato hasta `liquidar()`,
   que sólo se puede ejecutar después de la fecha límite.
3. **Reparto o reembolso condicional**: si se alcanzó la meta, el saldo se
   reparte entre los beneficiarios según sus porcentajes fijos; si no, cada
   aportante reclama su reembolso exacto con `reclamar_reembolso()`.
4. **Token propio acuñado en exclusiva**: el contrato de la vaca es el único
   `admin` autorizado para acuñar `$VACA` (vía `set_admin` sobre un Stellar
   Asset Contract) — nadie más puede emitirlo.

## Contratos en Testnet

| Contrato | ID |
|---|---|
| La Vaca | `CCXO3JVYXN2I4PYD7FQJYAVD6VJ2QYZKVCDP325N7HYPFTRSWCDPFK6Y` |
| Token de reconocimiento ($VACA) | `CBS7Y6R4LDQ7ZHWBNYOMUR3F7OJWGWKRO52FJW4VJ525DGDTF63H7VID` |
| USDC de Testnet (Circle) | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |

Ver el contrato y sus transacciones en
[Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCXO3JVYXN2I4PYD7FQJYAVD6VJ2QYZKVCDP325N7HYPFTRSWCDPFK6Y).

## Estructura del repo

- `contracts/vaca/` — contrato Soroban en Rust, con tests (incluido el de
  acceso no autorizado: alguien intenta reclamar el reembolso de otra
  wallet sin su firma, y falla).
- `frontend/` — React 19 + Vite + TypeScript + Tailwind v4. Conecta con
  Freighter, permite aportar (approve + aportar), reclamar reembolso,
  liquidar la vaca, y muestra la página de transparencia (saldo, estado,
  beneficiarios, lista de aportantes, enlaces a Stellar Expert).
- `docs/decisiones.md` — por qué se descartaron dos diseños previos
  (un juego estilo Fomo3D y una variante de financiamiento por hitos) antes
  de llegar a este.

## Correr localmente

```bash
# contrato
cd contracts/vaca && cargo test

# frontend
cd frontend
npm install
npm run dev      # servidor local
npm test         # vitest
npm run build    # build de produccion

# verificación end-to-end contra Testnet (requiere una cuenta con USDC de prueba,
# ej. `npx @sozu/faucet@latest claim`)
APORTANTE_SECRET=S... npm run verify:e2e
```

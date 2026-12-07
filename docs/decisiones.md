# Decisiones

## 2026-12-07 — Se descarta "La Bóveda de Cronos" (crowdfunding estilo Fomo3D)

Primer concepto explorado: pozo + cuenta regresiva + "el último que aporta
antes de que llegue a cero se lleva todo", con un token propio como
recompensa y un sistema de escudos/multiplicadores pagados con ese token.

Se descartó por:

- Estructuralmente idéntico a Fomo3D (Ethereum, 2018), el ejemplo más
  repetido y criticado de diseño de adicción psicológica alrededor de
  dinero en cripto — justo lo opuesto a "relevante", que era el objetivo
  del pivot.
- Bug real: el token de recompensa se acuñaba en cada aporte sin condición,
  así que aportar + reclamar reembolso en una ronda fallida generaba tokens
  gratis sin arriesgar nada.
- El contrato sólo podía inicializarse una vez — no había forma real de
  tener "rondas" repetidas, que era la premisa central del diseño.
- Usaba `transfer()` + `require_auth()` en vez de `approve()` +
  `transfer_from()` real, sin cumplir literalmente la Mecánica 1 de la
  tarea.

## 2026-12-07 — Se descarta "CampanaUtilidad" (compra colectiva + hitos)

Segundo concepto: combinar compra colectiva por volumen, financiamiento por
hitos y reembolso condicional en un solo contrato.

Se descartó por un bug más grave que el anterior: `liberar_hito` y
`cancelar_campana` sólo exigían `require_auth()` de *quien llamaba*, sin
verificar que fuera el organizador — cualquier tercero podía cancelar una
campaña ajena en cualquier momento (DoS total, sin reversa posible) o
cobrarse tokens de "validador" sin haber aportado ni organizado nada.
Además reincidía en el mismo gap de `approve`+`transfer_from` y en el mismo
minteo sin condición del diseño anterior.

## 2026-12-07 — Diseño final: "La Vaca"

Se mantiene la columna vertebral honesta (meta + fecha límite + reparto
condicional) de los dos intentos anteriores, pero:

- Reparto fijo entre beneficiarios conocidos desde el inicio, no
  winner-takes-all.
- `approve()` + `transfer_from()` reales sobre el token SEP-41 de USDC.
- El token de reconocimiento ($VACA) sólo se acuña una vez, dentro de
  `liquidar()`, y sólo si la campaña tuvo éxito — no hay forma de
  farmearlo aportando y pidiendo reembolso.
- `inicializar` exige `admin.require_auth()`; no existe ninguna función
  que permita a un tercero cancelar o redirigir fondos.

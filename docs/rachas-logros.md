# Rachas y logros

Motivo para volver semana a semana, armado sólo con hechos que la app ya registra. Sin azar, sin cajas sorpresa, sin premios ni puntos extra.

## Racha
- **Qué cuenta:** semanas (lunes a domingo, hora de Argentina) con al menos una partida **completa** del club (misma regla que ranking y MVP).
- **Racha del club** (la que se muestra primero) y **tu racha** con ese club.
- **Una semana sin jugar no la corta; dos seguidas, sí.** El número cuenta semanas jugadas dentro de la cadena.
- Se muestra desde 2 semanas. El aviso "sigue si juegan antes del …" aparece sólo en la última semana posible. Sin push nuevos.
- No se guarda: `private.racha_club(liga)` la calcula leyendo `liga_partidas` + `puntuacion_partidas`.

## Logros (8)
| id | Nombre | Regla |
|---|---|---|
| `primera_mesa` | Primera mesa | Primera partida completa |
| `primera_victoria` | Primera victoria | 1° con 3+ jugadores |
| `tres_al_hilo` | Tres al hilo | 3 victorias seguidas entre tus partidas de 3+ jugadores |
| `mesa_grande` | Mesa grande | 1° con 7+ jugadores |
| `noche_larga` | Noche larga | Partida completa de 3 h o más (reloj de la sala) |
| `revancha` | Revancha | En una partida de club de 3+, terminás arriba de un socio con cuenta que te superó en sus 3 partidas de club anteriores juntos. No se guarda el rival |
| `diez_noches` | Diez noches | 10 partidas completas con el mismo club (una vez por club) |
| `racha_4` | Racha de 4 | Tu racha con el club llega a 4 (una vez por club) |

Con 2 jugadores no se cuentan victorias (evita sumarlas con dos celulares).

## Datos
- Migración `20261230120000_rachas_logros.sql` (idempotente).
- `private.logros_jugador`: RLS sin políticas, sólo RPC; se borra con la cuenta (`on delete cascade`) o con el club.
- Se otorgan con *constraint triggers* diferidos sobre `puntuacion_partidas` y `liga_partidas`: corren al final de la transacción que cierra la partida y nunca la bloquean (errores → `warning`). No se tocó `accion_mesa`.
- La migración hace un backfill en orden cronológico: las partidas viejas dan sus logros con la fecha real.
- RPC: `mis_logros()`; `detalle_liga` suma `racha`; `recap_partida` suma `logros_nuevos` (míos, de esa partida) y `racha`.

## Pantallas
- **Recap:** logro de esta partida + línea de racha + vibración `logro` (sólo si la partida terminó hace menos de 12 h).
- **Tarjeta para compartir (Plus):** "Mi logro de la noche".
- **ResumenClub** (inicio y Clubes): línea de racha.
- **Club:** sección "Racha".
- **Mi puntuación:** sección "Logros" (gratis) con criterio y progreso a la vista.

Tests: `tests/logros-sql.cjs`, `tests/logros-ui.cjs`, flujo real vía `accion_mesa` en `tests/push-sql.cjs`.

# Blindly 1.42 (versionCode 42) — arreglo de la carga de clubes

Rama `release/1.42`. Perfil EAS `production-candidate` (entorno EAS "preview"). Reemplaza a la 1.41, que se aprobó en prueba cerrada pero no pasó a producción.

## Qué incluye
- **"Tus clubes" ya no queda en "Cargando…"** al abrir la app desde cero (PR #13). React Compiler descartaba la dependencia que vuelve a pedir los clubes cuando llega la sesión; también fallaban "Reintentar" y la recarga en vivo. Test: `tests/clubes-carga.cjs`.
- Todo lo de la 1.41: rachas, logros y vibración al llegar el turno (`docs/release-v41-1.41.md`).
- Sin migraciones nuevas ni cambios de dependencias, RevenueCat, AdMob o reglas de anuncios.

## Notas para Google Play
Incluyen lo de la 1.41 porque producción pasa directo de la 1.40 a la 1.42.

es-419:
```
• Tus clubes cargan bien apenas abrís la app.
• Rachas del club: cuántas semanas seguidas vienen jugando.
• Logros por lo que pasa en la mesa: primera victoria, mesa grande, noche larga y más.
• El celular vibra suave cuando te toca jugar (fichas virtuales).
```
en-US:
```
• Your clubs now load properly as soon as you open the app.
• Club streaks: how many weeks in a row your group has played.
• Achievements for what happens at the table: first win, full table, long night and more.
• Your phone vibrates softly when it's your turn (virtual chips).
```
pt-BR:
```
• Seus clubes agora carregam corretamente ao abrir o app.
• Sequências do clube: quantas semanas seguidas vocês jogaram.
• Conquistas pelo que acontece na mesa: primeira vitória, mesa cheia, noite longa e mais.
• O celular vibra de leve quando é a sua vez (fichas virtuais).
```

## Checklist
1. PR de esta rama en verde y mergeado a `main`.
2. Build desde un clon limpio de `main` con versionCode 42 (commit sólo de build con `autoIncrement`). Validar el AAB como en la 1.41: versión, App ID y unidad de AdMob, sin permiso `AD_ID`, 16 KB.
3. Prueba cerrada e instalación desde Play en el A32: abrir la app varias veces desde cero y ver que "Tus clubes" y Ligas carguen; revisar "Logros" y la pantalla del club.
4. Producción: sólo con autorización del titular.

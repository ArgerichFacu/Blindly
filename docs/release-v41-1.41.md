# Blindly 1.41 (versionCode 41) — rachas, logros y aviso de turno

Rama `release/1.41`. Perfil EAS `production-candidate` (entorno EAS "preview").

## Qué incluye
- **Rachas y logros** (PR #11): racha semanal del club y tuya (una semana sin jugar no la corta), 8 logros basados sólo en resultados reales, sin azar ni puntos. Se ven en el recap, la tarjeta para compartir (Plus), el resumen del club, la pantalla del club y "Mi puntuación". Detalle en `docs/rachas-logros.md`.
  - La migración `20261230120000_rachas_logros.sql` ya está aplicada en producción (se aplicó al mergear #11, con backfill de partidas viejas). La 1.40 la ignora sin problemas.
- **Vibración al llegar el turno** (PR #10): con fichas virtuales, el celular vibra suave una vez cuando te toca actuar. Respeta el switch de vibraciones.
- Sin cambios de dependencias, RevenueCat, AdMob ni reglas de anuncios.

## Notas para Google Play
es-419:
```
• Rachas del club: cuántas semanas seguidas vienen jugando.
• Logros por lo que pasa en la mesa: primera victoria, mesa grande, noche larga y más.
• El celular vibra suave cuando te toca jugar (fichas virtuales).
```
en-US:
```
• Club streaks: how many weeks in a row your group has played.
• Achievements for what happens at the table: first win, full table, long night and more.
• Your phone vibrates softly when it's your turn (virtual chips).
```
pt-BR:
```
• Sequências do clube: quantas semanas seguidas vocês jogaram.
• Conquistas pelo que acontece na mesa: primeira vitória, mesa cheia, noite longa e mais.
• O celular vibra de leve quando é a sua vez (fichas virtuais).
```

## Checklist
1. PR de esta rama en verde y mergeado a `main` (sin migraciones nuevas).
2. Build desde un clon limpio de `main` con versionCode 41 (commit sólo de build con `autoIncrement`). Validar el AAB: versionName 1.41, versionCode 41, App ID de AdMob `ca-app-pub-1093561603360160~1719264904` en el manifiesto, unidad `ca-app-pub-1093561603360160/5619640600` en el bundle JS, sin permiso `AD_ID`, 16 KB.
3. Prueba cerrada en Play Console (con autorización) e instalación desde Play en el A32: sala con fichas virtuales (vibra al llegar el turno), recap con logro/racha, club con sección "Racha", "Mi puntuación" con "Logros".
4. Producción: sólo con autorización del titular.

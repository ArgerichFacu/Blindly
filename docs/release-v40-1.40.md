# Blindly 1.40 (versionCode 40) — rediseño "Marcador"

Rama `release/1.40`. Perfil EAS `production-candidate` (entorno EAS "preview").

## Qué incluye
- **Rediseño visual "Marcador"** (PR #7): logo `blindly:`, tipografía Barlow, colores por tokens en 4 temas (Violeta sólo con Plus), superficies planas, botones con jerarquía, reloj grande en la mesa, fichas "1K", nombres de calle traducidos. Manual en `docs/brand/BRAND.md`; validación en `docs/brand/revision-fase5.md`.
- **Accesibilidad:** 100 combinaciones de color con contraste AA, texto mínimo de 12 px, zonas táctiles de 48 dp.
- **Interruptores y reparto** (PR #8): los interruptores apagados se distinguen en todos los temas; el reparto por jugador oculta las fichas en cero.
- **Dependencias:** parches de Expo SDK 57 (expo 57.0.34) y `cross-spawn` 7.1.2.
- Sin cambios en Supabase (sin migraciones), RevenueCat, AdMob ni en la lógica de las salas. Mismas reglas de anuncios que la 1.39.

## Notas para Google Play
es-419:
```
• Nuevo diseño: más claro, más legible y con el reloj de ciegas bien grande.
• Mejor contraste y botones más fáciles de tocar.
• Correcciones y mejoras de estabilidad.
```
en-US:
```
• New look: cleaner, easier to read, with a big blinds clock.
• Better contrast and easier-to-tap buttons.
• Fixes and stability improvements.
```
pt-BR:
```
• Novo visual: mais limpo, mais legível e com o relógio de blinds bem grande.
• Melhor contraste e botões mais fáceis de tocar.
• Correções e melhorias de estabilidade.
```

## Ficha de la tienda (subir junto con la 1.40)
Desde `store/salida/` (ver `store/README.md`): `icono-512.png` → ícono; `<idioma>/feature-1024x500.png` → gráfico de funciones; `<idioma>/01-reloj.png … 07-manos.png` → capturas de teléfono, en ese orden, para es-419, en-US y pt-BR.

## Checklist
1. PR de esta rama en verde y mergeado a `main` (sin migraciones).
2. Build desde un clon limpio de `main` con versionCode 40 (commit sólo de build con `autoIncrement`). Validar el AAB: versionName 1.40, versionCode 40, App ID de AdMob `ca-app-pub-1093561603360160~1719264904` en el manifiesto, unidad `ca-app-pub-1093561603360160/5619640600` en el bundle JS, sin permiso `AD_ID`, 16 KB.
3. Prueba cerrada en Play Console (con autorización) e instalación desde Play en el A32: navegar Home, Config, Ligas, Perfil y una sala con dos jugadores.
4. Producción y ficha de la tienda nueva: sólo con autorización del titular.

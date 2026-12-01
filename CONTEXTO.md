# Contexto para retomar la conversación — Dunas de Sal

Fecha: 2026-12-01. Rama `main` sincronizada con `origin/main` (árbol limpio salvo los cambios indicados abajo).

## Por dónde empezar

1. Leer `AGENTS.md`: reglas del repo, estado canónico y preferencias del usuario.
2. Leer `DESIGN.md`: plan y decisiones de diseño confirmadas (algunos apartados están desactualizados; manda `AGENTS.md`).
3. Comandos: `npm test` (node:test, sin dependencias), `npm run dev` (http://localhost:8000), `npm run assets` (regenera PNG; **pregunta antes** si hay sprites modificados a mano).
4. **Siempre preguntar antes de commit/push** y antes de tocar cualquier asset modificado. No dar por sentada una autorización anterior.

## Estado reciente

- `cfbb318` — arcos de salida/meta dibujados después del coche.
- `b2dba35` — botón REINICIAR ETAPA en la pausa; todas las etapas pregeneradas (`run.stageSeeds` + `stageWorlds`); capa duplicada del coche; poblados nuevos.
- `b5c9adf` — capa intermedia del coche muy oscura (`brightness(0.15)`, alpha 0,75).
- `ae4da85` — poblados de 96×96 (casas 3×2 y 2×2 tiles), 7 por etapa, sólidos, fuera de pista, junto a salida y meta.
- `2ff66db`, `c26c106` — sprites actualizados por el usuario (`terrain.png`, `villages.png`, `objects.png`). Ya están guardados; no volver a regenerarlos.
- `47b79c6` (12-01): los objetos se dibujan a **16 px** (atlas intacto) y el radio de recogida de pickups sube a **24 px**.
- `9ac45d9`: trazado aleatorio de verdad y **modo dev** con `D` desde pausa/menú: mapa completo, panel de datos, recargar recursos, teletransporte y nueva semilla.
- Cambio actual (12-01): trazado **orgánico** (waypoints a 28–70 tiles, giro suave de 0,18 rad/tile + repulsión, 675–878 tiles); los poblados buscan 16 direcciones × radios 6–30 tiles para no tapar banderas de checkpoint, y los obstáculos evitan todos los CP. `sw.js` usa `CACHE = 'dunas-de-sal-v57'`.

## Decisiones confirmadas en la conversación

- Pausa: `REINICIAR ETAPA` conserva la semilla de la etapa actual.
- Todas las etapas se generan al empezar el rally, incluida la primera; al continuar se reconstruyen desde `run.stageSeeds`.
- Render del coche: sombra → 3 px → capa oscura → 3 px → coche principal; el mapa queda fijo.
- Poblados: sprite `assets/sprites/villages.png` editable a mano; cada poblado crea un obstáculo sólido tipo `village`.
- `OBJECT_CELL = 32` es solo el tamaño de celda del atlas; `OBJECT_DRAW_SIZE = 16` es el tamaño en pantalla.
- `PICKUP_RADIUS = TILE * 1.5` (24 px) para barriles de gasolina y chatarra de reparación.
- Las rutas son orgánicas: `generatePath` parte de un borde al azar, sigue waypoints con giro máximo de 0,18 rad/tile y repulsión de tramos previos; `world.path` se expone para tests y depuración. Las banderas de checkpoint nunca se solapan con obstáculos ni poblados.
- Modo dev: `D` abre el menú solo desde pausa o menú principal (durante la etapa D sigue girando). Incluye mapa completo (`src/devmap.js`), panel de datos, recarga de recursos, teletransporte al CP/meta y nueva semilla de etapa.

## Trampas conocidas

- `objects.png`, `props.png` y `terrain.png` están modificados a mano. El generador imprime `OMITIDO (modificado a mano)` y no los sobrescribe; **nunca** usar `--force` sin confirmación explícita en el momento.
- Cambiar el app shell (`index.html`, `src/*.js`, assets) exige subir `CACHE` en `sw.js` y actualizar el service worker en el navegador.
- Los módulos de DOM/WebAudio no tienen tests unitarios: verificar en navegador con `npm run dev`.
- La documentación original en `DESIGN.md` sobre controles táctiles y giro de pista está obsoleta; `AGENTS.md` refleja el comportamiento real (teclado + tres botones táctiles, mapa fijo).

# Continuar desde el taller y aviso al empezar partida — diseño

Fecha: 2026-12-04. Cambio pequeño: dos mejoras de continuidad en el flujo de partida.

## Intención

1. Si el jugador recarga la app mientras está en el taller (o sale al menú desde él), «CONTINUAR PARTIDA» debe reabrir el taller en lugar de saltar directamente a la etapa siguiente.
2. Al pulsar «NUEVA PARTIDA» con una partida aún activa, avisar de que la anterior se va a sobreescribir, con opción de cancelar.

## Objetivos

- El taller se reabre con los mismos datos: etapa recién terminada, tiempo, combustible/desgaste (incluidas las compras ya hechas), créditos, kits y clasificaciones.
- No se reparten premios dos veces al recargar; los premios ya quedaron guardados en `run` antes de abrir el taller.
- El aviso aparece **al pulsar «NUEVA PARTIDA» en el menú**, antes de elegir ruta y coche (opción A acordada). Cancelar vuelve al menú sin tocar nada.

## No objetivos / anti-objetivos

- No cambiar la economía, los rivales ni el cálculo de tiempos.
- No crear stores nuevos ni subir la versión de IndexedDB (sigue en v4).
- No convertir el aviso en un borrado explícito: la partida anterior se retira igual que hoy (`retireActiveRuns()`).
- No añadir dependencias.

## Restricciones

- JavaScript vanilla, UI en DOM sobre canvas, español, patrón `render()` + `data-action` en `src/ui.js`.
- `main.js` y `ui.js` no tienen tests unitarios; se verifican en navegador con `npm run dev`. `npm test` debe seguir pasando.
- Convención del repo: actualizar `DESIGN.md` en el mismo cambio.

## Enfoques considerados

### Reabrir el taller
1. **Elegido — flag `run.pendingWorkshop` + reconstrucción determinista.** `onStageEnd()` marca la partida antes del `saveRun()` de la rama ganada. `continueRun()` detecta el flag y, en vez de llamar a `resumePlan()`, restaura mundo/etapa/vehículo/cámara desde el `stageState` guardado y muestra el taller. «SIGUIENTE ETAPA» (`advanceStage()`) sigue avanzando el índice y limpiando el flag. Las tablas se recalculan desde datos ya persistidos, así que no hay premios duplicados ni snapshots que se desincronicen.
2. Guardar en `run` una foto completa de `stageResults`/`standings`. Más directo de mostrar, pero duplica información que ya es reproducible y puede quedar obsoleta si cambia el cálculo de rivales.
3. Dejar que `resumePlan()` avance y mostrar el taller después. Obliga a deshacer el avance del índice o a mostrar el número de etapa equivocado; frágil.

### Aviso de nueva partida
1. **Elegido — `ui.showConfirm()` pequeño y reutilizable.** Mismo patrón que el resto de la UI: título, mensaje, botones CONFIRMAR / VOLVER con `data-action`. El handler `onNew` del menú comprueba `getActiveRun()`; si hay partida activa, muestra el diálogo; si no, entra directo al selector de ruta. `startNewRun()` queda intacto.
2. `window.confirm()` nativo: rompe el estilo pixel-art y puede bloquearse en contextos embebidos.
3. Diálogo especializado dentro de `showMenu()`: menos código pero acoplado a una sola pantalla.

## Decisiones de implementación

- `run.pendingWorkshop = true` se fija en `onStageEnd()` antes del `saveRun()` de la rama «ganada y no final»; se limpia en `advanceStage()` antes de su `saveRun()`.
- `continueRun()` lee primero el `run` activo y su `stageState`. Si `run.pendingWorkshop` y existe `saved`, entra en la rama de taller: restaura `world = stageWorlds[run.stageIndex]`, `stage = createStage(run.stageIndex + 1, run.routeLength, saved)`, `vehicle` y `camera` desde el guardado, marca los CP pasados, pone `mode = 'workshop'`, desactiva el audio y llama a `showWorkshopScreen(...)`. **No** avanza `run.stageIndex` ni llama a `resumePlan()`.
- Reconstrucción de tablas (idéntica a la que ya usa `onStageEnd()`):
  - `rivalsStage = stageTimes(run.stageSeeds[run.stageIndex], run.stageIndex)` (equivalente a `stageTimes(world.seed, ...)` porque `world.seed` es esa semilla).
  - `stageResults = [...rivalsStage, { name: 'TÚ', timeMs: Math.round(saved.elapsed * 1000), isPlayer: true }].sort((a, b) => a.timeMs - b.timeMs)`.
  - `standings = buildStandings(run.totalTimeMs)` (usa `rivalTotals` ya acumulado).
- Si no hay `saved` aunque haya flag, se cae al flujo actual (`resumePlan()`), para no mostrar un taller con datos falsos.
- `showWorkshopScreen()` no cambia: sigue usando `lastResults` para los re-renderizados tras comprar.
- `advanceStage()` conserva su cuerpo salvo la limpieza del flag; usa `stage.fuel`/`stage.wear` restaurados con `fresh: true`, igual que antes.
- `ui.showConfirm({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel })` usa `bind()`/`render()`; el botón de cancelar se etiqueta «VOLVER» para reutilizar la clase `.secondary` que ya aplica `render()`.
- `showMenu()` pasa como `onNew` un handler asíncrono que comprueba `getActiveRun()`. El flag `hasSave` calculado para el menú se reutiliza.
- Salir al menú desde el taller y pulsar «Continuar» también reabre el taller (acordado), porque el flag vive en `run` y se persiste.

## Verificación

- `npm test` sin regresiones.
- En navegador (`npm run dev`): ganar una etapa, recargar en el taller, «CONTINUAR PARTIDA» → vuelve el taller con créditos y tablas; comprar, pulsar «SIGUIENTE ETAPA» → etapa nueva sin premios duplicados; menú → «NUEVA PARTIDA» con partida activa → aviso; VOLVER no cambia nada; CONFIRMAR entra al selector de ruta.
- Repetir con salida al menú desde el taller en vez de recarga.

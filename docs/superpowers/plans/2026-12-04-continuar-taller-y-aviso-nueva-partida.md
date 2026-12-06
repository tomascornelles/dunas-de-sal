# Continuar desde el taller y aviso al empezar partida — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al recargar (o volver al menú) desde el taller, «CONTINUAR PARTIDA» reabre el taller; al pulsar «NUEVA PARTIDA» con una partida activa aparece un aviso antes de sobreescribirla.

**Architecture:** Se añade un módulo puro (`src/workshop-data.js`) que reconstruye de forma determinista las tablas del taller desde los datos ya guardados en `run` y el `stageState`. `run.pendingWorkshop` marca que la etapa terminada está esperando al taller; `continueRun()` usa esa marca para restaurar el estado en vez de avanzar con `resumePlan()`. La UI añade un diálogo `showConfirm()` genérico con el patrón existente de `render()`/`data-action`.

**Tech Stack:** JavaScript vanilla, `node:test`, DOM/Canvas 2D, IndexedDB, PWA con service worker.

**Spec:** `docs/superpowers/specs/2026-12-04-continuar-taller-y-aviso-nueva-partida-design.md`

## Global Constraints

- Sin dependencias de producción ni de test; `npm test` usa `node:test`.
- IndexedDB sigue en versión 4 (`DB_VERSION = 4`); no crear Stores nuevos.
- Todo el texto de UI en español; botones con `data-action`, estilo `.panel`, `.secondary` para «VOLVER».
- Al tocar `src/*.js` hay que añadir cualquier archivo nuevo a `SHELL` y subir `CACHE` en `sw.js` (hoy `dunas-de-sal-v71`).
- Actualizar `DESIGN.md` en el mismo cambio.
- **No hacer commit ni push sin preguntar explícitamente al usuario en ese momento** (preferencia del repo). Los pasos de commit del plan se omiten por esta restricción.

## Review Focus

- **Recarga en el taller con compras ya hechas:** debe reabrir con créditos/kits y niveles guardados, sin volver a repartir premios. Cubierto por el test de reconstrucción determinista (Task 1) y la comprobación en navegador (Task 4).
- **Flag `pendingWorkshop` sin `stageState`:** no debe mostrarse un taller con datos inventados; debe caerse al flujo actual de `resumePlan()`. Cubierto por el test de `shouldRestoreWorkshop` (Task 1).
- **«SIGUIENTE ETAPA» después de restaurar:** debe limpiar el flag y avanzar exactamente una etapa con `fresh: true`; una recarga posterior ya no debe abrir el taller. Cubierto por la comprobación en navegador (Task 4).
- **«NUEVA PARTIDA» sin partida activa:** debe entrar directo al selector de ruta, sin diálogo. Cubierto por la comprobación en navegador (Task 4).
- **Cancelar el aviso:** «VOLVER» no debe retirar la partida ni cambiar de pantalla; «CONFIRMAR» sí entra al selector. Cubierto por la comprobación en navegador (Task 4).
- **Última etapa ganada:** no debe quedar flag de taller (la pantalla es «RUTA COMPLETADA»). Cubierto por revisión de la rama en Task 3 y comprobación en navegador (Task 4).

---

### Task 1: Datos del taller reconstruibles y testables

**Files:**
- Create: `src/workshop-data.js`
- Test: `tests/workshop-data.test.js`

**Interfaces:**
- Consumes: `stageTimes(seedBase, stageIndex)` y `RIVALS` de `src/rivals.js`; la forma de `run` (`stageSeeds`, `totalTimeMs`, `rivalTotals`, `credits`, `kits`) y del `stageState` (`elapsed`, `fuel`, `wear`, `checkpointIndex`).
- Produces: `buildWorkshopResults(run, stageIndex, elapsed) -> { stageResults, standings }`, `buildStandings(run, playerTimeMs = run.totalTimeMs) -> Array<{name, timeMs, isPlayer}>`, `shouldRestoreWorkshop(run, saved) -> boolean`.

- [ ] **Step 1: Write the failing tests**

`tests/workshop-data.test.js` (usa `node:test` + `node:assert/strict`, como el resto de la suite):

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { stageTimes, RIVALS } from '../src/rivals.js';
import { buildWorkshopResults, buildStandings, shouldRestoreWorkshop } from '../src/workshop-data.js';

const makeRun = () => ({
  stageSeeds: [111, 222],
  totalTimeMs: 300000,
  rivalTotals: Object.fromEntries(RIVALS.map((rival, i) => [rival.id, 280000 + i * 1000])),
  credits: 50,
  kits: { fuel: 1, repair: 2 },
});

test('buildWorkshopResults reconstruye la etapa con tiempos deterministas y al jugador ordenado', () => {
  const run = makeRun();
  const { stageResults } = buildWorkshopResults(run, 1, 62.5);
  const rivals = stageTimes(run.stageSeeds[1], 1);
  assert.equal(stageResults.length, rivals.length + 1);
  assert.deepEqual(
    stageResults.filter((row) => !row.isPlayer).map((row) => row.timeMs),
    rivals.map((row) => row.timeMs),
  );
  const player = stageResults.find((row) => row.isPlayer);
  assert.equal(player.name, 'TÚ');
  assert.equal(player.timeMs, 62500);
  const times = stageResults.map((row) => row.timeMs);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('buildWorkshopResults usa el tiempo total acumulado para la clasificación general', () => {
  const run = makeRun();
  const { standings } = buildWorkshopResults(run, 1, 10);
  const player = standings.find((row) => row.isPlayer);
  assert.equal(player.timeMs, run.totalTimeMs);
  const times = standings.map((row) => row.timeMs);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('buildStandings respeta un tiempo explícito para la pantalla final', () => {
  const standings = buildStandings(makeRun(), 123456);
  assert.equal(standings.find((row) => row.isPlayer).timeMs, 123456);
});

test('shouldRestoreWorkshop exige flag y estado guardado', () => {
  const run = makeRun();
  assert.equal(shouldRestoreWorkshop({ ...run, pendingWorkshop: true }, { elapsed: 10 }), true);
  assert.equal(shouldRestoreWorkshop({ ...run, pendingWorkshop: true }, null), false);
  assert.equal(shouldRestoreWorkshop(run, { elapsed: 10 }), false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL al importar `../src/workshop-data.js` (módulo no encontrado).

- [ ] **Step 3: Implement `src/workshop-data.js`**

Escribir los tres exports con las firmas del bloque Interfaces. `buildWorkshopResults` calcula `stageTimes(run.stageSeeds[stageIndex], stageIndex)`, añade `{ name: 'TÚ', timeMs: Math.round(elapsed * 1000), isPlayer: true }` y ordena por `timeMs`. `buildStandings` hace lo mismo con `run.rivalTotals` y el tiempo del jugador (por defecto `run.totalTimeMs`). `shouldRestoreWorkshop` devuelve `Boolean(run?.pendingWorkshop && saved)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (toda la suite, sin regresiones).

### Task 2: Diálogo de confirmación en la UI

**Files:**
- Modify: `src/ui.js` (añadir `showConfirm` después de `showMenu`, cerca de la línea 63)

**Interfaces:**
- Consumes: `bind()` y `render()` privados de `src/ui.js`; `render()` ya añade `.secondary` a todo botón cuyo texto sea exactamente «VOLVER».
- Produces: `showConfirm({ title, message, confirmLabel = 'CONFIRMAR', cancelLabel = 'VOLVER', onConfirm, onCancel })`.

- [ ] **Step 1: Add the export**

`showConfirm` llama a `bind({ confirm: onConfirm, cancel: onCancel })` y a `render` con:
- `<h1>${title}</h1>`
- `<p>${message}</p>` (el mensaje lo pasa `main.js`, sin HTML)
- `<button data-action="confirm">${confirmLabel}</button>`
- `<button data-action="cancel">${cancelLabel}</button>`

No añadir estilos nuevos: reutiliza `.panel`, `h1`, `p` y `button.secondary`.

- [ ] **Step 2: Verify manually**

Run: `npm run dev` y abrir `http://localhost:8000`.
Expected: la app carga sin errores de consola (el diálogo aún no se llama; se conecta en Task 3).

### Task 3: Integración en `main.js` y service worker

**Files:**
- Modify: `src/main.js` (imports líneas 1-20; `buildStandings` 298-307; `showMenu` 159-186; `showWorkshopScreen` 309-330; `onStageEnd` 347-411; `advanceStage` 413-418; `continueRun` 219-245)
- Modify: `sw.js` (línea 1 y `SHELL` líneas 3-27)

**Interfaces:**
- Consumes: `buildWorkshopResults`, `buildStandings`, `shouldRestoreWorkshop` de Task 1; `ui.showConfirm` de Task 2; `createStage`, `resumePlan`, `createVehicle`, `createCamera`, `getStageState`, `saveRun`.
- Produces: `run.pendingWorkshop` (boolean persistido en `runs`); `continueRun()` abre el taller cuando procede.

- [ ] **Step 1: Update imports y quitar el `buildStandings` local**

Importar `buildWorkshopResults, buildStandings, shouldRestoreWorkshop` de `./workshop-data.js`. Importar `stageTimes` ya no es necesario en `main.js`. Borrar la función local `buildStandings` (líneas 298-307) y usar la importada en `ui.showRunComplete`.

- [ ] **Step 2: Marcar el taller pendiente en `onStageEnd()`**

En la rama «ganada y no final» (alrededor de la línea 391):
- Calcular `const { stageResults, standings } = buildWorkshopResults(run, run.stageIndex, stage.elapsed);` antes de sumar `earned`.
- Obtener `position` de `stageResults.findIndex((row) => row.isPlayer) + 1` para el `bonus` existente (sin cambiar la fórmula).
- Tras `run.credits += earned`, fijar `run.pendingWorkshop = true` antes de `await saveRun(run)`.
- Llamar `showWorkshopScreen(stageResults, standings)`.
- La rama de última etapa (`run.status = 'complete'`) no debe fijar el flag.

- [ ] **Step 3: Limpiar el flag al avanzar**

En `advanceStage()` (línea 413), antes de `await saveRun(run)`, añadir `run.pendingWorkshop = false;`. El resto del cuerpo queda igual.

- [ ] **Step 4: Restaurar el taller en `continueRun()`**

Tras cargar `run`, normalizar campos, leer `saved = await getStageState(run.id, run.stageIndex)` y rellenar `run.stageSeeds` (sin cambios), y tras `buildStageWorlds()`, insertar esta rama **antes** de `const plan = resumePlan(run, saved)`:

```js
if (shouldRestoreWorkshop(run, saved)) {
  world = stageWorlds[run.stageIndex];
  stage = createStage(run.stageIndex + 1, run.routeLength, saved);
  vehicle = createVehicle(run.carId, saved.angle ?? world.startAngle);
  vehicle.x = saved.x;
  vehicle.y = saved.y;
  vehicle.speed = 0;
  world.checkpoints.forEach((checkpoint, i) => {
    checkpoint.passed = Boolean(saved.checkpoints?.[i]);
  });
  camera = createCamera(world);
  mode = 'workshop';
  paused = false;
  stageResolved = true;
  input.clear();
  ui.hide();
  audio.setActive(false);
  const { stageResults, standings } = buildWorkshopResults(run, run.stageIndex, saved.elapsed);
  showWorkshopScreen(stageResults, standings);
  return;
}
```

No avanzar `run.stageIndex` aquí: lo hace `advanceStage()` cuando el jugador pulsa «SIGUIENTE ETAPA». Si no hay `saved`, seguir por `resumePlan()` como hoy.

- [ ] **Step 5: Aviso al empezar nueva partida**

En `showMenu()`, sustituir `onNew: showRouteSelection` por:

```js
onNew: async () => {
  if (hasSave) {
    ui.showConfirm({
      title: 'NUEVA PARTIDA',
      message: 'Hay una partida empezada. Al continuar se sobreescribirá la anterior.',
      confirmLabel: 'CONFIRMAR',
      cancelLabel: 'VOLVER',
      onConfirm: showRouteSelection,
      onCancel: showMenu,
    });
  } else {
    showRouteSelection();
  }
},
```

`startNewRun()` queda sin cambios (sigue llamando a `retireActiveRuns()`).

- [ ] **Step 6: Service worker**

En `sw.js`: subir `CACHE` de `dunas-de-sal-v71` a `dunas-de-sal-v72` y añadir `'./src/workshop-data.js'` a `SHELL` (junto a los otros `src/*.js`).

- [ ] **Step 7: Verify**

Run: `npm test` y `npm run dev`.
Expected: tests PASS; consola del navegador sin errores al cargar y al importar el módulo nuevo. La comprobación funcional completa se hace en Task 4.

### Task 4: Documentación y verificación en navegador

**Files:**
- Modify: `DESIGN.md` (§2 tabla de decisiones, §8 Flujo de partida, §12 Estado de las decisiones)

**Interfaces:**
- Consumes: comportamiento implementado en Tasks 1-3.
- Produces: documentación alineada con el código.

- [ ] **Step 1: Actualizar `DESIGN.md`**

En §2 añadir dos filas: «Continuidad del taller: recargar o volver al menú desde el taller reabre el taller al continuar» y «Nueva partida: aviso confirmable si ya hay partida activa». En §8, punto 4, sustituir la descripción de «recuperación automática al 100 %» por el flujo real del taller y añadir una nota sobre el aviso. En §12 añadir una línea con estas dos mejoras. No reabrir decisiones ya cerradas.

- [ ] **Step 2: Verificar los flujos en navegador**

Con `npm run dev` en `http://localhost:8000` (service worker actualizado a v72; si hay pestaña vieja abierta, cerrarla primero):
1. Partida nueva → ganar etapa 1 sin ser la última → taller con créditos/premios.
2. Recargar → «CONTINUAR PARTIDA» → vuelve el taller con la misma etapa, tiempos y créditos; comprobar que el premio no se duplicó.
3. Comprar en el taller → «SIGUIENTE ETAPA» → etapa 2 en marcha; recargar → «CONTINUAR PARTIDA» continúa la etapa 2, no reabre el taller.
4. Desde el taller, «MENÚ» → «CONTINUAR PARTIDA» → vuelve el taller.
5. En el menú con partida activa, «NUEVA PARTIDA» → aviso; «VOLVER» → sigue en el menú y la partida sigue activa; «NUEVA PARTIDA» → «CONFIRMAR» → selector de ruta.
6. Sin partida activa, «NUEVA PARTIDA» → selector de ruta directo.
7. Última etapa ganada → «RUTA COMPLETADA», sin taller.

Expected: todos los pasos above sin errores de consola.

- [ ] **Step 3: Run the full suite one last time**

Run: `npm test`
Expected: PASS.

- [ ] **Step 4: Pedir permiso antes de commitear**

No ejecutar `git add`/`git commit` sin confirmación explícita del usuario en este momento.

# Taller compacto y nombres de rivales — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reducir a una línea la información del taller entre etapas, integrar los kits en las barras, quitar títulos duplicados en las pestañas y usar nombres de rivales con inicial y apellido real (3 latinos, 4 ingleses, 2 árabes).

**Architecture:** Cambios solo de presentación en `ui.js` + CSS de `index.html`; la economía (`main.js`) sigue sumando créditos y bonos igual, solo dejan de mostrarse. Los `id` de rivales no cambian, así que `rivalTotals` de partidas guardadas sigue válido.

**Tech Stack:** JS vanilla, módulos ES, CSS en `index.html`, `node:test` sin dependencias.

**Spec:** Diseño aprobado en conversación (2026-12-04): taller en una fila con tiempo/puesto/créditos; sin línea de créditos ganados; kits dentro de las barras; pestañas sin `<h3>`; lista de rivales acordada.

## Global Constraints

- Sin dependencias de producción; UI en español; `npm test` debe pasar.
- No tocar PNG ni ejecutar `npm run assets -- --force`.
- Si cambia app shell (`index.html`, `src/*.js`), subir `CACHE` en `sw.js` (ahora `dunas-de-sal-v68` → `v69`).
- Actualizar `DESIGN.md` en el mismo cambio si cambia una decisión de diseño.

## Review Focus

- Partida guardada con rivales antiguos: los nombres nuevos deben mostrarse sin perder `rivalTotals` (ids estables).
- Re-render del taller tras comprar: `stageResults`/`standings` se conservan en `lastResults`, el puesto debe seguir calculándose.
- `position` cuando `stageResults` no tiene fila de jugador: no debe mostrarse `0º`.
- Última etapa: no hay taller, pero la clasificación final sí debe usar los nombres nuevos y conservar su título.
- Mobile (320 px): la franja de 3 datos y las barras con kits no deben desbordar.

---

### Task 1: Nombres de rivales

**Files:**
- Modify: `src/rivals.js:3-13`
- Test: `tests/rivals.test.js`

**Interfaces:**
- Produces: `RIVALS` con los mismos `id`/`skill` y los nombres acordados: `J. García`, `A. Smith`, `K. Haddad`, `M. Rodríguez`, `H. Hassan`, `D. Brown`, `R. Wilson`, `L. López`, `C. Taylor` (en ese orden).

- [ ] **Step 1: Añadir test que fija la lista de nombres y comprueba los ids**
  En `tests/rivals.test.js`, importar `RIVALS` (ya importado) y assert: `deepEqual(RIVALS.map(r => r.name), [...])` y `deepEqual(RIVALS.map(r => r.id), [...])` con los ids actuales (`arenero`, `viento-sur`, `k-rahal`, `duna-roja`, `m-ocampo`, `sal-polvo`, `tormenta`, `r-vidal`, `copiloto`).

- [ ] **Step 2: Ejecutar `node --test tests/rivals.test.js` y verificar que falla**
  Expected: FAIL en el `deepEqual` de nombres.

- [ ] **Step 3: Sustituir los `name` en `src/rivals.js` por la lista acordada**
  No tocar `id` ni `skill`.

- [ ] **Step 4: Ejecutar `node --test tests/rivals.test.js` y verificar que pasa**

- [ ] **Step 5: Commit** (`feat: nombres de rivales con inicial y apellido`)

### Task 2: Taller compacto (DOM + CSS)

**Files:**
- Modify: `src/ui.js:11-21,174-235`
- Modify: `index.html:344-383` (CSS del taller)
- Modify: `src/main.js:303-327,388-392`
- Test: `tests/ui.test.js`

**Interfaces:**
- Consumes: `stageResults` (filas con `isPlayer`), `credits`, `kits.fuel`, `kits.repair`.
- Produces: `showWorkshop(args)` sin `earned`/`bonus`; `showWorkshopScreen(stageResults, standings)` en `main.js`; `.meter-kits` en el DOM; `standingsTable(rows, title?)` con `title` opcional.

- [ ] **Step 1: Actualizar los tests de `tests/ui.test.js` a la nueva estructura**
  - Quitar `earned`/`bonus` del fixture; cambiar `kits` a `{ fuel: 2, repair: 1 }` y `'Arenero'` por `'J. García'`.
  - Sustituir el test de "créditos y kits propios" por uno que verifique: una sola `stat primary`, `188 cr`, `PUESTO`, `!CONTROLES`, `!KITS F/G`, `!cr ganados`, `!+12 por puesto`, dos `class="meter-kits"` con `<b>2</b>` y `<b>1</b>`, y `1º` (puesto del jugador en el fixture).
  - En el test de pestañas: `assert.ok(!html.includes('<h3>'))`.
  - El fixture ya tiene al jugador (`Tú`, 84000 ms) delante del rival (`J. García`, 90000 ms), así que el puesto esperado es `1º`.

- [ ] **Step 2: Ejecutar `node --test tests/ui.test.js` y verificar que falla**

- [ ] **Step 3: Implementar `src/ui.js`**
  - `standingsTable(rows, title)`: renderizar `<h3>` solo si `title` existe.
  - `standingsSection`: llamar `standingsTable(stageResults)` y `standingsTable(standings)` sin título.
  - `showWorkshop`: quitar `earned`/`bonus` del destructure; calcular `const position = Math.max(1, stageResults.findIndex(r => r.isPlayer) + 1)`; franja con tres `.stat` (TIEMPO con `clock`, PUESTO con `arrowUp` y `${position}º`, CRÉDITOS con `coin`); quitar `<p class="earned">`; quitar el `.stat` de KITS; añadir `<span class="meter-kits">${uiIcon('fuelKit')}<b>${kits.fuel}</b></span>` al final de la barra de combustible y el equivalente `repairKit`/`kits.repair` a la de desgaste.

- [ ] **Step 4: Implementar CSS en `index.html`**
  Eliminar `#ui .earned {...}`; añadir `.meter-kits { display: flex; align-items: center; gap: 2px; min-width: 46px; color: #E8C38A; }` y `.meter-kits b { font-weight: normal; }`. No redimensionar `.ui-icon` (su `background-position` depende de `UI_ICON_SCALE = 2`).

- [ ] **Step 5: Implementar `src/main.js`**
  `showWorkshopScreen(stageResults, standings)` (sin `earned`/`bonus`), quitar esas dos claves del objeto pasado a `ui.showWorkshop`, y actualizar la llamada en `onStageEnd` a `showWorkshopScreen(stageResults, buildStandings(run.totalTimeMs))`. Mantener `run.credits += earned` y `run.credits += bonus`.

- [ ] **Step 6: Ejecutar `node --test tests/ui.test.js` y verificar que pasa**

- [ ] **Step 7: Commit** (`feat: compactar el taller entre etapas`)

### Task 3: Documentación y service worker

**Files:**
- Modify: `DESIGN.md:205` (y §199 si menciona nombres)
- Modify: `sw.js:1`

**Interfaces:** Ninguna.

- [ ] **Step 1: Actualizar `DESIGN.md`**
  La frase de la franja pasa a: tres datos (tiempo, puesto y créditos), kits dentro de las barras, sin línea de créditos ganados y clasificaciones sin título repetido. Añadir que los rivales usan inicial + apellido (3 latinos, 4 ingleses, 2 árabes) con ids estables.

- [ ] **Step 2: Subir `CACHE` en `sw.js` de `dunas-de-sal-v68` a `dunas-de-sal-v69`**

- [ ] **Step 3: Ejecutar `npm test` completo y verificar que pasa**

- [ ] **Step 4: Verificación en navegador con `npm run dev`**: abrir el juego, completar una etapa (o usar el modo dev) y comprobar el taller en escritorio y a 320 px; confirmar que el puesto, los kits en las barras y las pestañas se ven bien y que no hay errores en consola.

- [ ] **Step 5: Commit** (`docs: actualizar taller y nombres de rivales; subir caché del service worker`)

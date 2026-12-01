# AGENTS.md — Dunas de Sal

## Estado del repo
- `CONTEXTO.md` resume el historial y las decisiones de la conversación para retomarla en otra sesión.
- PWA: fases 1 a 8 del plan implementadas. Sin trabajo pendiente acordado; los eventos aleatorios entre etapas se descartaron a propósito.
- Al probar cambios de versión de IndexedDB, cierra antes las pestañas antiguas: una conexión abierta bloquea la actualización y `open()` no responde.
- El canvas ocupa toda la ventana: `src/viewport.js` calcula la resolución interna como `innerWidth/escala × innerHeight/escala` (1x–4x, defecto 3x, guardada en `settings`). `world.js` y `render.js` usan `viewport.width/height`, no constantes.
- El vehículo se ancla en `(viewport.width/2, viewport.height*2/3)`. Ahora **rota el coche** (`ctx.rotate(vehicle.angle)`) y el mapa se dibuja fijo con `drawWorld(ctx, assets, world, camera)`. La sombra usa otra transformación: gira con el coche pero se desplaza 6 px hacia abajo **en pantalla**, con `ctx.filter = 'brightness(0)'`. Ya no hay agitación de cámara ni líneas de velocidad.
- El HUD ya no se dibuja en canvas: `src/hud.js` actualiza un overlay HTML (`#hud` en `index.html`) con CSS responsive. El panel LCD muestra velocidad (3 dígitos de 7 segmentos), tiempo (4 dígitos + `:`), combustible y desgaste como barras de 8 segmentos (`.bar-seg` con `on`). El roadbook solo muestra el siguiente objetivo mediante `getNextTarget`; como el mapa ya no gira, las flechas son absolutas (sin pasar `vehicle.angle`).
- `src/world.js` genera el mapa con `mulberry32`; `src/stage.js` gestiona recursos, pickups, CP en orden y fin de etapa; `src/roadbook.js` calcula distancias y flechas. `generatePath(rnd)` crea un trazado aleatorio desde un borde al azar con ocho rumbos y giros cada 12–50 tiles, evitando acercarse a tramos ya dibujados; devuelve 675–880 tiles con 20–40 giros y se expone como `world.path` para tests y depuración.
- El mapa es de **320 × 320 tiles**. El trazado es aleatorio (ver `generatePath`), con pista de **3 tiles de ancho** (`carve` radius 1), 24 tiles de margen sin pista en los cuatro bordes y 675–880 tiles de recorrido (2–3 min por etapa). Hay 14 pickups y ~1400 intentos de obstáculos por etapa. Los tiempos base de rivales están calibrados a ~85 s.
- Los sprites de objetos se recortan del atlas con `OBJECT_CELL = 32` pero se dibujan a `OBJECT_DRAW_SIZE = 16` (un tile). El radio de recogida de pickups es `PICKUP_RADIUS = TILE * 1.5` (24 px).
- La cámara **no se suaviza ni se limita al mapa**: `updateCamera` coloca al vehículo en `(ancho/2, alto*2/3)`. Fuera del mapa se ve el fondo oscuro del canvas.
- `src/particles.js` genera una nube de polvo detrás del vehículo; emite más partículas fuera del camino (se le pasa `!isOnRoad(...)` desde `main.js`).
- `src/main.js` es una máquina de estados (`menu`, `route`, `vehicle`, `playing`, `results`, `gameover`, `complete`, `records`). `src/ui.js` dibuja los menús en DOM sobre el canvas; `src/storage.js` encapsula IndexedDB.
- Guardado: base de datos **versión 4**. `runs` (partida activa con `carId`), `stageStates` (clave compuesta `[runId, stageIndex]`), `records` (mejor tiempo por `ruta-coche`), `settings` y `assets` (imágenes de coche con clave `car-<id>`). El store `vehicles` se eliminó en la migración a v4. Se guarda al iniciar etapa, cada 1 s, al terminar y al ocultar la pestaña.
- Los coches se leen de `assets/vehicles/`: `tools/list-vehicles.mjs` genera `manifest.json` con `{file, name}` y `npm run assets` lo actualiza. El nombre se sanea desde el archivo sin extensión (guiones/subrayados → espacio, mayúscula inicial por palabra); actualmente hay siete PNG reales del usuario. No hay editor de assets ni catálogo dinámico (`editor.js` y `catalog.js` se eliminaron).
- `ui.showCarSelector` y `ui.showGarage` reciben el mapa de imágenes y muestran miniaturas de 36×36. El input de archivo va oculto tras un botón estilizado (`data-action="upload"`) y `render()` añade la clase `secondary` a todo botón “VOLVER”. El garaje permite renombrar cualquier coche; los nombres se guardan en `settings.carNames` y `refreshCars()` los aplica.
- `loadFolderCars()` en `src/assets.js` carga el manifiesto y las imágenes; `refreshCars()` en `main.js` combina esos coches con los subidos desde la app (Blobs `car-<id>` en `assets`). `carIdFromName()` deriva el id. Coche dibujado a 36×36 apuntando arriba, `CAR_COLLISION_RADIUS = 9`.
- Velocidad: `CAR_STATS.maxSpeed = 189` px/s y `KMH_PER_PX = 1` → **189 km/h** en pista; fuera de pista `OFF_ROAD_DRAG = 1.8` reduce la velocidad.
- Todas las etapas se generan al iniciar el rally: `run.stageSeeds` tiene una semilla aleatoria por etapa (incluida la primera) y `stageWorlds` guarda los mundos ya creados. `buildStageWorlds()` los reconstruye al continuar. `createWorld(seed, stageIndex)` usa la semilla directamente; reintentar/continuar conserva la etapa. `world.startAngle` evita que el coche salga del revés.
- Poblados: `world.villages` (7 por etapa: salida, 5 intermedios y meta) se dibujan desde `assets/sprites/villages.png` (3 variantes de 96×96 con casas de 3x2 y 2x2 tiles). Cada poblado añade un obstáculo sólido tipo `village` y nunca se coloca sobre la pista. El PNG es editable a mano; el generador lo omite si está modificado.
- Audio en `src/audio.js`: WebAudio sintetizado (motor, golpe, pickup, CP, meta, derrota), sin archivos de sonido. Volumen y activación se guardan en `settings`. Partículas de polvo en `src/particles.js`.
- `P`/`Esc` pausa dentro de una etapa. `F` y `G` gastan kits de combustible/reparación durante la etapa.
- Modo dev: `D` abre `ui.showDev` solo desde la pausa o el menú principal (durante la etapa D es giro). `src/devmap.js` dibuja el mapa completo; opciones: panel de datos (semilla, coords, ángulo, velocidad, CP, en/decima pista, recursos, FPS), recargar recursos, teletransporte al CP/meta y nueva semilla de etapa. `D`/`Esc` vuelven desde el mapa.
- Economía (fase 8): los recursos **se arrastran** entre etapas; `startStage({...fresh:true})` reinicia solo posición/CP. Los créditos y kits viven en `run`. El taller se abre al ganar una etapa (excepto la última) y se re-renderiza tras cada compra. No hay recuperación automática al 100 %: ese comportamiento antiguo quedó eliminado.
- Rivales en `src/rivals.js`: 9 pilotos fijos, tiempos por etapa deterministas con `mulberry32(stageSeed(seedBase, stageIndex))`. **No se dibujan en pista**; solo salen en las tablas del taller y del resultado final. `run.rivalTotals` acumula sus tiempos; el puesto del jugador da `max(10, (11 − puesto) * 12)` créditos extra. `lastResults` conserva las tablas al re-renderizar el taller tras una compra.
- La densidad de obstáculos crece con `stageIndex`; el consumo no cambia entre etapas (decisión cerrada).
- `DESIGN.md` es el plan. No asumas que una mecánica o pantalla existe solo porque aparece ahí: verifica el filesystem.

## Comandos exactos
- `npm run assets` — regenera todos los PNG desde `tools/pixels.js`. Sin dependencias. Ejecútalo tras cualquier cambio en `src/palette.js` o `tools/pixels.js`; los PNG se versionan, pero se generan, no se editan a mano.
- `npm run dev` — servidor estático propio en `http://localhost:8000` (puerto vía `PORT`). Necesario porque el service worker no funciona desde `file://`.
- `npm test` — suite con `node:test`, sin dependencias. Cubre config, rng, formato, mundo/colisiones/cámara, etapa/recursos, roadbook, rivales, partículas, vehículo, storage (con `tests/helpers/mock-idb.js`), viewport, input y assets.
- No hay framework, bundler ni linter. Los módulos de DOM/WebAudio (`ui`, `audio`, `main`, `render`, `hud`) no tienen tests unitarios: se verifican en el navegador con `npm run dev`.
- Controles: ↑/W acelerar (en móvil es automático), ↓/S frenar, ←→/A D girar, P/Esc pausa, F/G kits. En móvil `#touch` tiene tres botones: cuadrado izquierdo `left`, ancho central `brake` y cuadrado derecho `right`; `src/input.js` los lee por `data-action`. La inversión del menú de pausa afecta al teclado, no a estos botones. `vehicle.steer` aplica rampa y `STEER_CURVE = 1.6`. Botón `#pause-button` en el HUD llama a `togglePause`.
- El HUD LCD está arriba a la izquierda (velocidad, combustible/desgaste, tiempo, meta); el antiguo panel izquierdo se eliminó. El roadbook usa 30 px. El radio de checkpoint es `TILE * 2` (8 tiles colindantes); de los 5 CP, tres están en pista y dos se generan en dunas fuera de ella (índices 1 y 3), con parche de terreno tipo duna y sin obstáculos cerca.
- El camino usa 16 tiles autoconectados (`ROAD_TILES` en `tools/pixels.js`, bits N/E/S/W) dibujados según los vecinos de `world.road`; el borde aparece solo hacia el lado sin pista y no hay líneas finas interiores. El atlas de terreno es de 384×16 (8 tiles base + 16 de pista). Hay arcos de salida/meta desde `props.png` (64×48, 2 ranuras `prop-*`), dibujados al doble de ancho (64 px) con `drawArches()` **después del coche**, para que el vehículo pase por debajo; la meta **no** lleva bandera de checkpoint. Sin muros. Tras cambiar sprites, `npm run assets`.
- Fuera de pista: `updateVehicle(..., offRoad=true)` aplica `OFF_ROAD_DRAG = 1.8`; `stage.js` suma `0.6 %/s` de desgaste y `particles.js` emite más polvo. En pista no hay penalización.
- La UI/HUD usan **VT323**, incluida en `assets/fonts/` (woff2 latino y latino-ext, licencia OFL) y declarada en `index.html`. Tamaño base 20 px e incrementos de 10 px (20, 30, 40). No se carga desde Google Fonts en runtime; los woff2 están en la lista de caché del service worker. `index.html` contiene el CSS del HUD y del garaje (`.garage-row`): si se reescribe, hay que conservarlo.
- El menú de pausa reutiliza `ui.showPause` y permite invertir giro (`invertSteer` en `settings`, aplicado con `input.setInverted`), audio, volumen y escala de píxel. `showPauseScreen()` en `main.js` re-renderiza el menú tras cada cambio. Escala y volumen usan controles pixelart (`.pixel-options.segmented` y `.pixel-slider`); al silenciar, el slider queda `disabled`.
- `audio.setActive(false)` se llama al pausar y al volver al menú; `true` al iniciar/reanudar etapa, para que el sonido no siga en segundo plano.
- Si cambias archivos del app shell (`index.html`, `src/*.js`, assets), sube `CACHE` en `sw.js` para que el service worker sirva la versión nueva.

## Antes de preguntar al usuario
- `DESIGN.md` §2 y §12 recogen las decisiones ya confirmadas (stack, assets, vista, mecánica, selector, guardado, título, récords). Léelas primero; no vuelvas a plantearlas como preguntas abiertas.

## Restricciones que no se deducen de los archivos
- Local-first: sin backend, cuentas ni nube. Persistencia únicamente en IndexedDB (aún por implementar).
- Sin dependencias de producción. No añadas motores ni librerías de imagen sin aprobación.
- La UI se ha asumido en español (supuesto corregible en `DESIGN.md` §3).
- La recuperación de combustible y desgaste al 100 % entre etapas es **provisional a propósito**, no un bug a corregir.
- Render pixel-art: resolución interna 320×180, `imageSmoothingEnabled = false`, escalado entero.

## Preferencias del usuario
- El usuario quiere que **siempre se le pregunte** antes de hacer commit o push (y antes de cualquier acción con efecto externo). No des por sentada la autorización de mensajes anteriores: pregunta en cada ocasión, aunque la respuesta haya sido afirmativa antes.
- **SIEMPRE preguntar antes de tocar cualquier asset que parezca modificado.** Si `git status` muestra un PNG cambiado, o el generador avisa `OMITIDO (modificado a mano)`, para y pregunta antes de regenerar, hacer `--force`, `git checkout --` o sobrescribir. Nunca ejecutar `npm run assets -- --force` sin confirmación explícita en ese momento, aunque la haya dado antes. `tools/list-vehicles.mjs` solo reescribe `manifest.json` si cambió; los PNG de coches en `assets/vehicles/` jamás se sobrescriben.

## Convención
- Si cambias una decisión de diseño, actualiza `DESIGN.md` en el mismo cambio para que no quede obsoleto.

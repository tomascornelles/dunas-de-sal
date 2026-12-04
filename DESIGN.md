# Dunas de Sal — Documento de diseño (v1)

Estado: **fase 1 implementada** (paleta, generador de PNG y esqueleto PWA). El resto del plan está pendiente.

---

## 1. Visión

**Dunas de Sal** es un juego de rally de ficción desierto en pixel art, PWA, 100 % offline y sin cuentas ni base de datos en la nube.

El jugador elige una ruta de **1 / 5 / 10 / 15 / 20 etapas**, selecciona coche y conduce cada etapa en vista cenital esquivando obstáculos en el desierto. Cada etapa consume combustible y desgasta el coche. Los recursos **se arrastran** a la siguiente etapa; entre etapas hay un taller donde se gastan créditos en repostar, reparar y comprar kits consumibles.

---

## 2. Decisiones cerradas

| Tema | Decisión |
|---|---|
| Assets | PNG / spritesheets generados por un script propio |
| Vista | Cenital con coche fijo apuntando arriba; la pista gira de forma continua |
| Mecánica | Conducción arcade + esquivar obstáculos |
| Selector | Número de etapas de la ruta: 1, 5, 10, 15 o 20 |
| Persistencia | IndexedDB (sin backend, sin usuarios) |
| Stack | JavaScript vanilla + Canvas 2D |
| Controles | Teclado + gestos táctiles (tocar acelera, deslizar gira, dos dedos frenan) |
| HUD | Overlay HTML sobre el canvas, legible en móvil |
| Fin de etapa | Llegar a la meta antes de agotar combustible o destruir el coche por desgaste |
| Recuperación entre etapas | Taller con créditos; nada se recupera gratis |
| Terreno | Procedural con semilla guardada |
| Título | Dunas de Sal (ficción desierto) |
| Dificultad | Solo aumenta el número de obstáculos por etapa |
| Récords | Mejor tiempo por longitud de ruta y vehículo |
| Rivales | 9 competidores fantasma, visibles solo en clasificaciones |
| Canvas | Ocupa toda la ventana; resolución interna = ventana / escala (1x–4x, defecto 3x) |
| Coches | PNG en `assets/vehicles/`; el nombre del archivo sin extensión es el nombre del coche |
| Assets propios | Solo imágenes de coche, guardadas como Blob en IndexedDB. Sin editor de assets |
| Audio | WebAudio sintetizado por defecto + sonidos subidos que lo sustituyen |
| Entrega actual | Fases 1–7 implementadas |

---

## 3. Supuestos tomados (corregibles)

- Resolución interna **320 × 180 px** (16:9), escalada por enteros al viewport (`image-rendering: pixelated`, `imageSmoothingEnabled = false`).
- Tile de **16 × 16 px**. Mapa por etapa de **320 × 320 tiles** (5120 × 5120 px) con cámara centrada en el coche.
- Imágenes de coche de **36 × 36 px**, con el vehículo ocupando los **18 × 36 px** centrales (radio de colisión 9 px). Siempre apuntan hacia arriba; gira la pista, no el sprite.
- Interfaz en **español**.
- Sin audio en la primera versión jugable (se añade en el pulido).
- Cinco coches fijos: AUDI Quattro S1, PEUGEOT 205 T16, MITSUBISHI Pajero Evo, NISSAN Navara y VOLKSWAGEN Touraeg, con estadísticas comunes.
- Todas las etapas se generan al empezar el rally: `run.stageSeeds` guarda una semilla aleatoria por etapa (incluida la primera) y `stageWorlds` contiene los mundos ya construidos. Reintentar conserva la etapa; avanzar usa la siguiente ya generada.
- Hay cinco poblados decorativos por etapa, dibujados desde `assets/sprites/villages.png` (sustituible a mano).
- La etapa empieza con el ángulo del primer tramo del camino, para que el coche no salga del revés.
- **5 checkpoints por etapa**, que hay que pasar en orden; la meta no se valida hasta completarlos.
- Indicador de progreso: **roadbook estilo Dakar** que muestra solo el siguiente objetivo con flecha grande, distancia y contador `CP n/5`; al pasar los cinco muestra la meta. No hay minimapa.
- El vehículo se ancla en el **centro de la pantalla** (vertical y horizontal) y **rota sobre sí mismo**; el mapa permanece fijo y la cámara sigue al coche. Bajo el coche se dibuja una sombra con su mismo perfil, desplazada siempre hacia abajo en pantalla.
- Al correr, el vehículo deja una nube de polvo que se intensifica fuera del camino.
- El HUD se dibuja en HTML/CSS sobre el canvas para que los textos sean nítidos en móvil.
- El canvas se estira visualmente a toda la ventana con CSS; internamente mantiene píxeles cuadrados y muestra más mundo al aumentar la ventana (no escala el spritesheet).
- Los assets generados son los valores por defecto; cualquier PNG subido los sustituye en su ranura. Los iconos del manifiesto PWA siguen siendo los archivos del disco (el navegador no permite cambiarlos en caliente desde IndexedDB); el favicon del documento sí se actualiza.

---

## 4. Assets y paleta

### 4.1 Paleta compartida

Un único archivo (`src/palette.js`) exporta la paleta y lo consume tanto el juego como el generador de PNG. Así los colores nunca divergen.

Paleta propuesta (16 colores, tema desierto):

```
#1A1410  negro / contorno
#4A3428  sombra oscura
#7A5C45  roca
#9C6B3F  arena oscura
#C99A5B  arena media
#E8C38A  arena clara
#F5E6C8  hueso / blanco
#C0392B  rojo (coche)
#8E2B20  rojo oscuro
#2E86AB  azul (coche)
#1F5E7A  azul oscuro
#4F7942  verde cactus
#33552C  verde oscuro
#D4A017  oro / combustible
#6B4F2A  madera
#FFFFFF  meta / brillo
```

### 4.2 Lista de sprites

| Archivo | Contenido | Dimensiones |
|---|---|---|
| `assets/sprites/terrain.png` | 8 tiles de terreno | 128 × 16 px |
| `assets/sprites/objects.png` | roca, cactus, palmera, arbusto, barril, chatarra, CP, bandera | atlas 128 × 64 px |
| `assets/sprites/ui.png` | iconos de combustible, desgaste, reloj, flechas del roadbook | 64 × 32 px |
| `assets/sprites/props.png` | arco de salida y arco de meta | 64 × 48 px |
| `assets/icons/icon-192.png`, `icon-512.png` | Iconos PWA | 192 / 512 px |
| `assets/fonts/pixelify-sans-*.woff2` | Tipografía pixel de UI/HUD (OFL) | variable |

Tiles de terreno: arena clara, arena media, arena oscura, duna, camino, camino desgastado, sombra, charco. El camino es arena compactada clara con guijarros dispersos, sin rayas paralelas.

### 4.3 Garaje de coches

El menú **Garaje** muestra los PNG de `assets/vehicles/` con su imagen y un nombre editable (guardado en `settings`), que también se usa en el selector. `tools/list-vehicles.mjs` (ejecutado por `npm run assets`) genera `manifest.json` con `{file, name}`; el nombre mostrado es el archivo sin extensión. También se puede subir un coche adicional desde la app, guardado como Blob en IndexedDB con clave `car-<id>`. Si falta imagen se dibuja un rectángulo de reserva.

Los sonidos siguen siendo sintetizados con WebAudio; no hay subida de audio.

### 4.4 Generador de PNG

`tools/generate-assets.mjs`:

- Los píxeles se definen en `tools/pixels.js` (fuente de la verdad): **matrices de caracteres de color** para terreno/objetos/UI y **listas de rectas** para los arcos.
- El script convierte cada matriz a PNG usando `zlib.deflateSync` + CRC32, **sin dependencias externas**.
- Comando: `npm run assets` → regenera todos los PNG.
- Ventajas: no hace falta Aseprite, los assets son deterministas y se versionan como código; cambiar un color es cambiar una línea.
- Si más adelante se dibuja en Aseprite, basta con exportar los PNG a las mismas rutas: el juego solo lee archivos, no le importa quién los generó.

---

## 5. Arquitectura

```
dakar-game/
├── index.html
├── manifest.webmanifest
├── sw.js                    # service worker (offline)
├── package.json
├── DESIGN.md
├── src/
│   ├── main.js              # arranque, bucle requestAnimationFrame
│   ├── config.js            # constantes (resolución, tile, etc.)
│   ├── palette.js           # paleta compartida
│   ├── rng.js               # PRNG con semilla (mulberry32)
│   ├── input.js             # teclado + botones táctiles
│   ├── world.js             # generación procedural y colisiones
│   ├── vehicle.js           # física del coche y estados
│   ├── stage.js             # lógica de etapa, recursos, checkpoints, meta/derrota
│   ├── roadbook.js          # instrucciones y distancias a checkpoints
│   ├── render.js            # dibujado rotado del mundo y del vehículo
│   ├── hud.js               # HUD en DOM + roadbook relativo al rumbo
│   ├── ui.js                # menús: selector, vehículo, resultados
│   └── storage.js           # IndexedDB
├── tools/
│   ├── generate-assets.mjs
│   └── pixels.js
└── assets/
    ├── sprites/
    └── icons/
```

Dependencias de producción: **ninguna**. Node solo para el script de assets.

---

## 6. Generación del mundo

- PRNG `mulberry32`. Cada etapa tiene una semilla aleatoria propia guardada en `run.stageSeeds`; todas las etapas se generan al empezar el rally y se reconstruyen al continuar. Reintentar conserva la semilla de la etapa.
- La dificultad solo escala la densidad de obstáculos; consumo y desgaste no cambian entre etapas.
- Pasos:
  1. Relleno de arena con variantes según ruido simple.
  2. Camino **punto a punto estilo Dakar**: dos bordes aleatorios unidos por una curva cúbica amplia (arco o S) con meandros suaves de baja frecuencia; progresión monótona, sin nudos ni horquillas. Mide 470–593 tiles. El perfil es irregular: 1/3/5 tiles de ancho según ondas, bordes erosionados y 3–7 tramos de 4–12 tiles donde desaparece, evitando CP y arcos. Además, cada etapa tiene **un tramo entre dos pistas** de ~120–136 tiles centrado en un CP: la pista termina, la bandera queda en dunas a 6–10 tiles del eje y la pista reaparece ~65 tiles después, obligando a navegar con la flecha. Ancho 3 tiles, 24 tiles de margen sin pista, tiles autoconectados (16 variantes N/E/S/W) y arcos en salida y meta. Sin muros.
  3. Obstáculos (rocas, cactus, palmeras) con densidad creciente según el índice de etapa. A veces se agrupan en zonas de maniobra con montañas (6x6 tiles), barrancos (5x5) y dunas (4x4): se colocan **sobre el trazado**, alternando lados a 2 tiles de la línea central para crear una chicane, son sólidos, evitan CP/arcos/poblados y no caen en los huecos de pista. Sprites editables en `assets/sprites/large-obstacles.png`.
  4. Sin drops dentro de la etapa. Combustible y desgaste solo se recuperan en el taller entre etapas o con kits comprados y usados con `F`/`G`.
  5. Cinco checkpoints repartidos a lo largo del camino, con distancia y dirección entre ellos. El del tramo entre pistas (uno de cinco, índice central aleatorio) queda en dunas con parche de terreno y sin obstáculos cerca; los otros cuatro van sobre la pista. Los obstáculos y los poblados se colocan después evitando solaparse con las banderas (los poblados buscan 16 direcciones y radios de 6–30 tiles).
  6. Línea de meta al final del camino.

---

## 7. Conducción y recursos

### Controles
- Teclado: ↑/W acelerar, ↓/S frenar y marcha atrás, ←→/A D girar, P/Esc pausa. `D` abre el menú dev solo en pausa o en el menú principal; durante la etapa sigue girando.
- Táctil: tocar y mantener acelera; deslizar horizontalmente gira en sentido **invertido** (derecha → giro a la izquierda) con intensidad analógica y baja sensibilidad (150 px para el giro máximo). El radio se cierra de forma progresiva: la curvatura aplicada es `steer^1.6`, por lo que deslizamientos cortos apenas giran y uno completo cierra al máximo. Tocar con dos dedos frena y deja de acelerar.
- Botón de pausa visible en la parte superior del HUD (`II`), además de `P`/`Esc`.
- El giro se suaviza con una rampa en `vehicle.steer` y tasas de giro reducidas, para evitar cambios bruscos de rumbo.
- Las flechas del roadbook son absolutas: el mapa queda fijo y gira el coche (`src/render.js`).

### Modo dev
- Se abre con `D` desde la pausa o el menú principal (y con el botón «MENÚ DEV · D»); en etapa, `D` sigue siendo giro.
- Opciones: vista cenital del mapa completo (pista, CP, poblados, salida, meta y coche), panel con semilla/coordenadas/ámbito/velocidad/CP/recursos/FPS, recarga de recursos, teletransporte al siguiente CP o a la meta y regeneración de la etapa con nueva semilla.
- El mapa completo se renderiza en `src/devmap.js`; `D` o `Esc` vuelven al menú dev.

### Física
- Aceleración, frenado, fricción y agarre. Velocidad máxima distinta por vehículo.
- Colisión por círculo/AABB contra tiles sólidos: rebote suave, pérdida de velocidad y **aumento de desgaste**.
- Fuera del camino hay rozamiento extra (`OFF_ROAD_DRAG = 1.8`), más desgaste (`0.6 %/s`) y más polvo; dentro de la pista el vehículo mantiene su velocidad máxima.

### Recursos
- **Combustible**: baja según aceleración y velocidad; solo se recupera en el taller o con un kit (`F`).
- **Desgaste**: sube por golpes y por circular fuera de pista; el coche se destruye al 100 %.
- **Kits**: `F` usa un kit de combustible (+30), `G` usa un kit de reparación (−30). Se compran en el taller.
- HUD: barra de combustible, barra de desgaste, velocidad, tiempo, `Etapa X de N`, créditos, kits y **roadbook**.

### Rivales fantasma

Hay **9 competidores fijos** con destreza distinta. Sus tiempos se simulan con la semilla de la partida y el índice de etapa, por lo que son reproducibles. **No se dibujan en pista**: solo aparecen en las clasificaciones del taller (tiempo de la etapa y general acumulada) y en el resultado final de la ruta.

Tiempo base `48 s + 3 s por etapa`, factor de destreza 0,32 y jitter 0,94–1,06: en el rally de 5 etapas los rivales van de ~4:36 a ~5:08, cerca del tiempo del jugador. La posición en la etapa da un bono de créditos: `max(10, (11 − puesto) * 12)`. Los tiempos totales de los rivales se guardan en `rivalTotals` dentro de la partida. Los nombres son inicial + apellido (3 latinos, 4 ingleses y 2 árabes: `J. García`, `A. Smith`, `K. Haddad`, `M. Rodríguez`, `H. Hassan`, `D. Brown`, `R. Wilson`, `L. López`, `C. Taylor`); los `id` internos son estables, así que cambiar el nombre no afecta a los tiempos guardados.

### Taller entre etapas

Al completar una etapa se ganan créditos: `30 + 10 por checkpoint + max(0, 180 − segundos)`. No hay recuperación automática: el combustible y el desgaste continúan donde estaban.

La pantalla usa un panel ancho: arriba una sola franja con tres datos (tiempo, puesto en la etapa y créditos acumulados), sin contadores de checkpoints ni línea de créditos ganados. Debajo, dos barras de combustible/desgaste llevan cada una el recuento de sus kits al final; no hay cuadro separado de kits. Las cuatro compras van en una sola fila de botones, cada uno con icono, nombre y precio apilados; después `SIGUIENTE ETAPA`, las clasificaciones de etapa y general (las pestañas ya llevan el nombre, así que el panel no repite título), y por último `MENÚ`. Los iconos `coin`, `wrench`, `fuelKit` y `repairKit` viven en `assets/sprites/ui.png` (ahora 64×48, 12 celdas de 16 px).

| Compra | Coste | Efecto |
|---|---|---|
| Repostar 25 % | 40 cr | +25 combustible (máx. 100) |
| Reparar 25 % | 40 cr | −25 desgaste (mín. 0) |
| Kit de combustible | 70 cr | +1 kit (usable en etapa con `F`) |
| Kit de reparación | 70 cr | +1 kit (usable en etapa con `G`) |

Si se pierde una etapa, se puede reintentar desde el estado en que empezó (sin gastar créditos). No hay eventos aleatorios: el entre-etapas es solo el taller.

### Roadbook

Una libreta en pantalla con filas de instrucciones estilo Dakar:

```
CP    DIST.   INDICACIÓN   ESTADO
 1     320 m      ↑        HECHO
 2     180 m      ↗        HECHO
 3     450 m      ←        180 m  ← fila activa
 4     210 m      ↘          —
 5     600 m      ↑          —
 META  140 m      →          —
```

- Cada fila indica la distancia y la flecha de dirección hacia el siguiente checkpoint.
- La distancia indicada se actualiza en tiempo real según la posición del jugador.
- Al pasar un CP se marca como completado (`✓`) y avanza la fila activa.
- Ocupa una esquina de la pantalla; se puede plegar/desplegar con una tecla (`R`) o un botón táctil.
- La meta permanece bloqueada hasta que los 5 CP se hayan pasado en orden.

### Coches

Todos los coches comparten estadísticas (`CAR_STATS`): aceleración 150, velocidad máxima **189 px/s = 189 km/h** (`KMH_PER_PX = 1`), marcha atrás 40, freno 170, giro 2,0 y rozamiento 0,9. Fuera de pista se añade un rozamiento extra de 1,8.

---

## 8. Flujo de partida

1. **Menú principal** → Nueva partida / Continuar / Garaje / Opciones / Récords.
2. **Selector de ruta**: 1, 5, 10, 15 o 20 etapas.
3. **Selector de coche**: los cinco coches del rally.
4. **Etapa 1..N**: conducción, CP en orden → meta o derrota.
   - Derrota → pantalla de fin de partida (guardar récord si procede).
   - Meta → pantalla de resultados (tiempo, combustible restante, desgaste) → **recuperación automática al 100 %** → etapa siguiente.
5. Al terminar la etapa N → pantalla final con tiempo total y récord local.

---

## 9. Persistencia (IndexedDB)

Base de datos `dakar-game`, versión 1:

- `runs`: `{ id, routeLength, vehicleId, stageIndex, seedBase, status, startedAt, totalTimeMs }`
- `stageStates`: `{ runId, stageIndex, seed, elapsedMs, fuel, wear, x, y, checkpointIndex }` — permite reanudar a mitad de etapa.
- `records`: `{ id, routeLength, vehicleId, bestTimeMs, date }` — mejor tiempo por combinación de ruta y vehículo.
- `settings`: `{ key, value }` — volumen, escala, preferencia de control.

Guardado: al iniciar etapa, cada ~1 s, al cambiar de etapa, al cerrar/ocultar la pestaña. Continuar carga el `run` activo y su `stageState`.

---

## 10. PWA

- `manifest.webmanifest`: nombre, `start_url`, `display: standalone`, colores, iconos 192/512.
- `sw.js`: cache-first del app shell y de `assets/**`; funciona offline desde la primera carga.
- Requisito: servir por `localhost` o HTTPS (el service worker no funciona desde `file://`).
- Sin login, sin sincronización, sin servicios remotos.

---

## 11. Plan de implementación

| Fase | Contenido | Resultado |
|---|---|---|
| 1 ✅ | Config, paleta, generador de PNG, manifest + SW | Assets y esqueleto PWA (hecho) |
| 2 ✅ | Render, cámara, input teclado/táctil | Vehículo moviéndose en pantalla (hecho) |
| 3 ✅ | Mundo procedural + colisiones | Etapa recorrible con semilla (hecho) |
| 4 ✅ | Vehículo, recursos, HUD | Etapa jugable con meta/derrota (hecho) |
| 5 ✅ | Selector, flujo de etapas, IndexedDB | Partida completa 1–20 etapas, guardado (hecho) |
| 6 ✅ | Resolución dinámica y opciones | Canvas a toda ventana (hecho) |
| 7 ✅ | Audio sintetizado y partículas | Prototipo presentable (hecho) |
| 8 ✅ | Taller, kits consumibles y 9 rivales fantasma | Gamificación hecha (sin eventos) |
| — | `npm test`: 75 pruebas unitarias sin dependencias | Verificación automática de la lógica |

---

## 12. Estado de las decisiones

**Decisiones vigentes:** título *Dunas de Sal*, tono de ficción desierto, cinco coches fijos con imagen subida desde el garaje, 5 CP por etapa en orden, roadbook de instrucciones, audio sintetizado, mapas de 320 × 320 tiles con trazado serpenteante y margen de 24 tiles, sin minimapa, dificultad = más obstáculos, récords por ruta y coche.

Fases 1 a 8 completadas: `npm run assets` genera los PNG y `npm run dev` sirve la PWA en `http://localhost:8000`. Partida completa con cinco coches del garaje, canvas a toda la ventana, audio y partículas, taller con créditos y kits, y nueve rivales fantasma con clasificaciones. Según lo acordado, no se incluyeron eventos aleatorios ni rivales visibles en pista.

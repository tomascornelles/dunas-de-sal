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
| Assets propios | Editor dentro de la app: subir PNG/audio, editor de píxeles, guardar en IndexedDB como Blob |
| Editor | Secciones colapsables (solo una abierta) y formulario para crear vehículos jugables |
| Audio | WebAudio sintetizado por defecto + sonidos subidos que lo sustituyen |
| Entrega actual | Fases 1–7 implementadas |

---

## 3. Supuestos tomados (corregibles)

- Resolución interna **320 × 180 px** (16:9), escalada por enteros al viewport (`image-rendering: pixelated`, `imageSmoothingEnabled = false`).
- Tile de **16 × 16 px**. Mapa por etapa de **320 × 320 tiles** (5120 × 5120 px) con cámara centrada en el coche.
- Vehículos de **16 × 24 px** de referencia (la moto más estrecha, el camión más largo), con **8 orientaciones × 2 frames** de animación (ruedas/polvo).
- Interfaz en **español**.
- Sin audio en la primera versión jugable (se añade en el pulido).
- Seis vehículos con siluetas distintas y estadísticas propias, disponibles desde el inicio.
- **5 checkpoints por etapa**, que hay que pasar en orden; la meta no se valida hasta completarlos.
- Indicador de progreso: **roadbook estilo Dakar** que muestra solo el siguiente objetivo con flecha grande, distancia y contador `CP n/5`; al pasar los cinco muestra la meta. No hay minimapa.
- El vehículo apunta **siempre hacia arriba** y se ancla a 1/3 del borde inferior; la pista rota alrededor de él con ángulo continuo e interpolación suave, sin saltos de 45°. Solo se usan los dos frames de la vista superior de cada vehículo.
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
| `assets/sprites/vehicles.png` | 6 vehículos × 8 direcciones × 2 frames | 128 × 288 px (6 filas de 48) |
| `assets/sprites/terrain.png` | 8 tiles de terreno | 128 × 16 px |
| `assets/sprites/objects.png` | roca, cactus, palmera, arbusto, barril, chatarra, CP, bandera | atlas 128 × 64 px |
| `assets/sprites/ui.png` | iconos de combustible, desgaste, reloj, flechas del roadbook | 64 × 32 px |
| `assets/sprites/props.png` | arco de salida y arco de meta | 64 × 48 px |
| `assets/icons/icon-192.png`, `icon-512.png` | Iconos PWA | 192 / 512 px |
| `assets/fonts/pixelify-sans-*.woff2` | Tipografía pixel de UI/HUD (OFL) | variable |

Tiles de terreno: arena clara, arena media, arena oscura, duna, camino, camino desgastado, sombra, charco. El camino es arena compactada clara con guijarros dispersos, sin rayas paralelas.

### 4.3 Ranuras editables y editor

`src/config.js` define `ASSET_SLOTS`: 6 vehículos (fila de 128×48), 8 tiles de terreno (16×16), 8 objetos (32×32), 8 iconos de UI (16×16) y 2 iconos PWA (192/512). Cada ranura puede sustituirse desde el menú **Editor de assets**:

- **Subir PNG**: se guarda como Blob en la tienda `assets` de IndexedDB y se aplica sobre el atlas correspondiente.
- **Editor de píxeles**: cuadrícula con la paleta compartida, lápiz/borrador/limpiar y guardado como PNG en la misma ranura.
- **Quitar custom**: restaura el sprite generado.

Los PNG generados siguen sirviendo de base y se reconstruyen al cargar; los assets del usuario tienen prioridad y funcionan offline.

El editor muestra las categorías como acordeón: solo una queda abierta. En **Coches** hay un formulario **Añadir vehículo** (nombre, aceleración, velocidad máxima, marcha atrás, freno, giro y rozamiento). El coche nuevo se crea con una copia del sprite del Rover como base, aparece de inmediato en el selector y puede pintarse o sustituirse después. También puede borrarse.

La categoría **Sonidos** tiene seis ranuras (motor, golpe, recogida, checkpoint, meta y derrota). Sin archivos propios se usan sonidos sintetizados con WebAudio.

### 4.4 Generador de PNG

`tools/generate-assets.mjs`:

- Los píxeles se definen en `tools/pixels.js` (fuente de la verdad): **matrices de caracteres de color** para terreno/objetos/UI y **listas de rectas** para los vehículos.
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

- PRNG `mulberry32` con semilla por etapa: `seedBase + stageIndex`.
- La semilla se **guarda** para poder reintentar exactamente la misma etapa.
- La dificultad solo escala la densidad de obstáculos; consumo y desgaste no cambian entre etapas.
- Pasos:
  1. Relleno de arena con variantes según ruido simple.
  2. Camino serpenteante de ida y vuelta (este → sur → oeste), ancho 3 tiles, con 24 tiles de margen sin pista en los cuatro bordes del mapa. Unos 750 tiles de recorrido central, con tiles de pista autoconectados (16 variantes según vecinos N/E/S/W) y arcos en salida y meta. Sin muros.
  3. Obstáculos (rocas, cactus, palmeras) con densidad creciente según el índice de etapa.
  4. 14 pickups (10 de combustible y 4 de reparación) repartidos por el camino y fuera de él.
  5. Cinco checkpoints repartidos a lo largo del camino, con distancia y dirección entre ellos.
  6. Línea de meta al final del camino.

---

## 7. Conducción y recursos

### Controles
- Teclado: ↑/W acelerar, ↓/S frenar y marcha atrás, ←→/A D girar, P/Esc pausa.
- Táctil: tocar y mantener acelera; deslizar horizontalmente gira en sentido **invertido** (derecha → giro a la izquierda) con intensidad analógica y baja sensibilidad (150 px para el giro máximo). El radio se cierra de forma progresiva: la curvatura aplicada es `steer^1.6`, por lo que deslizamientos cortos apenas giran y uno completo cierra al máximo. Tocar con dos dedos frena y deja de acelerar.
- Botón de pausa visible en la parte superior del HUD (`II`), además de `P`/`Esc`.
- El giro se suaviza con una rampa en `vehicle.steer` y tasas de giro reducidas, para evitar cambios bruscos de rumbo.
- Las flechas del roadbook se calculan relativas al rumbo del coche, porque en pantalla es la pista la que gira.

### Física
- Aceleración, frenado, fricción y agarre. Velocidad máxima distinta por vehículo.
- Colisión por círculo/AABB contra tiles sólidos: rebote suave, pérdida de velocidad y **aumento de desgaste**.
- Fuera del camino hay rozamiento extra (`OFF_ROAD_DRAG = 1.8`), más desgaste (`0.6 %/s`) y más polvo; dentro de la pista el vehículo mantiene su velocidad máxima.

### Recursos
- **Combustible**: baja según aceleración y velocidad; se recupera con barriles.
- **Desgaste**: sube por golpes y por circular fuera de pista; el coche se destruye al 100 %.
- **Kits**: `F` usa un kit de combustible (+30), `G` usa un kit de reparación (−30). Se compran en el taller.
- HUD: barra de combustible, barra de desgaste, velocidad, tiempo, `Etapa X de N`, créditos, kits y **roadbook**.

### Rivales fantasma

Hay **9 competidores fijos** con destreza distinta. Sus tiempos se simulan con la semilla de la partida y el índice de etapa, por lo que son reproducibles. **No se dibujan en pista**: solo aparecen en las clasificaciones del taller (tiempo de la etapa y general acumulada) y en el resultado final de la ruta.

La posición en la etapa da un bono de créditos: `max(10, (11 − puesto) * 12)`. Los tiempos totales de los rivales se guardan en `rivalTotals` dentro de la partida.

### Taller entre etapas

Al completar una etapa se ganan créditos: `30 + 10 por checkpoint + max(0, 180 − segundos)`. No hay recuperación automática: el combustible y el desgaste continúan donde estaban.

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

### Vehículos (6 modelos, siluetas distintas)

| Modelo | Velocidad | Agarre | Consumo | Resistencia |
|---|---|---|---|---|
| Moto | Muy alta | Baja | Baja | Muy baja |
| Quad | Alta | Media | Media | Baja |
| Buggy | Alta | Media | Alta | Baja |
| Rover | Media | Alta | Media | Media |
| Coche de competición | Muy alta | Alta | Alta | Media |
| Camión | Baja | Media | Alta | Muy alta |

---

## 8. Flujo de partida

1. **Menú principal** → Nueva partida / Continuar / Récords.
2. **Selector de ruta**: 1, 5, 10, 15 o 20 etapas.
3. **Selector de vehículo**: Moto / Quad / Buggy / Rover / Coche de competición / Camión.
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
| 6 ✅ | Resolución dinámica, editor de assets y opciones | Canvas a toda ventana + editor (hecho) |
| 7 ✅ | Audio sintetizado/subible, partículas y mejoras del editor | Prototipo presentable (hecho) |
| 8 ✅ | Taller, kits consumibles y 9 rivales fantasma | Gamificación hecha (sin eventos) |
| — | `npm test`: 75 pruebas unitarias sin dependencias | Verificación automática de la lógica |

---

## 12. Estado de las decisiones

**Todo cerrado para empezar a implementar:** título *Dunas de Sal*, tono de ficción desierto, 6 vehículos con siluetas distintas, 5 CP por etapa en orden, roadbook de instrucciones, audio en el pulido, mapas de 320 × 320 tiles con trazado serpenteante y margen de 24 tiles, sin minimapa, dificultad = más obstáculos, récords por ruta y vehículo.

Fases 1 a 8 completadas: `npm run assets` genera los PNG y `npm run dev` sirve la PWA en `http://localhost:8000`. Partida completa, canvas a toda la ventana, editor de assets, audio y partículas, taller con créditos y kits, y nueve rivales fantasma con clasificaciones. Según lo acordado, no se incluyeron eventos aleatorios ni rivales visibles en pista.

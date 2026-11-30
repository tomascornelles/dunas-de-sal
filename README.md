# Dunas de Sal

Juego de rally en pixel art para la web, concebido como PWA **100 % local**: sin cuentas, sin backend y sin base de datos en la nube. Conduces etapas en vista cenital por un desierto generado con semilla, gestionas combustible y desgaste, y compites contra nueve rivales de los que solo ves sus tiempos.

---

## Características

- **PWA offline**: manifiesto, service worker con caché del app shell y de los assets.
- **Rutas de 1, 5, 10, 15 o 20 etapas**, con mapa de 320 × 320 tiles por etapa y trazado serpenteante de ida y vuelta (pista de 3 tiles de ancho) con 24 tiles de margen sin pista en los bordes. Los tiles de pista llevan **bordes que se unen** con los tiles vecinos y hay **arcos de salida y meta**.
- **Coches desde `assets/vehicles/`**: cada imagen PNG (36 × 36) aparece en el garaje con el nombre del archivo sin extensión. `npm run assets` regenera el manifiesto. No hay editor de assets.
- Velocidad máxima **189 km/h = 189 px/s** en pista (1 px/s = 1 km/h); fuera de pista el rozamiento reduce la velocidad. El coche se mantiene centrado y gira sobre sí mismo mientras el mapa queda fijo; su sombra oscura, con la misma forma, gira también con él.
- **Conducción arcade**: aceleración, frenado, marcha atrás, giro, colisiones y nube de polvo. El vehículo se ancla a 1/3 del borde inferior y gira sobre sí mismo; el mapa queda fijo.
- **Checkpoints**: tres sobre la pista y dos en dunas fuera de ella; se validan al pasar por una de las 8 tiles colindantes.
- **Recursos**: combustible, desgaste, 14 pickups por etapa, 5 checkpoints que hay que pasar en orden y meta bloqueada hasta completarlos.
- **Roadbook** estilo Dakar: muestra solo el siguiente checkpoint (o la meta), con flecha grande, distancia y contador `CP n/5`.
- **Taller entre etapas**: no hay recuperación gratuita; se ganan créditos por etapa y se gastan en repostar, reparar o comprar kits consumibles.
- **Clasificaciones**: 9 rivales fantasma con tiempos deterministas por semilla, visibles en el taller y en el resultado final, nunca en pista.
- **Garaje** para subir la imagen (36 × 36) de cada uno de los cinco coches. No hay editor de assets ni vehículos adicionales.
- **Resolución dinámica**: el canvas ocupa toda la ventana, con escala de píxel configurable (1x–4x, por defecto 3x).

---

## Requisitos

- **Node.js 20 o superior** para los scripts de assets, servidor y tests.
- Navegador moderno con `Canvas 2D`, `IndexedDB` y `WebAudio`.

El juego en sí no tiene dependencias de producción: es HTML, CSS y módulos JavaScript estándar. La tipografía **VT323** (SIL Open Font License, tamaño base 20 px e incrementos de 10 px) se incluye localmente en `assets/fonts/`, por lo que funciona offline y no depende de Google Fonts en tiempo de ejecución.

---

## Puesta en marcha

```bash
npm run dev
```

Abre **http://localhost:8000**. El service worker no funciona desde `file://`, por eso se sirve por localhost (o HTTPS en despliegue).

Otros comandos:

```bash
npm test          # 75 tests unitarios, sin dependencias
npm run assets    # regenera todos los PNG desde tools/pixels.js
```

`PORT=3000 npm run dev` cambia el puerto del servidor.

---

## Controles

| Tecla | Acción |
|---|---|
| `↑` / `W` | Acelerar |
| `↓` / `S` | Frenar y marcha atrás |
| `←` / `A`, `→` / `D` | Girar |
| `P` / `Esc` | Pausa |
| `F` | Usar kit de combustible |
| `G` | Usar kit de reparación |

En móvil hay **aceleración automática** y tres botones: cuadrado a la izquierda para girar a la izquierda, cuadrado a la derecha para girar a la derecha y botón ancho en el centro para frenar. El giro se suaviza en la física del coche. Hay un botón **II** arriba para pausar (también vale `P`/`Esc`). El menú de pausa permite invertir el giro del teclado, activar/desactivar el audio, ajustar el volumen y cambiar la resolución sin salir de la etapa. El HUD es un overlay HTML, independiente de la resolución interna del canvas, para que los textos se lean con nitidez.

---

## Cómo se juega

1. **Menú principal**: nueva partida, continuar, garaje, opciones o récords.
2. **Selector de ruta**: elige 1, 5, 10, 15 o 20 etapas.
3. **Selector de vehículo**: elige uno de los disponibles.
4. **Etapa**: conduce, pasa los 5 checkpoints en orden y llega a la meta antes de quedarte sin combustible o destruir el coche.
5. **Taller**: se muestran los tiempos de la etapa y la clasificación general. Compra combustible, reparaciones o kits con los créditos ganados; el puesto también da créditos extra.
6. Repite hasta la etapa final, donde se muestra la clasificación final y se guarda el mejor tiempo por ruta y vehículo.

Si pierdes una etapa puedes reintentarla desde el estado en que empezó, sin coste.

### Pista versus fuera de pista

| | En la pista | Fuera de pista |
|---|---|---|
| Velocidad | Máxima del vehículo | Rozamiento extra (`1.8`), se pierde velocidad |
| Desgaste | No aumenta por el terreno | Sube `0.6 %` por segundo al circular |
| Polvo | Nube ligera | Nube más densa |

Para recuperar desgaste y combustible usa los pickups del mapa, los kits (`F`/`G`) o el taller entre etapas.

---

## Assets

Los PNG por defecto se **generan**, no se editan a mano:

- `src/palette.js`: paleta compartida.
- `tools/pixels.js`: matrices de píxeles del terreno, objetos, interfaz y arcos.
- `tools/generate-assets.mjs`: escritor de PNG con `zlib`, sin librerías externas.

Salida en `assets/sprites/` (terreno, objetos, interfaz y arcos) y `assets/icons/` (iconos PWA). Ejecuta `npm run assets` tras cambiar la paleta o las definiciones. Las imágenes de los coches **no** se generan: se suben desde el garaje.

El **garaje** lista automáticamente los PNG de `assets/vehicles/` usando el nombre de archivo sin extensión, saneado (guiones/subrayados a espacios y primera letra de cada palabra en mayúscula) como nombre del coche. Tanto el garaje como el selector muestran la imagen del coche. En el garaje, cada nombre es editable (se guarda en `settings`) y se aplica también al selector; el botón de subir va estilizado como los demás y “VOLVER” usa un estilo secundario.

`npm run assets` **no sobrescribe** PNG modificados a mano: los omite y avisa. Solo se regeneran con `npm run assets -- --force` tras confirmación explícita. Tras añadir, quitar o renombrar archivos, ejecuta `npm run assets` para actualizar `assets/vehicles/manifest.json`. También se puede subir un coche adicional desde la app; se guarda como `Blob` en IndexedDB. Las imágenes son de **36 × 36 px** (el vehículo ocupa los 18 × 36 centrales) y se dibujan apuntando hacia arriba. La pista de cada etapa comienza orientada en la dirección inicial del trazado para que el coche no salga del revés.

---

## Persistencia

Todo se guarda en IndexedDB (base de datos `dakar-game`, versión 3), sin envío de datos a ningún servidor:

| Store | Contenido |
|---|---|
| `runs` | Partida activa, créditos, kits y tiempos acumulados de rivales |
| `stageStates` | Estado de etapa por `(runId, stageIndex)`: recursos, posición y checkpoints |
| `records` | Mejor tiempo por combinación de ruta y vehículo |
| `settings` | Escala de píxel, audio y volumen |
| `assets` | Imágenes de coches añadidos desde la app (los del disco se leen de `assets/vehicles/`) |

Se guarda al iniciar etapa, cada segundo, al terminar y al ocultar la pestaña.

---

## Estructura

```
index.html              App shell del canvas y overlays
manifest.webmanifest    PWA
sw.js                   Service worker (cache-first)
src/
  main.js               Máquina de estados y bucle principal
  world.js              Mapa procedural, colisiones y cámara
  stage.js              Recursos, pickups, checkpoints y fin de etapa
  vehicle.js            Física del vehículo
  render.js             Dibujado del mundo, HUD y roadbook
  roadbook.js           Distancias, flechas y estados
  rivals.js             Competidores fantasma
  storage.js            IndexedDB
  assets.js             Composición de atlas con assets propios
  ui.js / hud.js        Menús y HUD en DOM
  input.js              Teclado y gestos táctiles
  audio.js / particles.js
tools/                  Generador de PNG y servidor estático
tests/                  Suite node:test + mock de IndexedDB
```

El plan de diseño está en `DESIGN.md` y las convenciones para agentes en `AGENTS.md`.

---

## Tests

```bash
npm test
```

Usa el test runner integrado de Node, sin dependencias. Cubre generación del mundo, colisiones, cámara, recursos, checkpoints, roadbook, rivales, partículas, física, persistencia, catálogo, viewport, input y composición de assets. Los módulos ligados al DOM o a WebAudio se verifican en el navegador con `npm run dev`.

---

## Solución de problemas

- **La página no carga después de cambiar archivos del juego**: el service worker está sirviendo la caché antigua. Sube el valor de `CACHE` en `sw.js` o haz una recarga forzada.
- **IndexedDB no responde al cambiar de versión**: cierra las pestañas abiertas de la app; una conexión antigua bloquea la actualización de la base de datos.
- **Los PNG no reflejan un cambio de paleta**: ejecuta `npm run assets` para regenerarlos.

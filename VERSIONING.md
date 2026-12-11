# Sistema de versiones

La versión sigue el formato **`MAYOR.MENOR.PARCHE`** (SemVer simplificado). La versión actual es **0.3.0** y aparece en el menú y en el taller. Todo cambio (feature o bugfix) debe subir la versión antes de hacer commit.

## Reglas

| Cambio | Incremento | Ejemplo |
|---|---|---|
| **Nueva funcionalidad** | `+0.1` en la parte menor | `0.1.0 → 0.2.0` |
| **Corrección de errores** | `+0.0.1` en el parche | `0.2.0 → 0.2.1` |
| **Cambio incompatible** | `+1.0.0` en la mayor | `0.2.1 → 1.0.0` |

- Un bump de **menor** reinicia el parche a `0` (`0.1.2 → 0.2.0`).
- Un bump de **mayor** reinicia menor y parche a `0`.
- Nunca se reutiliza una versión ya publicada.

## Dónde se guarda

- `package.json` → campo `"version"`.
- `src/version.ts` → constante `APP_VERSION`.
- Etiqueta de Git: `vX.Y.Z` (por ejemplo `v0.1.0`).
- Este documento → sección «Historial».

Ambos valores (`package.json` y `src/version.ts`) deben coincidir.

## Procedimiento de release

1. Decidir el incremento según la tabla anterior.
2. Actualizar `package.json` y `src/version.ts`.
3. Añadir una entrada al historial de este fichero con la fecha y los cambios.
4. `npm test && npm run build` (y `npm run smoke` si cambia la interacción).
5. Commit: `Release vX.Y.Z`.
6. `git tag vX.Y.Z && git push origin main --tags`.
7. Netlify despliega automáticamente desde `main`.

El botón **Actualizar** del juego consulta la última release de GitHub, actualiza el service worker y muestra si hay una versión nueva.

## Historial

### 0.3.0

- Modo rally por etapas definidas: al empezar se elige 1, 5, 10, 20 etapas o «sin fin».
- 19 rivales con tiempos simulados a partir del tiempo par y la semilla de cada etapa; solo se ven en la clasificación entre etapas y al final del rally, nunca en la pista.
- Clasificación final al terminar el rally y bono de dinero por terminar en el podio.

### 0.2.7

- Salir de la pista frena de verdad al coche: frenada extra al entrar en tierra suelta a alta velocidad, sin dejarlo inmóvil al circular despacio.

### 0.2.6

- Corrección: fuera de pista vuelve a penalizar de verdad (aceleración y velocidad punta por superficie, antes definidas pero sin usar).
- Los gestos móviles ignoran los primeros 12 px de deslizamiento, para evitar giros accidentales.

### 0.2.5

- Corrección: los controles y la meta vuelven a dibujarse (el descarte por pantalla usaba coordenadas del mundo), al igual que rocas y decoración.
- Corrección: la sombra del coche replica el contorno del sprite, desplazada 4 px.
- El HUD inferior se presenta como un salpicadero, con el velocímetro visible y centrado también en móvil.

### 0.2.4

- Corrección: «Invertir giro» invierte el sentido del volante, no la rotación del mundo. El terreno siempre se desplaza hacia abajo al avanzar, también con la opción activada; la rotación es proporcional al giro y se detiene al dejar de girar.

### 0.2.3

- El polvo se dibuja en coordenadas locales del coche: siempre sale detrás y no barre alrededor al girar la cámara.

### 0.2.2

- La PWA recarga automáticamente cuando un service worker nuevo toma el control (evita quedarse con builds antiguos en móvil).
- Prueba E2E de que el terreno no se desplaza lateralmente durante un giro sostenido.

### 0.2.1

- Corrección: al girar, la velocidad se alinea al instante con el rumbo; el terreno no se desplaza lateralmente en el top view.

### 0.2.0

- Controles móviles por gestos, sin botones en pantalla.
- Botón de actualización y versión visible en el inicio y en la pausa.
- Menú de pausa con idioma, sonido, invertir giro, actualización e info de la partida.
- Corrección: el coche permanece fijo y mirando arriba también con «Invertir giro».

### 0.1.0

- Vista superior del mapa con coche centrado y giro del terreno (opción de invertir giro).
- Coches seleccionables y creador de coches con parámetros y física propia.
- Controles móviles por gestos (un dedo acelera/gira, dos dedos frenan).
- Tiles con uniones lisas y HUD con flecha y distancia al próximo control.

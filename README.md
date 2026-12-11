<p align="center"><img src="public/assets/logo.svg" alt="Dunas de Sal" width="260" /></p>

# Dunas de Sal — Rally infinito

PWA de rally inspirada en el Dakar. Etapas procedurales **vistas desde arriba**, de ~2 minutos, con checkpoints, setup configurable, física de vehículo, gestión de daño por piezas y un presupuesto que se acaba. Al empezar se elige un rally de **1, 5, 10, 20 etapas o sin fin** y la **dificultad de los rivales**; compites contra **19 rivales** cuyos tiempos solo aparecen en la clasificación, nunca en la pista. Cada etapa es una ruta entre dos bordes opuestos, con tramos rápidos, zonas técnicas y dunas sin pista marcada. La carrera termina al completar el rally o cuando ya no puedes reparar el coche o este se rompe.

## Arranque rápido

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # build de producción en dist/ (PWA instalable)
npm run preview    # servir el build
npm run assets     # regenerar teselas y decoraciones
```

La PWA funciona offline: manifest, service worker, iconos y banco de assets se generan por código; los coches son PNG incluidos en `public/assets/cars/`.

## Controles

| Acción | Teclado | Móvil | Mando |
|---|---|---|---|
| Acelerar | W / Arriba | Mantener **un dedo** en la pantalla | RT / A |
| Frenar y marcha atrás | S / Abajo / Espacio | **Dos dedos**; soltar el dedo frena brevemente | LT / B |
| Girar | A / D o Izquierda / Derecha | **Deslizar** el dedo: izquierda/derecha | Stick izquierdo |
| Pausar | P / ESC | botón II | Start |

En móvil **no hay botones de gas/freno/giro**: todo se hace con gestos sobre la pantalla. Un dedo acelera y su desplazamiento horizontal gira (80 px ≈ media vuelta); al soltar se aplica un frenazo corto; dos dedos frenan continuamente y, desde parado, engranan la marcha atrás.

## Vista superior

El mundo se dibuja con proyección ortográfica (`src/game/render/topdown.ts`): X e Y del mundo son directamente X e Y de pantalla, sin ejes isométricos ni altura. **El coche avanza por pantalla con su sprite girado según el rumbo y la cámara lo sigue con un pequeño adelanto**; el terreno no gira. Las baldosas son cuadrados de 64 unidades; los obstáculos, decoraciones, checkpoints y la línea de meta se dibujan sobre el suelo y se ordenan por su coordenada Y para que el coche pase por delante o detrás según corresponda.

**Escala de los sprites**: 1 píxel del PNG = 1 unidad del mundo (≈0,1 m), por lo que un coche de 4 m mide 40 px de largo. Se aceptan imágenes de hasta 200×200 px (camiones incluidos): el lado mayor marca el largo del coche y, si el sprite es más ancho que alto, se gira 90° para que su frente quede arriba. El sprite se dibuja a `píxeles × VIEW_SCALE` en pantalla y su tamaño también determina el radio de colisión.

## Coches

Hay **5 modelos seleccionables** en el taller, todos sprites de 36×36 vistos desde arriba y mirando hacia arriba:

- Audi Quattro
- Peugeot 205
- Mitsubishi Pajero Evo
- Nissan Navara
- Volkswagen Touareg

`src/game/cars.ts` define los modelos y `src/game/render/carTopDown.ts` dibuja el sprite girado según el rumbo (`ángulo + 90°`, porque el frente del sprite apunta arriba). El modelo elegido se guarda en `localStorage` y se aplica tanto al coche de carrera como al del menú.

### Crear un coche

El botón **+ Crear coche**, al final de la lista, abre un modal que muestra **solo el creador**. Se introducen cuatro datos y se sube el PNG (entre 12 y 200 px por lado):

| Dato | Efecto principal |
|---|---|
| Nombre | Identifica el coche en la lista y en el HUD |
| Peso (kg) | Inercia, aceleración, frenada, desgaste y daño |
| Potencia (CV) | Empuje y velocidad máxima según la relación peso/potencia |
| Depósito (L) | Capacidad (se multiplica por el ajuste de autonomía) **y peso extra**: 1 L ≈ 0,75 kg, así que con el depósito lleno el coche pesa más y acelera/frena peor; el efecto se recalcula en cada instante a medida que se consume |
| Tracción | `FWD` subvira y pierde dirección al acelerar fuerte; `RWD` sobrevira y puede ser muy difícil de llevar con mucha potencia y poco peso; `AWD` da más agarre y tracción, a costa de consumo y desgaste |

Una vez creado, el coche **se añade a la lista** y queda seleccionado. La lista muestra solo los datos `nombre` y `peso · potencia · tracción · depósito` del coche elegido. Los coches creados se guardan en `localStorage` y se pueden elegir en futuras partidas. Cada coche (modelo o creado) tiene su propia física, derivada en `src/game/carSpec.ts` y aplicada en `src/game/physics/vehicle.ts`.

## Preparación Dakar

En el taller, antes de cada etapa, se elige gratuitamente entre **7 ajustes de coche estilo Dakar**. Los efectos se combinan multiplicativamente y varios dependen del terreno (`surfaceGrip` por superficie):

| Ajuste | Opciones | Efecto principal |
|---|---|---|
| Neumáticos | Arena / Mixto / Roca | agarre en dunas y arena frente a resistencia en piedra y barrancos |
| Presión | Baja / Media / Alta | tracción en arena y desgaste frente a velocidad en pedregales |
| Suspensión | Blanda / Media / Reforzada | absorción de dunas y baches frente a estabilidad en roca |
| Desarrollo | Corto / Medio / Largo | escala las relaciones de caja: salida y dunas frente a punta y ahorro |
| Diferencial | Libre / Central / Bloqueado | giro y desgaste frente a tracción máxima con subviraje |
| Protección | Ligera / Estándar / Reforzada | peso y aceleración frente a placas de bajos y filtro de arena (menos daño y desgaste de motor) |
| Autonomía | Ligero / Estándar / Gran autonomía | capacidad del depósito (85 / 100 / 135) frente a peso y consumo |

El desarrollo escala las relaciones reales de la caja y aplica corte de encendido por régimen; el modelo de conducción usa estos efectos en agarre, tracción, desgaste, daño por impacto, consumo y capacidad de combustible.

## Física del vehículo

Modelo dinámico de bicicleta en `src/game/physics/vehicle.ts`, no arcade:

- vector de velocidad y guiñada independientes, con **asistencia arcade** que alinea la velocidad con el morro y añade guiñada directa para girar rápido incluso a alta velocidad,
- ángulos de deslizamiento delantero/trasero, rigidez de neumático y saturación por círculo de fricción,
- transferencia de carga por aceleración/frenada y presupuesto lateral,
- bloqueo de ruedas al frenar, pérdida de dirección y marcha atrás con empuje hacia delante al acelerar,
- caja automática de 6 marchas con régimen (rpm), curva de par y cambios rápidos,
- resistencia aerodinámica (v²), rodadura por superficie y pendientes de duna; punta ~400 unidades/s (~152 km/h en el HUD) y salida 0→170 unidades/s en 2 s,
- temperatura de motor, consumo ligado a régimen y desgaste por deslizamiento,
- colisiones por impulso con restitución y enfriamiento de daño,
- **estela de polvo**: partículas que salen por detrás, se acumulan según velocidad, aspereza del terreno y patinaje, con ráfaga adicional al golpear.

## HUD de carreras

Velocímetro con aguja y zona roja, **velocidad dentro del reloj** y marcha en pequeño; telemetría de agarre, temperatura y último parcial (sin RPM ni fuerza G), barras de combustible y de las cuatro piezas, 7 testigos de aviso (combustible, motor, ruedas, suspensión, temperatura, fuera de pista, avería), **flecha pixelada arriba en el centro que apunta al siguiente control y muestra la distancia en metros** (en lugar del minimapa), badges del setup activo y **semáforo de salida** centrado. El salpicadero va abajo en escritorio y, en móvil, arriba del todo con la fila de la flecha justo debajo; el coche se mantiene a un cuarto de pantalla desde abajo. El audio incluye un **pitido breve en cada cambio de marcha** (distinto al subir y al bajar), además del motor, avisos y melodías procedurales. La pantalla de etapa completada muestra solo tiempo y premio junto a las clasificaciones (sin controles superados, presupuesto ni botones de ajustes/actualización).

## Assets procedurales

`npm run assets` genera en `public/assets/` (con `manifest.json`):

- **8 atlas de terreno** con 64 teselas cada uno (4 variantes × 16 combinaciones de bordes N/E/S/W, 80×80 con 8 px de margen): ripples de duna, estratos y grietas de roca, rodadas de tierra, tierra agrietada del desierto, guijarros y sombreado. Antes se servían cientos de PNG sueltos; agruparlos en un atlas por terreno reduce el arranque y el precache de la PWA. El renderer elige la tesela según los terrenos vecinos: los lados que siguen siendo del mismo tipo quedan **opacos hasta el borde** (unión lisa, sin costuras) y solo los lados que cambian llevan un borde orgánico con orla de hierba/arena. No se usa desenfoque: las texturas se mantienen nítidas. Si falta un atlas se generan teselas de reserva solo cuando se dibujan.
- **30 decoraciones** (10 tipos × 3 variantes, 64×64): rocas, cantos, matorrales secos, acacias, casas de adobe, camellos, personas, postes y banderas dibujados en planta, con pesos distintos dentro y fuera de pista.
- **5 coches** en `cars/` (Audi Quattro, Peugeot 205, Mitsubishi Pajero Evo, Nissan Navara y VW Touareg), sprites de 36×36.

`npm run icons` genera los iconos PWA de 192 y 512. Todo se dibuja píxel a píxel en Node sin dependencias de imagen, salvo los coches, que son archivos PNG incluidos en el proyecto.

## Mecánica de rally

- **Etapas**: rutas de un borde al opuesto (~2 min), con tramos **rápidos** (rectas largas de tierra/arena), **técnicos** (curvas cerradas y horquillas de roca, tierra y barrancos con obstáculos) y **abiertos** (franjas anchas de terreno sin pista marcada, incluida una zona de **dunas lentas** que hay que cruzar guiándose por la flecha y los controles). La pista es estrecha: 1,0-1,6 baldosas de semiancho en los tramos marcados (antes 2-3,4) y los tramos técnicos encadenan horquillas con más frecuencia.
- **Salida**: semáforo 3-2-1-¡YA! con el coche bloqueado; el cronómetro arranca en el verde.
- **Objetos del decorado**: pisar piedras pequeñas, matorrales y demás vegetación causa daño leve a ruedas y suspensión (con enfriamiento para no castigar de golpe); las rocas grandes siguen siendo colisiones fuertes.
- **Checkpoints**: puertas en orden; una flecha pixelada en la parte superior del HUD señala la siguiente e indica la distancia restante en metros. El aviso «fuera de pista» solo salta al salir realmente del corredor, no en los tramos sin marcar.
- **Colisiones**: el coche choca solo con los **píxeles no transparentes** de su sprite (`src/game/physics/collision.ts`), así que un camión con partes vacías no golpea donde no hay carrocería. Al ir marcha atrás el volante invierte su efecto sobre la guiñada, como en un coche real.
- **Meta**: línea ajedrezada perpendicular al trazado, postes y gente esperando a ambos lados; se termina al pasar bajo la línea.
- **Coche**: motor, ruedas, suspensión y depósito se desgastan; golpes y temperatura añaden daño. Una pieza a cero o sin combustible = fin.
- **Taller**: solo entre etapas. Reparaciones y repostaje con 9.000 € iniciales más premios; mínimo 15% para continuar. No permite cambiar de coche ni de setup: solo **neumáticos y presión, en dos líneas**, y tiene botón de salida. Para ver, crear o editar coches se usa el **garaje del menú inicial** o el paso de coche del asistente al empezar un rally.
- **Sin progresión**: dificultad y precios constantes; cambia el azar de la etapa.
- **Guardado**: partida (incluida la duración elegida y los tiempos ya disputados), setup, coche seleccionado, lista de coches creados con sus parámetros e imágenes, y estadísticas en `localStorage`; interfaz español/inglés.

## Rally por etapas y rivales

Al pulsar **Nueva partida** se abre un asistente en este orden: **1 / 5 / 10 / 20** o **sin fin** (el comportamiento clásico) y **dificultad** (Fácil / Normal / Difícil / Extremo; por defecto Normal, ~30 % más rápida que la configuración original; la pantalla no muestra textos sobre rivales) → **elección de coche** (mismo gestor del menú: elegir modelo, crear y editar; con botones «Volver a etapas» y «Continuar al taller») → **taller de la etapa** (reparar, repostar, neumáticos y presión) → carrera. El asistente solo se usa al empezar; al continuar una partida guardada se va directo al taller. La elección de etapas queda guardada en la partida; el taller y el HUD indican `etapa/total` cuando el rally tiene un límite. Hasta llegar al taller, el paso de coche no crea una partida guardada. Al completar la última etapa se muestra la **clasificación final** y la partida termina.

Los **19 rivales** son pilotos fijos con ritmos escalonados. Su tiempo en cada etapa se calcula de forma determinista a partir de la semilla de esa etapa y de su tiempo par: `tiempo = par × ritmo del rival × factor de dificultad × ruido ±3 %` (factores 0,85 / 0,7 / 0,6 / 0,5). No se dibujan en la pista ni interactúan con el jugador: solo aparecen sus tiempos en las clasificaciones. Todas llevan dos **pestañas**: «Etapa», ordenada por el tiempo de la etapa recién disputada, y «General», ordenada por el tiempo acumulado; ambas muestran la diferencia con el líder y resaltan la fila del jugador. Están en el resultado de cada etapa, en la clasificación final y en pantalla de fin de partida.

Al terminar un rally de etapas definidas, si el jugador queda entre los tres primeros recibe un **bono único** de 5.000 € (1º), 2.500 € (2º) o 1.000 € (3º), que se suma al presupuesto y a las estadísticas. Si las etapas se acaban antes (avería o combustible), se muestra igualmente la clasificación acumulada hasta ese momento.

## Estructura

```
src/
  core/       RNG, i18n, input (teclado/táctil/mando), audio WebAudio, storage
  game/
    cars.ts     modelos de coche y sprite superior
    carSpec.ts  parámetros, física derivada y escala del coche
    setup.ts    opciones y efectos del setup
    stage/    generador procedural, superficies y objetos del decorado
    physics/  vehicle.ts (dinámica) y car.ts (compatibilidad)
    render/   topdown, tiles, assets, carTopDown, renderer, HUD, minimapa, partículas
    systems/  desgaste, reparaciones, economía
    rally.ts  duración del rally, 19 rivales y clasificaciones
  ui/         pantallas y estilos
tests/        lógica, generador, economía, setup, dinámica, vista superior, física por coche, rally y completabilidad
scripts/      PNG comunes, iconos, assets y prueba end-to-end
```

## Estilo (DESIGN.md)

La interfaz sigue el sistema **Orange Cart** descrito en `DESIGN.md`: paleta Amazon (naranja `#FF9900`, azul marino `#232F3E`, teal `#007185` para selección y enlaces), tipografía **Source Sans 3** (y JetBrains Mono para código) cargada desde Google Fonts con respaldo del sistema, botones dorados degradados, tarjetas y entradas con borde de 1 px y radio 4-8 px, y elevación mínima (sin sombras decorativas). El fondo de la UI es **arena cálida `#F6E9D6`** en lugar del blanco y las barras de desplazamiento usan la misma paleta. Los elementos del HUD van en **cajas oscuras tipo salpicadero `#1F2429`** (texto claro, flecha, barras, telemetría y avisos), salvo el **velocímetro**, que se deja sin caja.

## Verificación

```bash
npm test       # pruebas de lógica, etapa completa, vista superior, física y coches
npm run smoke  # comprobaciones en Chrome headless, 0 errores
```

La prueba E2E cubre menú, garaje de coches, selección, creación y edición de un camión de 100×40 px con tracción RWD, configuración del rally (duración y dificultad), paso de coche del asistente (con vuelta a etapas), taller (solo neumáticos y presión), carrera, flecha de navegación, velocímetro, telemetría, testigos, pausa, guardado, salida, cambio de idioma, clasificaciones con pestañas «Etapa» y «General», clasificación final y bono de podio.

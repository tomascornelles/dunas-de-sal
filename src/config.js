// Resolución de referencia; la resolución real se calcula según la ventana y la escala.
export const VIEW_W = 320;
export const VIEW_H = 180;
export const SCALES = [1, 2, 3, 4];
export const DEFAULT_SCALE = 3;
export const TILE = 16;
export const MAP_TILES = 320;

export const ROUTE_LENGTHS = [1, 5, 10, 15, 20];
export const CHECKPOINTS_PER_STAGE = 5;

export const VEHICLE_IDS = ['moto', 'quad', 'buggy', 'rover', 'race', 'camion'];

// Orden de celdas de los atlas. Debe coincidir con tools/pixels.js; se importa desde ahí.
export const TERRAIN_IDS = [
  'sandLight', 'sandMid', 'sandDark', 'dune',
  'camino', 'caminoDesgastado', 'sombra', 'charco',
];
// 16 variantes de pista con borde según los vecinos (bits N/E/S/W).
export const ROAD_TILE_BASE = 8;
export const ROAD_TILE_COUNT = 16;
export const OBJECT_IDS = [
  'rock', 'cactus', 'palmera', 'arbusto',
  'barril', 'chatarra', 'checkpoint', 'bandera',
];
export const UI_IDS = [
  'fuel', 'wear', 'clock', 'arrowUp',
  'arrowRight', 'arrowDown', 'arrowLeft', 'checkpoint',
];
export const PROP_IDS = ['archStart', 'archFinish'];
export const PROP_CELL_W = 32;
export const PROP_CELL_H = 48;
export const PROP_COLS = 2;
export const OBJECT_CELL = 32;
export const OBJECT_COLS = 4;
export const DIRECTIONS = 8;
export const FRAMES_PER_DIRECTION = 2;
export const FRAME_W = 16;
export const FRAME_H = 24;

// Ranuras editables: cada slot es una celda (o una fila completa para vehículos).
// Los PNG generados son el valor por defecto; los del usuario los sustituyen.
const VEHICLE_NAMES = {
  moto: 'Moto', quad: 'Quad', buggy: 'Buggy',
  rover: 'Rover', race: 'Competición', camion: 'Camión',
};

export const SOUND_SLOTS = [
  { id: 'sound-engine', category: 'Sonidos', label: 'Motor' },
  { id: 'sound-hit', category: 'Sonidos', label: 'Golpe' },
  { id: 'sound-pickup', category: 'Sonidos', label: 'Recogida' },
  { id: 'sound-checkpoint', category: 'Sonidos', label: 'Checkpoint' },
  { id: 'sound-finish', category: 'Sonidos', label: 'Meta' },
  { id: 'sound-fail', category: 'Sonidos', label: 'Derrota' },
];

export function buildAssetSlots(customVehicles = []) {
  return [
  ...VEHICLE_IDS.map((id, i) => ({
    id: `vehicle-${id}`, category: 'Coches', label: VEHICLE_NAMES[id],
    sheet: 'vehicles', x: 0, y: i * 48, w: 128, h: 48,
  })),
  ...customVehicles.map((vehicle, i) => ({
    id: `vehicle-${vehicle.id}`, category: 'Coches', label: vehicle.name,
    sheet: 'vehicles', x: 0, y: (VEHICLE_IDS.length + i) * 48, w: 128, h: 48,
  })),
  ...TERRAIN_IDS.map((id, i) => ({
    id: `terrain-${id}`, category: 'Terreno', label: id,
    sheet: 'terrain', x: i * 16, y: 0, w: 16, h: 16,
  })),
  ...OBJECT_IDS.map((id, i) => ({
    id: `object-${id}`, category: 'Obstáculos', label: id,
    sheet: 'objects', x: (i % 4) * 32, y: Math.floor(i / 4) * 32, w: 32, h: 32,
  })),
  ...UI_IDS.map((id, i) => ({
    id: `ui-${id}`, category: 'Interfaz', label: id,
    sheet: 'ui', x: (i % 4) * 16, y: Math.floor(i / 4) * 16, w: 16, h: 16,
  })),
  ...PROP_IDS.map((id, i) => ({
    id: `prop-${id}`, category: 'Pista', label: id,
    sheet: 'props', x: i * PROP_CELL_W, y: 0, w: PROP_CELL_W, h: PROP_CELL_H,
  })),
  { id: 'icon-192', category: 'Iconos', label: 'PWA 192', sheet: 'icon192', w: 192, h: 192 },
  { id: 'icon-512', category: 'Iconos', label: 'PWA 512', sheet: 'icon512', w: 512, h: 512 },
  ...SOUND_SLOTS,
  ];
}

export const ASSET_SLOTS = buildAssetSlots();

// Unidades: px/s y rad/s. Fase 2; la fase 4 ajustará estos valores con la mecánica de recursos.
export const VEHICLE_STATS = {
  moto: { accel: 95, maxSpeed: 95, reverse: 30, brake: 140, turn: 2.8, drag: 1.1 },
  quad: { accel: 80, maxSpeed: 82, reverse: 28, brake: 130, turn: 2.5, drag: 1.0 },
  buggy: { accel: 85, maxSpeed: 90, reverse: 30, brake: 135, turn: 2.3, drag: 1.0 },
  rover: { accel: 60, maxSpeed: 70, reverse: 26, brake: 120, turn: 2.1, drag: 0.9 },
  race: { accel: 100, maxSpeed: 110, reverse: 32, brake: 150, turn: 2.2, drag: 1.1 },
  camion: { accel: 40, maxSpeed: 55, reverse: 24, brake: 100, turn: 1.6, drag: 0.8 },
};

// Resolución de referencia; la resolución real se calcula según la ventana y la escala.
export const VIEW_W = 320;
export const VIEW_H = 180;
export const SCALES = [1, 2, 3, 4];
export const DEFAULT_SCALE = 3;
export const TILE = 16;
export const MAP_TILES = 320;

export const ROUTE_LENGTHS = [1, 5, 10, 15, 20];
export const CHECKPOINTS_PER_STAGE = 5;

export const TERRAIN_IDS = [
  'sandLight', 'sandMid', 'sandDark', 'dune',
  'camino', 'caminoDesgastado', 'sombra', 'charco',
];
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

// Los únicos coches del juego. La imagen se sube desde el garaje (36x36).
export const CARS = [
  { id: 'audi-quattro-s1', name: 'AUDI Quattro S1' },
  { id: 'peugeot-205-t16', name: 'PEUGEOT 205 T16' },
  { id: 'mitsubishi-pajero-evo', name: 'MITSUBISHI Pajero Evo' },
  { id: 'nissan-navara', name: 'NISSAN Navara' },
  { id: 'volkswagen-touraeg', name: 'VOLKSWAGEN Touraeg' },
];
export const CAR_IMAGE_SIZE = 36;
export const CAR_BODY_WIDTH = 18;
export const CAR_COLLISION_RADIUS = 9;
export const CAR_STATS = {
  accel: 60, maxSpeed: 70, reverse: 26, brake: 120, turn: 2.1, drag: 0.9,
};

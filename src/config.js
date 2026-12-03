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
  'coin', 'wrench', 'fuelKit', 'repairKit',
];
export const UI_CELL = 16;
export const UI_COLS = 4;
export const UI_ICON_SCALE = 2;
export const PROP_IDS = ['archStart', 'archFinish'];
export const PROP_CELL_W = 32;
export const PROP_CELL_H = 48;
export const PROP_COLS = 2;
export const OBJECT_CELL = 32;
export const OBJECT_COLS = 4;
// El atlas tiene celdas de 32 px, pero se dibujan a tamaño de un tile.
export const OBJECT_DRAW_SIZE = 16;
export const VILLAGE_IDS = ['village1', 'village2', 'village3'];
export const VILLAGE_CELL = 96;
export const VILLAGE_COLS = 3;
export const LARGE_OBSTACLE_IDS = ['mountain', 'ravine', 'dune'];
export const LARGE_OBSTACLE_CELL = 96;
export const LARGE_OBSTACLE_SIZES = [96, 80, 64];

// Nombres de los coches iniciales; el garaje lee los PNG de assets/vehicles/.
export const DEFAULT_CAR_NAMES = [
  'AUDI Quattro S1',
  'PEUGEOT 205 T16',
  'MITSUBISHI Pajero Evo',
  'NISSAN Navara',
  'VOLKSWAGEN Touraeg',
];
export const CAR_IMAGE_SIZE = 36;
export const CAR_BODY_WIDTH = 18;
export const CAR_COLLISION_RADIUS = 9;
export const KMH_PER_PX = 1;
export const CAR_STATS = {
  accel: 150, maxSpeed: 189, reverse: 40, brake: 170, turn: 2.0, drag: 0.9,
};

export function carIdFromName(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

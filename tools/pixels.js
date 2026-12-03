// Fuente de verdad de los pixelart.
// Cada caracter es un color de PALETTE; '.' es transparente (o color base en grid).
// grid(fill, filas) rellena con `fill` y recorta/padea a 16 columnas.
import {
  TERRAIN_IDS, OBJECT_IDS, UI_IDS, PROP_IDS, ROAD_TILE_COUNT,
  VILLAGE_IDS, LARGE_OBSTACLE_IDS,
} from '../src/config.js';

export const TERRAIN_ORDER = TERRAIN_IDS;
export const OBJECT_ORDER = OBJECT_IDS;
export const UI_ORDER = UI_IDS;
export const PROP_ORDER = PROP_IDS;
export const VILLAGE_ORDER = VILLAGE_IDS;
export const LARGE_OBSTACLE_ORDER = LARGE_OBSTACLE_IDS;

// Placeholders de 96x96 en celdas de 96x96 (la montaña ocupa 6x6 tiles,
// el barranco 5x5 y la duna 4x4). Editables a mano en Aseprite.
export const LARGE_OBSTACLE_RECTS = [
  [
    ['s', 4, 82, 88, 10], ['r', 16, 40, 64, 44], ['r', 28, 22, 40, 22],
    ['r', 40, 8, 16, 16], ['k', 44, 20, 8, 60], ['b', 40, 12, 16, 8],
    ['d', 8, 70, 80, 12],
  ],
  [
    ['d', 0, 24, 96, 48], ['k', 8, 32, 80, 32], ['s', 12, 40, 72, 16],
    ['r', 4, 18, 88, 8], ['r', 4, 68, 88, 8], ['a', 24, 44, 48, 8],
  ],
  [
    ['d', 8, 52, 80, 28], ['m', 4, 40, 88, 26], ['l', 20, 24, 56, 20],
    ['s', 30, 14, 36, 10], ['b', 36, 8, 24, 6],
  ],
];

// Poblados placeholder de 96x96: casas de 3x2 o 2x2 tiles (48x32 / 32x32 px).
// Formato de casa: [x, y, tilesAncho, tilesAlto, colorTejado].
function buildVillage(layout) {
  const rects = [];
  for (const [hx, hy, tilesWide, tilesHigh, roof] of layout) {
    const width = tilesWide * 16;
    const height = tilesHigh * 16;
    rects.push(['s', hx + 3, hy + height - 4, width, 4]);
    rects.push(['b', hx, hy + 8, width, height - 8]);
    rects.push([roof, hx - 2, hy, width + 4, 12]);
    rects.push(['k', hx + Math.floor(width / 2) - 4, hy + height - 14, 8, 14]);
    rects.push(['w', hx + 4, hy + 13, 6, 6]);
  }
  return rects;
}

export const VILLAGE_RECTS = [
  [[4, 44, 3, 2, 'r'], [52, 40, 2, 2, 'D'], [20, 6, 3, 2, 'A']],
  [[2, 6, 2, 2, 'r'], [40, 6, 3, 2, 'D'], [6, 48, 3, 2, 'A'], [56, 48, 2, 2, 'r']],
  [[0, 4, 2, 2, 'r'], [32, 4, 2, 2, 'D'], [64, 4, 2, 2, 'A'],
    [4, 40, 3, 2, 'r'], [56, 40, 2, 2, 'D'], [28, 60, 2, 2, 'A']],
].map(buildVillage);

// Variantes de pista: el borde aparece solo hacia el lado sin pista contigua.
export const ROAD_TILES = (() => {
  const tiles = [];
  for (let mask = 0; mask < ROAD_TILE_COUNT; mask += 1) {
    const rows = Array.from({ length: 16 }, () => Array(16).fill('b'));
    const set = (x, y, color) => {
      if (x >= 0 && x < 16 && y >= 0 && y < 16) rows[y][x] = color;
    };
    const bands = [
      { present: mask & 1, paint: (depth, x) => set(x, depth, 'm') },
      { present: mask & 2, paint: (depth, y) => set(15 - depth, y, 'm') },
      { present: mask & 4, paint: (depth, x) => set(x, 15 - depth, 'm') },
      { present: mask & 8, paint: (depth, y) => set(depth, y, 'm') },
    ];

    for (const band of bands) {
      if (band.present) continue;
      for (let i = 0; i < 16; i += 1) {
        const thickness = i >= 2 && i <= 13 ? 2 : i >= 1 && i <= 14 ? 1 : 0;
        for (let depth = 0; depth < thickness; depth += 1) band.paint(depth, i);
      }
    }
    tiles.push(rows.map((row) => row.join('')));
  }
  return tiles;
})();

// Decoración de pista en celdas de 32x48: [color, x, y, ancho, alto].
export const PROPS = {
  archStart: [
    ['k', 4, 14, 7, 34], ['w', 5, 15, 5, 32], ['s', 5, 15, 2, 32],
    ['k', 21, 14, 7, 34], ['w', 22, 15, 5, 32], ['s', 22, 15, 2, 32],
    ['k', 2, 8, 28, 9], ['w', 3, 9, 26, 7], ['s', 3, 13, 26, 3],
    ['g', 4, 10, 5, 5], ['G', 5, 11, 3, 3],
    ['g', 23, 10, 5, 5], ['G', 24, 11, 3, 3],
    ['W', 14, 10, 4, 4],
  ],
  archFinish: [
    ['k', 4, 14, 7, 34], ['w', 5, 15, 5, 32], ['s', 5, 15, 2, 32],
    ['k', 21, 14, 7, 34], ['w', 22, 15, 5, 32], ['s', 22, 15, 2, 32],
    ['k', 2, 8, 28, 9], ['W', 3, 9, 26, 7],
    ['k', 3, 9, 4, 3], ['k', 11, 9, 4, 3], ['k', 19, 9, 4, 3],
    ['k', 7, 12, 4, 3], ['k', 15, 12, 4, 3], ['k', 23, 12, 4, 3],
    ['o', 14, 15, 4, 4],
  ],
};

export const CHAR_TO_COLOR = {
  '.': null,
  k: 'ink',
  s: 'shadow',
  r: 'rock',
  d: 'sandDark',
  m: 'sandMid',
  l: 'sandLight',
  b: 'bone',
  R: 'red',
  D: 'redDark',
  A: 'blue',
  a: 'blueDark',
  g: 'cactus',
  G: 'cactusDark',
  o: 'gold',
  w: 'wood',
  W: 'white',
};

const grid = (fill, rows) => {
  const padded = rows.map((row) => (row.replaceAll('.', fill) + fill.repeat(16)).slice(0, 16));
  while (padded.length < 16) padded.push(fill.repeat(16));
  return padded;
};

export const TERRAIN = {
  sandLight: grid('l', [
    '....m...........', '........b.......', '................', '..m.............',
    '................', '..........m.....', '................', '.......b........',
    '................', '.............m..', '................', '.b..............',
    '................', '.......m........', '................', '..............b.',
  ]),
  sandMid: grid('m', [
    '....d...........', '................', '..l.............', '..........d.....',
    '................', '.......l........', '................', '.............d..',
    '................', '.d..............', '................', '..........l.....',
    '................', '..l.............', '................', '..........d.....',
  ]),
  sandDark: grid('d', [
    '....s...........', '................', '..m.............', '..........s.....',
    '................', '.......m........', '................', '.............s..',
    '................', '.s..............', '................', '..........m.....',
    '................', '..m.............', '................', '..........s.....',
  ]),
  dune: grid('m', [
    '................', '................', '..........ll....', '.........llll...',
    '........lllsll..', '.......lllll....', '......llslll....', '.....llllll.....',
    '....llllsll.....', '...lllllll......', '..llllsll.......', '.llllllll.......',
    'lllllll.........', 'llllll..........', 'llll............', 'll..............',
  ]),
  camino: grid('b', [
    '.....l..........', '............m...', '................', '..........l.....',
    '...m............', '................', '.............l..', '................',
    '.l..............', '................', '.......m........', '................',
    '..............l.', '................', '....m...........', '..........l.....',
  ]),
  caminoDesgastado: grid('l', [
    '........m.......', '................', '..m.............', '................',
    '.............m..', '................', '.......m........', '................',
    '..............m.', '................', '.m..............', '................',
    '..........m.....', '................', '................', '....m...........',
  ]),
  sombra: grid('d', [
    '..ssss....ssss..', '..ssssss..ssss..', '.ssssssss.sssss.', '.ssssssssssssss.',
    '.ssssssssssssss.', '.ssssssssssssss.', '..ssssssssssss..', '..ssssssssssss..',
    '...ssssssssss...', '...ssssssssss...', '....ssssssss....', '.....ssssss.....',
    '................', '................', '................', '................',
  ]),
  charco: grid('m', [
    '................', '.....llllll.....', '...llAAAAAAll...', '..lAAAAAAAAAAl..',
    '.lAAAaaaaAAAAl..', '.lAAaaaaaaaAAl..', 'lAAaaaaaaaaAAl..', 'lAAaaaaaaaaaAl..',
    'lAAAaaaaaaaAAl..', '.lAAAAaaAAAAl...', '.lAAAAAAAAAAl...', '..lAAAAAAAAl....',
    '...llAAAAAll....', '.....llllll.....', '................', '................',
  ]),
};

export const OBJECTS = {
  rock: grid('.', [
    '................', '................', '................', '......kkkk......',
    '....kkrrrrkk....', '...krrrrrrrrk...', '..krrssrrrrrrk..', '..krrssrrrrrrk..',
    '.krrrrrrrrrrrrk.', '.krrrrrrrrrrrrk.', '.krrrrrrrrrrrrk.', '..kkrrrrrrrrkk..',
    '...kkkkkkkkkk...', '................', '................', '................',
  ]),
  cactus: grid('.', [
    '................', '.......gg.......', '......gGGg......', '......gGGg......',
    '.gg...gGGg......', 'gGGg..gGGg......', 'gGGg..gGGg......', 'gGGgggGGg.......',
    '.gGGGGGGg.......', '...gGGg.........', '...gGGg.........', '...gGGg.........',
    '...gGGg.........', '...kGGk.........', '....kk..........', '................',
  ]),
  palmera: grid('.', [
    '................', '.....gggggg.....', '...ggGGGGGGgg...', '..gGGGGGGGGGGg..',
    '.gGGggGGGGggGGg.', '..gGggGGGGggGg..', '...g..GGGG..g...', '......wWw.......',
    '......wWw.......', '......wWw.......', '......wWw.......', '......wWw.......',
    '......wWw.......', '.....wwWww......', '................', '................',
  ]),
  arbusto: grid('.', [
    '................', '................', '................', '................',
    '.......gg.......', '.....gggGGg.....', '...ggGGGGGGgg...', '..gGGggGGggGGg..',
    '.gGGGgGGGGgGGGg.', '.gGGGGGGGGGGGGg.', '..gGGGGGGGGGGg..', '...ggGGGGGGgg...',
    '.....kggggk.....', '......kkkk......', '................', '................',
  ]),
  barril: grid('.', [
    '................', '................', '.....kkkkkk.....', '....kooooook....',
    '...koWoooWok....', '...koWoooWok....', '...koWoooWok....', '...koWoooWok....',
    '...koWoooWok....', '...koWoooWok....', '...koWoooWok....', '...koWoooWok....',
    '...kooooook.....', '....kkkkkk......', '................', '................',
  ]),
  chatarra: grid('.', [
    '................', '................', '................', '...kk...........',
    '..krrk....kk....', '..krrkk..krrk...', '...krrkkkrrrk...', '....krrrrrrk....',
    '...krrssrrrrk...', '..krrsssrrrrk...', '..krrrrssrrrk...', '...kkrrrrrrkk...',
    '......kkkkkk....', '................', '................', '................',
  ]),
  checkpoint: grid('.', [
    '................', '..wk............', '..wk............', '..wk............',
    '..wkWWWWWWWWW...', '..wkWkkWkkWkkW..', '..wkWWWWWWWWW...', '..wkWkkWkkWkkW..',
    '..wkWWWWWWWWW...', '..wkWkkWkkWkkW..', '..wkWWWWWWWWW...', '..wk............',
    '..wk............', '..wk............', '..kk............', '................',
  ]),
  bandera: grid('.', [
    '................', '..wk............', '..wk............', '..wk............',
    '..wkWWWWWWWWWWW.', '..wkWkkWkkWkkWk.', '..wkWWWWWWWWWWW.', '..wkWkkWkkWkkWk.',
    '..wkWWWWWWWWWWW.', '..wkWkkWkkWkkWk.', '..wkWWWWWWWWWWW.', '..wk............',
    '..wk............', '..wk............', '..kk............', '................',
  ]),
};

export const UI_ICONS = {
  fuel: grid('.', [
    '................', '.....kkkkk......', '....koaaaok.....', '....koWoWok.....',
    '....koaaaok.....', '....koWoWok.....', '....koaaaok.....', '....kkkkkkk.....',
    '.....kooo.......', '.....kooo.......', '.....kooo.......', '.....kkkk.......',
    '................', '................', '................', '................',
  ]),
  wear: grid('.', [
    '................', '.....kRRk.......', '....kRRRRk......', '...kRkRRRk......',
    '...kRRkRRk......', '...kRRRRk.......', '....kRRRk.......', '.....kRk........',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
  ]),
  clock: grid('.', [
    '................', '.....kkkkk......', '...kkbbbbbkk....', '..kbbbbkbbbbk...',
    '.kbbkbbbkbbbk...', '.kbbbbkbbbkbbk...', '.kbbkbbbkbbbk...', '.kbbbbkbbkbbk....',
    '..kbbbbkbbbbk...', '...kkbbbbbkk....', '.....kkkkk......', '................',
    '................', '................', '................', '................',
  ]),
  arrowUp: grid('.', [
    '.......WW.......', '......WWWW......', '.....WWWWWW.....', '....WWWWWWWW....',
    '.......WW.......', '.......WW.......', '.......WW.......', '.......WW.......',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
  ]),
  arrowRight: grid('.', [
    '................', '.......WW.......', '.......WWW......', '.......WWWW.....',
    'WWWWWWWWWWWWWW..', '.......WWWW.....', '.......WWW......', '.......WW.......',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
  ]),
  arrowDown: grid('.', [
    '.......WW.......', '.......WW.......', '.......WW.......', '.......WW.......',
    '....WWWWWWWW....', '.....WWWWWW.....', '......WWWW......', '.......WW.......',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
  ]),
  arrowLeft: grid('.', [
    '................', '.......WW.......', '......WWW.......', '.....WWWW.......',
    '..WWWWWWWWWWWWWW', '.....WWWW.......', '......WWW.......', '.......WW.......',
    '................', '................', '................', '................',
    '................', '................', '................', '................',
  ]),
  checkpoint: grid('.', [
    '................', '..wk............', '..wk............', '..wkWWWWWWWWW...',
    '..wkWkkWkkWkkW..', '..wkWWWWWWWWW...', '..wkWkkWkkWkkW..', '..wkWWWWWWWWW...',
    '..wk............', '..wk............', '..kk............', '................',
    '................', '................', '................', '................',
  ]),
  coin: grid('.', [
    '................', '.....kkkkkk.....', '...kkooooookk...', '..koowwwwook....',
    '..kowwooowok....', '..koowoooook....', '..kooowooook....', '..koooooooook...',
    '..koowoooook....', '..kowwooowok....', '..koowwwwook....', '...kkooooookk...',
    '.....kkkkkk.....',
  ]),
  wrench: grid('.', [
    '................', '.....kk..kk.....', '....kbb..bbk....', '....kb....bk....',
    '....kb....bk....', '.....kb..bk.....', '......kbbk......', '.......kk.......',
    '.......kbbk.....', '.......kbbk.....', '.......kbbk.....', '.......kssk.....',
    '.......kssk.....', '........kk......',
  ]),
  fuelKit: grid('.', [
    '................', '......kkkk......', '......k..k......', '.....kRRRRk.....',
    '....kRRRRRRk....', '....kRrooRRk....', '....kRrooRRk....', '....kRRRRRRk....',
    '....kRRRRRRk....', '....kRRRRRRk....', '....kkkkkkkk....',
  ]),
  repairKit: grid('.', [
    '................', '......kkkk......', '.....kbbbbk.....', '......kbbk......',
    '....kkkkkkkk....', '....kwwwwwwk....', '....kwRRRRwk....', '....kwRwwRwk....',
    '....kwRRRRwk....', '....kwwwwwwk....', '....kkkkkkkk....',
  ]),
};

// Icono de app: 32x32 en rectas [color, x, y, ancho, alto].
export const APP_ICON_RECTS = [
  ['A', 0, 0, 32, 14],
  ['o', 22, 3, 7, 7],
  ['l', 0, 14, 32, 5],
  ['m', 0, 19, 32, 6],
  ['d', 0, 25, 32, 7],
  ['s', 5, 16, 12, 2],
  ['R', 12, 21, 8, 4],
  ['k', 11, 20, 10, 1],
  ['W', 18, 21, 2, 1],
];

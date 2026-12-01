import { MAP_TILES, TILE } from './config.js';
import { viewport } from './viewport.js';

let cachedWorld = null;
let cachedLayer = null;

// La capa de pista se dibuja una sola vez por mundo (320x320 px, un tile = un px).
function roadLayer(world) {
  if (cachedWorld === world) return cachedLayer;
  const layer = document.createElement('canvas');
  layer.width = MAP_TILES;
  layer.height = MAP_TILES;
  const ctx = layer.getContext('2d');
  ctx.fillStyle = '#1b1610';
  ctx.fillRect(0, 0, MAP_TILES, MAP_TILES);
  ctx.fillStyle = '#d9a441';
  for (let i = 0; i < world.road.length; i += 1) {
    if (world.road[i]) ctx.fillRect(i % MAP_TILES, Math.floor(i / MAP_TILES), 1, 1);
  }
  cachedWorld = world;
  cachedLayer = layer;
  return layer;
}

function marker(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}

// Vista cenital de toda la etapa para depurar el trazado y los elementos.
export function renderDevMap(ctx, world, stage, vehicle) {
  const { width, height } = viewport;
  ctx.fillStyle = '#100d0a';
  ctx.fillRect(0, 0, width, height);

  const size = Math.min(width, height) - 28;
  const originX = Math.round((width - size) / 2);
  const originY = Math.round((height - size) / 2 + 8);
  const scale = size / MAP_TILES;
  const toX = (worldX) => originX + (worldX / TILE) * scale;
  const toY = (worldY) => originY + (worldY / TILE) * scale;

  ctx.fillStyle = '#2a2016';
  ctx.fillRect(originX - 2, originY - 2, size + 4, size + 4);
  ctx.drawImage(roadLayer(world), originX, originY, size, size);

  // Solo checkpoints, muy destacados; los recursos no se dibujan en el mapa dev.
  world.checkpoints.forEach((checkpoint, index) => {
    const px = toX(checkpoint.x);
    const py = toY(checkpoint.y);
    const current = index === stage.checkpointIndex;
    const color = checkpoint.passed ? '#7cff6b' : current ? '#ffe14a' : '#ff5a5a';
    if (current) {
      ctx.fillStyle = 'rgba(255,225,74,0.25)';
      ctx.fillRect(Math.round(px - 8), Math.round(py - 8), 16, 16);
    }
    ctx.fillStyle = '#100d0a';
    ctx.fillRect(Math.round(px - 5), Math.round(py - 5), 10, 10);
    marker(ctx, px, py, 7, color);
    ctx.fillStyle = '#100d0a';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), px, py + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  });
  marker(ctx, toX(world.start.x), toY(world.start.y), 6, '#7cff6b');
  marker(ctx, toX(world.finish.x), toY(world.finish.y), 6, '#ff5252');

  ctx.save();
  ctx.translate(toX(vehicle.x), toY(vehicle.y));
  ctx.rotate(vehicle.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4, 5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f5e3b3';
  ctx.font = '8px monospace';
  ctx.fillText('MAPA COMPLETO · D/ESC VOLVER', 6, 10);
  ctx.fillText(`ETAPA ${stage.stageNumber} · SEMILLA ${world.seed}`, 6, height - 6);
}

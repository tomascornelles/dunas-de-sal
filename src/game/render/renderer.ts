import { hash2, mulberry32 } from '../../core/rng';
import { type CarState, type Checkpoint, type StageData } from '../types';
import { VIEW_SCALE, worldRotationForHeading, type Camera } from './topdown';
import { createTileSprites, TILE_SPRITE_SIZE, type TileSprites } from './tiles';
import { PROP_KINDS, type Assets, type PropKind } from './assets';
import { drawCarTopDown } from './carTopDown';

const PROP_WEIGHTS: Record<'offroad' | 'track' | 'wall', Partial<Record<PropKind, number>>> = {
  offroad: { boulder: 3, rock: 4, shrub: 3, tuft: 3, acacia: 2, house: 0.7, camel: 0.6, person: 0.6, post: 0.8, flag: 0.4 },
  track: { boulder: 1, rock: 4, shrub: 1, tuft: 1, acacia: 0.3, post: 1, flag: 0.5 },
  wall: { boulder: 2, rock: 4 },
};

function pickProp(roll: number, surface: number): PropKind {
  const group = surface === 0 ? 'offroad' : surface === 6 ? 'wall' : 'track';
  const weights = PROP_WEIGHTS[group];
  const total = Object.values(weights).reduce<number>((a, b) => a + (b ?? 0), 0);
  let r = roll * total;
  for (const kind of PROP_KINDS) {
    r -= weights[kind] ?? 0;
    if (r <= 0) return kind;
  }
  return 'rock';
}

/** Partículas en coordenadas locales del coche: +y siempre es "detrás" en pantalla. */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

type Drawable =
  | { depth: number; kind: 'rock'; index: number }
  | { depth: number; kind: 'car' }
  | { depth: number; kind: 'prop'; propKind: PropKind; variant: number; wx: number; wy: number };

/** Rectángulo del mundo actualmente visible (con margen), en unidades del mundo. */
interface ViewBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private sprites: TileSprites = createTileSprites();
  private camera: Camera = { x: 0, y: 0 };
  private particles: Particle[] = [];
  private rng = mulberry32(0x5eed);
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement, private assets: Assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  reset(car: CarState): void {
    this.camera.x = car.x;
    this.camera.y = car.y;
    this.particles = [];
  }

  follow(car: CarState, _dt: number): void {
    // El coche se queda exactamente en el centro: gira y se desplaza el terreno.
    this.camera.x = car.x;
    this.camera.y = car.y;
  }

  updateParticles(_stage: StageData, car: CarState, dt: number): void {
    const intensity = Math.max(car.dust, car.wheelspin * 0.9);
    if (car.speed > 35 && intensity > 0.08) {
      const count = Math.min(5, Math.floor(intensity * 4) + 1);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: (this.rng() - 0.5) * 26,
          y: 26 + this.rng() * 14,
          vx: (this.rng() - 0.5) * 50,
          vy: 30 + this.rng() * 70,
          life: 0.9 + this.rng() * 0.8, maxLife: 1.7,
        });
      }
    }
    if (car.shake > 0.3 && this.rng() < 0.35) {
      for (let i = 0; i < 5; i++) {
        this.particles.push({
          x: (this.rng() - 0.5) * 45,
          y: (this.rng() - 0.5) * 45,
          vx: (this.rng() - 0.5) * 90, vy: (this.rng() - 0.5) * 90,
          life: 0.8 + this.rng() * 0.6, maxLife: 1.4,
        });
      }
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-400);
  }

  render(stage: StageData, car: CarState): void {
    const ctx = this.ctx;
    const shake = car.shake * 7;
    const cx = this.width / 2 + (this.rng() - 0.5) * shake;
    const cy = this.height / 2 + (this.rng() - 0.5) * shake;
    const cam = this.camera;

    // Fondo bajo los parches de terreno (bordes orgánicos semitransparentes).
    ctx.fillStyle = '#b59262';
    ctx.fillRect(0, 0, this.width, this.height);

    // El rumbo del mundo se alinea con arriba en pantalla: giro = -(rumbo + 90°).
    const rot = worldRotationForHeading(car.angle);
    const co = Math.cos(rot), si = Math.sin(rot);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [sx, sy] of [[0, 0], [this.width, 0], [0, this.height], [this.width, this.height]]) {
      const dx = (sx - cx) / VIEW_SCALE;
      const dy = (sy - cy) / VIEW_SCALE;
      const wx = cam.x + dx * co + dy * si;
      const wy = cam.y - dx * si + dy * co;
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
      minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
    }
    const bounds: ViewBounds = { minX, minY, maxX, maxY };
    const tile = stage.tileSize;
    const minTx = Math.max(0, Math.floor(minX / tile) - 1);
    const maxTx = Math.min(stage.grid - 1, Math.ceil(maxX / tile) + 1);
    const minTy = Math.max(0, Math.floor(minY / tile) - 1);
    const maxTy = Math.min(stage.grid - 1, Math.ceil(maxY / tile) + 1);

    const zero: Camera = { x: 0, y: 0 };
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.translate(-cam.x * VIEW_SCALE, -cam.y * VIEW_SCALE);

    const drawables: Drawable[] = [];
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const idx = ty * stage.grid + tx;
        const surface = stage.tiles[idx] as CarState['lastSurface'];
        const p = { x: tx * tile * VIEW_SCALE, y: ty * tile * VIEW_SCALE };
        const roll = hash2(tx, ty, stage.seed);
        const variant = Math.floor(roll * 4) % 4;
        const same = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < stage.grid && ny < stage.grid
          && stage.tiles[ny * stage.grid + nx] === surface;
        const mask = (same(tx, ty - 1) ? 0 : 1) | (same(tx + 1, ty) ? 0 : 2)
          | (same(tx, ty + 1) ? 0 : 4) | (same(tx - 1, ty) ? 0 : 8);
        const sprite = this.assets.tile(surface, variant, mask) ?? this.sprites[surface][mask * 4 + variant];
        // Cada tesela es un parche con margen: se solapan y sus bordes se mezclan.
        const pad = (TILE_SPRITE_SIZE - tile) / 2;
        ctx.drawImage(sprite, p.x - pad * VIEW_SCALE, p.y - pad * VIEW_SCALE,
          TILE_SPRITE_SIZE * VIEW_SCALE, TILE_SPRITE_SIZE * VIEW_SCALE);

        const chance = surface === 0 ? 0.14 : surface === 6 ? 0.06 : 0.02;
        const propRoll = hash2(tx + 131, ty - 77, stage.seed ^ 0x51ed);
        if (propRoll < chance) {
          const propKind = pickProp(hash2(tx + 7, ty - 3, stage.seed), surface);
          const propVariant = Math.floor(hash2(tx - 19, ty + 5, stage.seed) * 3) % 3;
          const jitter = (hash2(tx, ty, stage.seed ^ 0x99) - 0.5) * tile * 0.5;
          drawables.push({
            depth: ty * tile + tile / 2 - jitter,
            kind: 'prop', propKind, variant: propVariant,
            wx: (tx + 0.5) * tile + jitter, wy: (ty + 0.5) * tile - jitter,
          });
        }
      }
    }

    for (const cp of stage.checkpoints) {
      if (cp.finish) this.drawFinish(cp, bounds);
      else this.drawCheckpoint(cp.index, cp.x, cp.y, cp.r, car, bounds);
    }

    for (let i = 0; i < stage.obstacles.length; i++) {
      const o = stage.obstacles[i];
      if (Math.abs(o.x - cam.x) > 1800 || Math.abs(o.y - cam.y) > 1800) continue;
      drawables.push({ depth: o.y, kind: 'rock', index: i });
    }
    drawables.push({ depth: car.y, kind: 'car' });
    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) {
      if (item.kind === 'rock') this.drawRock(stage, stage.obstacles[item.index], bounds);
      else if (item.kind === 'prop') this.drawProp(item.propKind, item.variant, item.wx, item.wy, bounds);
      else drawCarTopDown(ctx, car, zero, 0, 0, this.assets.getCarImage(), this.assets.getCarSize(), true);
    }

    ctx.restore();
    // El polvo se dibuja en pantalla, detrás del coche, sin seguir el giro del mundo.
    this.drawParticles(cx, cy);
  }

  /** Los dibujos van dentro de la transformación del mundo: coordenadas = mundo * VIEW_SCALE. */
  private inView(x: number, y: number, bounds: ViewBounds, margin: number): boolean {
    return x >= bounds.minX - margin && x <= bounds.maxX + margin
      && y >= bounds.minY - margin && y <= bounds.maxY + margin;
  }

  private drawCheckpoint(index: number, x: number, y: number, r: number, car: CarState, bounds: ViewBounds): void {
    if (!this.inView(x, y, bounds, r + 100 / VIEW_SCALE)) return;
    const ctx = this.ctx;
    const px = x * VIEW_SCALE, py = y * VIEW_SCALE;
    const done = index < car.checkpointIndex;
    const next = index === car.checkpointIndex;
    const color = done ? 'rgba(120,220,140,0.55)' : next ? 'rgba(255,180,70,0.9)' : 'rgba(200,200,200,0.28)';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = next ? 3 : 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(px, py, r * VIEW_SCALE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (next) {
      ctx.strokeStyle = 'rgba(30,25,20,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 56);
      ctx.stroke();
      ctx.fillStyle = '#ff9838';
      ctx.beginPath();
      ctx.moveTo(px, py - 56);
      ctx.lineTo(px + 22, py - 48);
      ctx.lineTo(px, py - 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFinish(cp: Checkpoint, bounds: ViewBounds): void {
    if (!this.inView(cp.x, cp.y, bounds, cp.r + 100 / VIEW_SCALE)) return;
    const ctx = this.ctx;
    const center = { x: cp.x * VIEW_SCALE, y: cp.y * VIEW_SCALE };

    // Línea ajedrezada perpendicular al trazado, vista desde arriba.
    const nx = -cp.ty;
    const ny = cp.tx;
    const half = cp.r * 0.75 * VIEW_SCALE;
    const thickness = 12;
    const squares = 12;
    ctx.save();
    for (let i = 0; i < squares; i++) {
      const t = (i + 0.5) / squares;
      const bx = center.x + nx * half * (t * 2 - 1);
      const by = center.y + ny * half * (t * 2 - 1);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(ny, nx));
      ctx.fillStyle = i % 2 === 0 ? '#1a1512' : '#f2e8d2';
      ctx.fillRect(-half / squares, -thickness / 2, (2 * half) / squares + 0.5, thickness);
      ctx.restore();
    }
    ctx.restore();

    for (let i = 0; i < 6; i++) {
      const img = this.assets.prop('person', i % 3);
      if (!img) continue;
      const side = i < 3 ? 1 : -1;
      const along = (i % 3 - 1) * cp.r * 0.5;
      const px = cp.x + nx * side * (cp.r * 0.7) + cp.tx * along;
      const py = cp.y + ny * side * (cp.r * 0.7) + cp.ty * along;
      ctx.drawImage(img, px * VIEW_SCALE - 22, py * VIEW_SCALE - 22, 44, 44);
    }
  }

  private drawProp(kind: PropKind, variant: number, wx: number, wy: number, bounds: ViewBounds): void {
    const img = this.assets.prop(kind, variant);
    if (!img || !this.inView(wx, wy, bounds, 60 / VIEW_SCALE)) return;
    const px = wx * VIEW_SCALE, py = wy * VIEW_SCALE;
    const s = 46;
    this.ctx.drawImage(img, px - s / 2, py - s / 2, s, s);
  }

  private drawRock(stage: StageData, o: { x: number; y: number; r: number }, bounds: ViewBounds): void {
    if (!this.inView(o.x, o.y, bounds, o.r + 100 / VIEW_SCALE)) return;
    const ctx = this.ctx;
    const px = o.x * VIEW_SCALE, py = o.y * VIEW_SCALE;
    const r = o.r * VIEW_SCALE;
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(px + 4, py + 4, r * 1.15, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = r * (0.75 + hash2(Math.floor(o.x + i), Math.floor(o.y), stage.seed) * 0.4);
      const cx = px + Math.cos(a) * rr;
      const cy = py + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.closePath();
    ctx.fillStyle = '#5d574f';
    ctx.fill();
    ctx.strokeStyle = '#39352f';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawParticles(cx: number, cy: number): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const sp = { x: cx + p.x * VIEW_SCALE, y: cy + p.y * VIEW_SCALE };
      const k = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = `rgba(238,214,172,${k * 0.3})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3 + (1 - k) * 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

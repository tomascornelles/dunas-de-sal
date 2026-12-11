import { CAR_MODELS, DEFAULT_CAR_ID, carModelFile, isCarModelId, type CarModelId } from '../cars';
import type { CarMask } from '../physics/collision';
import { SURFACE, type SurfaceCode } from '../types';

export const PROP_KINDS = ['boulder', 'rock', 'shrub', 'tuft', 'acacia', 'house', 'camel', 'person', 'post', 'flag'] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/** Recorte de un atlas: 4 variantes en columnas, 16 máscaras en filas. */
export interface TileSprite {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const TILE_SIZE = 80;
const ATLAS_VARIANTS = 4;

const SURFACE_NAMES: Record<SurfaceCode, string> = {
  [SURFACE.OFFROAD]: 'offroad',
  [SURFACE.DIRT]: 'dirt',
  [SURFACE.ROCK]: 'rock',
  [SURFACE.SAND]: 'sand',
  [SURFACE.DUNE]: 'dune',
  [SURFACE.RAVINE]: 'ravine',
  [SURFACE.WALL]: 'wall',
  [SURFACE.UNMARKED]: 'unmarked',
};

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export class Assets {
  private atlases: Partial<Record<SurfaceCode, HTMLImageElement>> = {};
  private props: Partial<Record<PropKind, (CanvasImageSource | null)[]>> = {};
  private models: Partial<Record<CarModelId, HTMLImageElement>> = {};
  private customCar: HTMLImageElement | null = null;
  private customCarUrl: string | null = null;
  private modelId: CarModelId = DEFAULT_CAR_ID;
  private maskCache: { image: CanvasImageSource; mask: CarMask } | null = null;
  ready = false;

  /** Tamaño en píxeles del sprite en uso: 1 px = 1 unidad del mundo. */
  getCarSize(): { width: number; height: number } {
    const image = this.customCar ?? this.models[this.modelId];
    if (!image) return { width: 36, height: 36 };
    return { width: image.naturalWidth, height: image.naturalHeight };
  }

  async load(base = './assets'): Promise<void> {
    const codes = Object.keys(SURFACE_NAMES).map(Number) as SurfaceCode[];
    const jobs: Promise<void>[] = [];
    for (const code of codes) {
      const name = SURFACE_NAMES[code];
      jobs.push(loadImage(`${base}/tiles/${name}-atlas.png`).then((img) => {
        if (img) this.atlases[code] = img;
      }));
    }
    for (const kind of PROP_KINDS) {
      const list: (CanvasImageSource | null)[] = new Array(3).fill(null);
      this.props[kind] = list;
      for (let v = 0; v < 3; v++) {
        jobs.push(loadImage(`${base}/props/${kind}-${v}.png`).then((img) => { list[v] = img; }));
      }
    }
    for (const model of CAR_MODELS) {
      jobs.push(loadImage(`${base}/cars/${model.file}`).then((img) => {
        if (img) this.models[model.id] = img;
      }));
    }
    await Promise.all(jobs);
    this.ready = true;
  }

  tile(code: SurfaceCode, variant: number, mask = 0): TileSprite | null {
    const image = this.atlases[code];
    if (!image) return null;
    return {
      image,
      sx: (variant % ATLAS_VARIANTS) * TILE_SIZE,
      sy: mask * TILE_SIZE,
      sw: TILE_SIZE,
      sh: TILE_SIZE,
    };
  }

  prop(kind: PropKind, variant: number): CanvasImageSource | null {
    return this.props[kind]?.[variant] ?? null;
  }

  setModel(id: unknown): void {
    const next = isCarModelId(id) ? id : DEFAULT_CAR_ID;
    if (next !== this.modelId) this.maskCache = null;
    this.modelId = next;
  }

  getModel(): CarModelId {
    return this.modelId;
  }

  /** Imagen del coche en uso: PNG subido si hay uno, o el modelo elegido. */
  getCarImage(): CanvasImageSource | null {
    return this.customCar ?? this.models[this.modelId] ?? null;
  }

  getCarPreview(): string {
    return this.customCarUrl ?? `./assets/cars/${carModelFile(this.modelId)}`;
  }

  hasCustomCar(): boolean {
    return this.customCarUrl !== null;
  }

  clearCustomCar(): void {
    this.customCar = null;
    this.customCarUrl = null;
    this.maskCache = null;
  }

  /** Píxeles opacos del sprite, muestreados para colisiones. */
  getCarMask(): CarMask | null {
    const image = this.customCar ?? this.models[this.modelId];
    if (!image) return null;
    if (this.maskCache?.image === image) return this.maskCache.mask;
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const step = Math.max(1, Math.floor(Math.max(w, h) / 26));
    const samples: { x: number; y: number }[] = [];
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 100) samples.push({ x: x - w / 2, y: y - h / 2 });
      }
    }
    if (!samples.length) samples.push({ x: 0, y: 0 });
    const mask: CarMask = { width: w, height: h, samples, rotated: w > h };
    this.maskCache = { image, mask };
    return mask;
  }

  /** Acepta sprites vistos desde arriba de hasta 200×200 px (1 px = 1 unidad del mundo). */
  async setCustomCar(dataUrl: string | null): Promise<boolean> {
    if (!dataUrl) {
      this.customCar = null;
      this.customCarUrl = null;
      return true;
    }
    const img = await loadImage(dataUrl);
    if (!img || img.naturalWidth < 12 || img.naturalHeight < 12
      || img.naturalWidth > 200 || img.naturalHeight > 200) return false;
    this.customCar = img;
    this.customCarUrl = dataUrl;
    this.maskCache = null;
    return true;
  }
}

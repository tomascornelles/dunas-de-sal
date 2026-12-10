import type { TranslationKey } from '../core/i18n';
import { BASE_SPEC, type CarSpec } from './carSpec';

/** Modelos de coche disponibles: sprites vistos desde arriba (mirando arriba). */
export interface CarModel {
  id: string;
  nameKey: TranslationKey;
  file: string;
  spec: CarSpec;
}

function spec(values: Partial<CarSpec>): CarSpec {
  return { ...BASE_SPEC, ...values };
}

export const CAR_MODELS = [
  {
    id: 'audi-quattro', nameKey: 'car.audi', file: 'audi-quattro.png',
    spec: spec({ name: 'Audi Quattro', mass: 1400, power: 250, tank: 105, drivetrain: 'AWD', braking: 108, handling: 98, reliability: 110 }),
  },
  {
    id: 'peugeot-205', nameKey: 'car.peugeot', file: 'peugeot-205.png',
    spec: spec({ name: 'Peugeot 205', mass: 950, power: 190, tank: 90, drivetrain: 'FWD', braking: 112, handling: 122, reliability: 100 }),
  },
  {
    id: 'pajero-evo', nameKey: 'car.pajero', file: 'pajero-evo.png',
    spec: spec({ name: 'Mitsubishi Pajero', mass: 1800, power: 290, tank: 125, drivetrain: 'AWD', handling: 82, reliability: 106 }),
  },
  {
    id: 'navara', nameKey: 'car.navara', file: 'navara.png',
    spec: spec({ name: 'Nissan Navara', mass: 1750, power: 270, tank: 130, drivetrain: 'RWD', handling: 78, reliability: 112 }),
  },
  {
    id: 'touareg', nameKey: 'car.touareg', file: 'touareg.png',
    spec: spec({ name: 'VW Touareg', mass: 1950, power: 320, tank: 120, drivetrain: 'AWD', handling: 80, reliability: 115 }),
  },
] as const satisfies readonly CarModel[];

export type CarModelId = (typeof CAR_MODELS)[number]['id'];

export const DEFAULT_CAR_ID: CarModelId = CAR_MODELS[0].id;

export function isCarModelId(id: unknown): id is CarModelId {
  return typeof id === 'string' && CAR_MODELS.some((model) => model.id === id);
}

export function carModelFile(id: CarModelId): string {
  return CAR_MODELS.find((model) => model.id === id)?.file ?? CAR_MODELS[0].file;
}

export function carModelSpec(id: CarModelId): CarSpec {
  return CAR_MODELS.find((model) => model.id === id)?.spec ?? BASE_SPEC;
}

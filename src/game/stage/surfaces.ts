import { SURFACE, type SurfaceCode } from '../types';
import type { TranslationKey } from '../../core/i18n';

export interface SurfaceProps {
  nameKey: TranslationKey;
  speed: number;
  accel: number;
  grip: number;
  wear: number;
  rough: number;
  colors: readonly string[];
}

export const SURFACE_PROPS: Record<SurfaceCode, SurfaceProps> = {
  [SURFACE.OFFROAD]: {
    nameKey: 'surface.offroad', speed: 0.5, accel: 0.55, grip: 0.8, wear: 2.0, rough: 0.85,
    colors: ['#b59262', '#bd9a6b', '#a9885c', '#c5a374', '#b08a5e', '#c09c6e', '#ad8a60', '#c7a578'],
  },
  [SURFACE.DIRT]: {
    nameKey: 'surface.dirt', speed: 1, accel: 1, grip: 1, wear: 1, rough: 0.35,
    colors: ['#855534', '#915d39', '#7a4e30', '#9b653e', '#805035', '#8d5b38', '#764b2e', '#a06a42'],
  },
  [SURFACE.ROCK]: {
    nameKey: 'surface.rock', speed: 0.86, accel: 0.9, grip: 1.1, wear: 1.5, rough: 0.6,
    colors: ['#7c7972', '#89867d', '#706d67', '#939086', '#807d76', '#8c8980', '#76736c', '#96938a'],
  },
  [SURFACE.SAND]: {
    nameKey: 'surface.sand', speed: 0.82, accel: 0.8, grip: 0.65, wear: 1.2, rough: 0.5,
    colors: ['#d9b87c', '#e2c48b', '#cfab70', '#e8cb96', '#dcbc82', '#e5c690', '#d3b077', '#eacb93'],
  },
  [SURFACE.DUNE]: {
    nameKey: 'surface.dune', speed: 0.52, accel: 0.65, grip: 0.7, wear: 1.7, rough: 0.45,
    colors: ['#e3c489', '#ecd09b', '#d8b87e', '#f0d7a6', '#e6c88f', '#eed19e', '#dfc189', '#efd6a2'],
  },
  [SURFACE.RAVINE]: {
    nameKey: 'surface.ravine', speed: 0.66, accel: 0.8, grip: 1.2, wear: 2.1, rough: 0.8,
    colors: ['#725d4c', '#7e6753', '#685446', '#8a7159', '#776050', '#836953', '#6d5848', '#8d745c'],
  },
  [SURFACE.WALL]: {
    nameKey: 'surface.wall', speed: 0, accel: 0, grip: 0, wear: 3, rough: 1,
    colors: ['#49443e', '#555048', '#403b36', '#5d574e', '#4f4a43', '#57524a', '#453f39', '#5b564e'],
  },
  [SURFACE.UNMARKED]: {
    nameKey: 'surface.unmarked', speed: 0.92, accel: 0.93, grip: 0.88, wear: 1.25, rough: 0.6,
    colors: ['#c0a173', '#c9ab7e', '#b89769', '#d1b488', '#bd9e70', '#c8a97c', '#b59366', '#d3b78c'],
  },
};

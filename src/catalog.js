import { VEHICLE_IDS, VEHICLE_STATS } from './config.js';
import { getAllVehicles } from './storage.js';

const NAMES = {
  moto: 'Moto', quad: 'Quad', buggy: 'Buggy',
  rover: 'Rover', race: 'Competición', camion: 'Camión',
};

export const DEFAULT_STATS = { ...VEHICLE_STATS.rover };

export async function loadVehicleCatalog() {
  const custom = await getAllVehicles();
  const defaults = VEHICLE_IDS.map((id, index) => ({
    id,
    name: NAMES[id],
    index,
    stats: VEHICLE_STATS[id],
    custom: false,
  }));
  const extras = custom.map((vehicle, i) => ({
    id: vehicle.id,
    name: vehicle.name,
    index: VEHICLE_IDS.length + i,
    stats: {
      accel: vehicle.accel,
      maxSpeed: vehicle.maxSpeed,
      reverse: vehicle.reverse,
      brake: vehicle.brake,
      turn: vehicle.turn,
      drag: vehicle.drag,
    },
    custom: true,
  }));
  return [...defaults, ...extras];
}

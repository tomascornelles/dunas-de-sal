import { KMH_PER_PX } from './config.js';
import { getNextTarget } from './roadbook.js';
import { formatTime } from './format.js';

const root = document.getElementById('hud');
const element = (id) => document.getElementById(id);

export function showHud() {
  root.hidden = false;
}

export function hideHud() {
  root.hidden = true;
}

export function updateHud(world, stage, vehicle) {
  element('hud-stage').textContent = `ETAPA ${stage.stageNumber}/${stage.routeLength}`;
  element('hud-time').textContent = formatTime(stage.elapsed);

  const fuel = Math.max(0, Math.min(100, stage.fuel));
  const wear = Math.max(0, Math.min(100, stage.wear));
  element('hud-fuel').style.width = `${fuel}%`;
  element('hud-wear').style.width = `${wear}%`;
  element('hud-fuel-text').textContent = `${Math.round(fuel)}%`;
  element('hud-wear-text').textContent = `${Math.round(wear)}%`;

  element('hud-cp').textContent = `CP ${stage.checkpointIndex}/5`;
  element('hud-speed').textContent = `${Math.round(Math.abs(vehicle.speed) * KMH_PER_PX)} km/h`;
  element('hud-kits').textContent = `F:${stage.kits?.fuel ?? 0} G:${stage.kits?.repair ?? 0}`;
  element('hud-credits').textContent = `${stage.credits ?? 0} cr`;

  const target = getNextTarget(world, stage, vehicle, vehicle.angle);
  const label = target.label === 'META' ? 'META' : `CP ${target.label}/5`;
  element('hud-roadbook').innerHTML = `
    <div class="rb-next">
      <span class="rb-next-label">${label}</span>
      <span class="rb-next-distance">${target.distance}m</span>
      <span class="rb-next-arrow">${target.arrow}</span>
    </div>`;
}

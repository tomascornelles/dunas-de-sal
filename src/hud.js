import { getRoadbook } from './roadbook.js';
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
  element('hud-speed').textContent = `${Math.round(Math.abs(vehicle.speed))} km/h`;
  element('hud-kits').textContent = `F:${stage.kits?.fuel ?? 0} G:${stage.kits?.repair ?? 0}`;
  element('hud-credits').textContent = `${stage.credits ?? 0} cr`;

  const rows = getRoadbook(world, stage, vehicle, vehicle.angle);
  element('hud-roadbook').innerHTML = rows.map((row, index) => {
    const state = index < stage.checkpointIndex ? 'done' : index === stage.checkpointIndex ? 'active' : '';
    return `<div class="rb-row ${state}"><span>${row.label}</span><span>${row.distance}m</span><span>${row.arrow}</span><span>${row.state}</span></div>`;
  }).join('');
}

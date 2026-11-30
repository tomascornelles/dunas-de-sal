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
  const fuel = Math.max(0, Math.min(100, stage.fuel));
  const wear = Math.max(0, Math.min(100, stage.wear));
  const speed = Math.round(Math.abs(vehicle.speed) * KMH_PER_PX);

  element('hud-speed').textContent = `${speed} km/h`;
  element('hud-meta').textContent = `ETAPA ${stage.stageNumber}/${stage.routeLength} · CP ${stage.checkpointIndex}/5 · F:${stage.kits?.fuel ?? 0} G:${stage.kits?.repair ?? 0} · ${stage.credits ?? 0} cr`;

  const segments = {
    ' ': '',
    0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
    5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  };

  function paintDigits(selector, text) {
    const digits = text.split('');
    document.querySelectorAll(`${selector} .lcd-digit`).forEach((digit, index) => {
      const active = segments[digits[index]] ?? '';
      for (const segment of digit.querySelectorAll('.seg')) {
        segment.classList.toggle('on', active.includes(segment.classList[1]));
      }
    });
  }

  paintDigits('#lcd-speed', String(speed).padStart(3, ' ').slice(-3));
  paintDigits('#lcd-time', formatTime(stage.elapsed).replace(':', ''));

  function paintBar(selector, value) {
    const lit = Math.ceil(Math.max(0, Math.min(100, value)) / 12.5);
    document.querySelectorAll(`${selector} .bar-seg`).forEach((segment, index) => {
      segment.classList.toggle('on', index < lit);
    });
  }

  paintBar('#lcd-fuel', fuel);
  paintBar('#lcd-wear', wear);

  const target = getNextTarget(world, stage, vehicle);
  const label = target.label === 'META' ? 'META' : `CP ${target.label}/5`;
  element('hud-roadbook').innerHTML = `
    <div class="rb-next">
      <span class="rb-next-label">${label}</span>
      <span class="rb-next-distance">${target.distance}m</span>
      <span class="rb-next-arrow">${target.arrow}</span>
    </div>`;
}

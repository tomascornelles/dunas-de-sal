import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';
import { createBuffer, encodePNG } from './png.mjs';

const ROOT = new URL('../dist/', import.meta.url).pathname;
const OUT = '/tmp/opencode';
mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (!path.startsWith(ROOT)) path = join(ROOT, 'index.html');
  if (!existsSync(path) || path === ROOT) path = join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' });
  res.end(readFileSync(path));
});

await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve));

const errors = [];
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

function check(name, ok) {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`);
  if (!ok) errors.push(`check failed: ${name}`);
}

async function setNumber(id, value) {
  await page.locator(id).fill(String(value));
  await page.locator(id).dispatchEvent('change');
}

try {
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  check('menú visible', await page.locator('.menu-logo h1').isVisible());
  check('botón de garaje en el menú', await page.locator('[data-action="openGarage"]').isVisible());
  await page.locator('[data-action="openSettings"]').click();
  check('panel de ajustes en el menú', await page.locator('.settings-panel').isVisible());
  check('opción de invertir giro', await page.locator('.settings-panel [data-action="invert"]').isVisible());
  check('actualización y versión en ajustes', await page.locator('.settings-panel [data-action="update"]').isVisible()
    && (await page.locator('.settings-panel [data-action="update"]').textContent()).includes('0.5.1'));
  await page.locator('.settings-panel [data-action="invert"]').click();
  check('giro invertido guardado', await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mydakar.save.v2'))?.invertRotation === true));
  await page.locator('.settings-panel [data-action="invert"]').click();
  await page.locator('.settings-panel [data-action="closeSettings"]').click();
  await page.screenshot({ path: `${OUT}/dakar-menu.png` });

  // ---- Garaje del menú: ver, crear y editar coches ----
  await page.locator('[data-action="openGarage"]').click();
  await page.waitForTimeout(200);
  check('garaje de coches', await page.locator('.manager-head h1').isVisible());
  check('cinco modelos y botón crear', await page.locator('.car-choice').count() === 6);
  await page.locator('[data-action="car"][data-arg="pajero-evo"]').click();
  await page.waitForTimeout(150);
  check('selección de modelo', await page.locator('.car-choice.selected').textContent().then((s) => s.includes('Pajero')));
  await page.screenshot({ path: `${OUT}/dakar-garage.png` });

  await page.locator('[data-action="managerCreateCarForm"]').click();
  await page.waitForTimeout(150);
  check('modal solo con el creador', await page.locator('.creator-modal').isVisible()
    && await page.locator('.garage-head').count() === 0 && await page.locator('.manager-head').count() === 0);
  check('tres parámetros numéricos', await page.locator('.creator-fields input[type="number"]').count() === 3);
  check('selector FWD/RWD/AWD', await page.locator('#drive-options [data-action="drive"]').count() === 3);
  await page.screenshot({ path: `${OUT}/dakar-creator.png` });

  const truck = createBuffer(100, 40);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 100; x++) truck.set(x, y, 40, 120, 200);
  await page.locator('#creator-upload').setInputFiles({ name: 'camion.png', mimeType: 'image/png', buffer: encodePNG(100, 40, truck.data) });
  await page.waitForTimeout(600);
  check('escala 1 px = 1 unidad del mundo', (await page.locator('#creator-size').textContent()).includes('10.0 m'));
  await page.locator('#car-name').fill('Camión Dakar');
  await page.locator('#car-name').dispatchEvent('change');
  await setNumber('#param-mass', 2400);
  await setNumber('#param-power', 400);
  await setNumber('#param-tank', 180);
  await page.locator('[data-action="drive"][data-arg="RWD"]').click();
  await page.locator('[data-action="createCar"]').click();
  await page.waitForTimeout(250);
  check('coche añadido a la lista', await page.locator('.car-choice').count() === 7);
  check('coche creado seleccionado', await page.locator('.car-choice.selected').textContent().then((s) => s.includes('Camión Dakar')));
  check('datos del coche creados', await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mydakar.save.v2'));
    const c = s?.createdCars?.[0];
    return !!c && c.spec.name === 'Camión Dakar' && c.spec.mass === 2400 && c.spec.power === 400
      && c.spec.tank === 180 && c.spec.drivetrain === 'RWD' && c.spec.length === 100 && c.spec.width === 40
      && s.carModel === c.id;
  }));

  // Editar el coche creado.
  await page.locator('[data-action="editCar"]').first().click();
  await page.waitForTimeout(150);
  check('edición del coche', (await page.locator('.creator-head h1').textContent()).includes('EDITAR'));
  await setNumber('#param-power', 450);
  await page.locator('[data-action="createCar"]').click();
  await page.waitForTimeout(200);
  check('coche editado', await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mydakar.save.v2'))?.createdCars?.[0]?.spec?.power === 450));

  await page.locator('[data-action="menu"]').click();
  await page.waitForTimeout(150);
  check('volver al menú desde el garaje', await page.locator('.menu-logo h1').isVisible());

  // ---- Configuración del rally / taller ----
  await page.locator('[data-action="new"]').click();
  await page.waitForTimeout(200);
  check('pantalla de configuración del rally', await page.locator('.rally-setup h1').isVisible());
  check('cinco duraciones de rally', await page.locator('[data-action="stageCount"]').count() === 5);
  check('sin textos de rivales en la configuración',
    !(await page.locator('.rally-setup').innerText()).toLowerCase().includes('rival'));
  check('etapas solo con 1, 5, 10, 20 y sin fin',
    (await page.locator('.rally-options:not(.rally-difficulty) .rally-option').allInnerTexts())
      .map((text) => text.trim()).join('|') === '1|5|10|20|sin fin');
  await page.locator('[data-action="stageCount"][data-arg="5"]').click();
  check('duración seleccionada', await page.locator('[data-action="stageCount"][data-arg="5"]')
    .evaluate((el) => el.classList.contains('selected')));
  check('cuatro niveles de dificultad', await page.locator('[data-action="difficulty"]').count() === 4);
  await page.locator('[data-action="difficulty"][data-arg="dificil"]').click();
  check('dificultad seleccionada', await page.locator('[data-action="difficulty"][data-arg="dificil"]')
    .evaluate((el) => el.classList.contains('selected')));
  await page.screenshot({ path: `${OUT}/dakar-rally-setup.png` });
  await page.locator('[data-action="rallyStart"]').click();
  await page.waitForTimeout(200);
  check('paso de coche del asistente', (await page.locator('.manager-head h1').textContent()).includes('ELIGE TU COCHE'));
  check('gestor completo en el asistente', await page.locator('.car-choice').count() >= 6);
  check('botón continuar al taller', await page.locator('[data-action="carStepDone"]').isVisible());
  check('partida aún no guardada', await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mydakar.save.v2'))?.run === null));
  await page.screenshot({ path: `${OUT}/dakar-rally-coches.png` });
  await page.locator('[data-action="rallyCarBack"]').click();
  await page.waitForTimeout(150);
  check('volver a elegir etapas', await page.locator('.rally-setup h1').isVisible());
  await page.locator('[data-action="rallyStart"]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-action="carStepDone"]').click();
  await page.waitForTimeout(300);
  check('taller visible', await page.locator('.garage-head h1').isVisible());
  check('rally de 5 etapas guardado', await page.evaluate(() => {
    const run = JSON.parse(localStorage.getItem('mydakar.save.v2'))?.run;
    return run?.stageCount === 5 && run?.difficulty === 'dificil';
  }));
  check('taller muestra las 5 etapas', (await page.locator('.garage-head h1').textContent()).includes('1/5'));
  check('botón salir en el taller', await page.locator('.top-tools [data-action="menu"]').isVisible());
  check('botón continuar', (await page.locator('[data-action="start"]').textContent()).includes('CONTINUAR'));
  check('solo neumáticos y presión', await page.locator('.setup-row').count() === 2);
  check('sin selector de coches en el taller', await page.locator('.car-choice').count() === 0);
  await page.locator('[data-action="setup"][data-arg="tires:arena"]').click();
  await page.waitForTimeout(120);
  check('cambio de neumáticos', await page.locator('[data-arg="tires:arena"]').evaluate((el) => el.classList.contains('selected')));
  await page.screenshot({ path: `${OUT}/dakar-taller.png` });

  await page.locator('[data-action="start"]').click();
  await page.waitForTimeout(250);
  check('semáforo de salida', await page.locator('#hud-countdown').isVisible());
  check('coche bloqueado antes del verde', await page.evaluate(() =>
    window.__dakar.phase === 'countdown' && window.__dakar.car.speed === 0));
  check('sin pausa durante la cuenta atrás', !(await page.locator('#pause-btn').isVisible()));
  await page.waitForFunction(() => window.__dakar.phase === 'race', null, { timeout: 15000 });
  check('semáforo en verde', (await page.locator('#hud-countdown').textContent()).includes('YA'));
  check('HUD visible en carrera', await page.locator('.hud').isVisible());
  check('flecha al próximo control', await page.locator('#nav-arrow').isVisible());
  check('distancia al próximo control', /\d+ m/.test(await page.locator('#nav-distance').textContent()));
  check('minimapa eliminado', await page.locator('#minimap').count() === 0);
  check('coche creado en el HUD', (await page.locator('#hud-car').textContent()).includes('Camión Dakar'));
  check('botón de pausa visible', await page.locator('#pause-btn').isVisible());
  check('velocímetro y marcha', await page.locator('#tacho').isVisible() && await page.evaluate(() =>
    document.getElementById('tacho')?.dataset.speed !== undefined && document.getElementById('hud-gear')?.textContent !== ''));
  check('combustible de 8 segmentos', await page.locator('#fuel-segments i').count() === 8);
  check('último parcial bajo el tiempo', await page.locator('.hud-info.center #hud-split').count() === 1);
  check('sin barras ni telemetría', await page.locator('.hud-bars, .hud-telemetry').count() === 0);
  check('testigos con iconos', await page.locator('.warn-icon').count() === 6);
  check('assets PNG de terreno cargados', await page.evaluate(() =>
    performance.getEntriesByType('resource').some((r) => r.name.includes('/tiles/dirt-'))));
  const rendered = await page.evaluate(() => {
    const c = document.getElementById('game');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const colors = new Set();
    for (let i = 0; i < d.length; i += 4000) colors.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return colors.size;
  });
  check('canvas con terreno renderizado', rendered > 12);
  // Regresión: el descarte por pantalla ocultaba los controles y la meta.
  const cpDrawn = await page.evaluate(async () => {
    const a = window.__dakar;
    const cp = a.stage.checkpoints[0];
    const radius = cp.r * 1.25;
    const proto = CanvasRenderingContext2D.prototype;
    const original = proto.arc;
    let arcs = 0;
    proto.arc = function (x, y, r, ...rest) {
      if (Math.abs(r - radius) < 0.01) arcs++;
      return original.call(this, x, y, r, ...rest);
    };
    const prev = {
      x: a.car.x, y: a.car.y, angle: a.car.angle, moveAngle: a.car.moveAngle,
      vx: a.car.vx, vy: a.car.vy, checkpointIndex: a.car.checkpointIndex,
    };
    a.car.x = cp.x + 200; a.car.y = cp.y;
    a.car.angle = 0; a.car.moveAngle = 0; a.car.vx = 0; a.car.vy = 0;
    a.renderer.reset(a.car);
    await new Promise((resolve) => setTimeout(resolve, 120));
    Object.assign(a.car, prev);
    a.renderer.reset(a.car);
    proto.arc = original;
    return arcs;
  });
  check('control dibujado al estar cerca', cpDrawn > 0);
  await page.screenshot({ path: `${OUT}/dakar-race.png` });

  await page.evaluate(() => {
    window.__dakar.shifts = 0;
    const audio = window.__dakar.audio;
    const original = audio.shift.bind(audio);
    audio.shift = (...args) => { window.__dakar.shifts++; return original(...args); };
  });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowUp');
  check('el coche acelera', Number(await page.locator('#tacho').getAttribute('data-speed')) > 0);
  check('sonido de cambio de marcha', await page.evaluate(() => window.__dakar.shifts > 0));
  check('el cronómetro avanza', (await page.locator('#hud-time').textContent()) !== '00:00.0');
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  check('giro sin desplazamiento lateral del terreno', await page.evaluate(() => {
    const c = window.__dakar.car;
    const rot = -(c.angle + Math.PI / 2);
    const sx = Math.cos(rot) * c.vx - Math.sin(rot) * c.vy;
    const sy = Math.sin(rot) * c.vx + Math.cos(rot) * c.vy;
    return Math.abs(Math.atan2(sy, sx) + Math.PI / 2) < 0.1;
  }));
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('ArrowUp');
  check('coche centrado y cámara sin adelanto', await page.evaluate(() => {
    const a = window.__dakar;
    return Math.abs(a.renderer.camera.x - a.car.x) < 0.01 && Math.abs(a.renderer.camera.y - a.car.y) < 0.01;
  }));
  await page.screenshot({ path: `${OUT}/dakar-driving-topdown.png` });

  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('pausa funciona', await page.locator('[data-action="resume"]').isVisible());
  check('info de partida en pausa', (await page.locator('.pause-info').textContent()).includes('ETAPA'));
  await page.locator('.pause-panel [data-action="openSettings"]').click();
  check('ajustes en pausa con sonido y giro', await page.locator('.settings-panel [data-action="sound"]').isVisible()
    && await page.locator('.settings-panel [data-action="invert"]').isVisible());
  await page.locator('.settings-panel [data-action="closeSettings"]').click();
  await page.locator('[data-action="resume"]').click();
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(150);
  await page.locator('[data-action="quit"]').click();
  await page.waitForTimeout(200);
  check('abandonar vuelve al menú con continuar', await page.locator('[data-action="continue"]').isVisible());

  await page.locator('[data-action="continue"]').click();
  await page.waitForTimeout(200);
  check('continuar partida funciona', await page.locator('.garage-head h1').isVisible());
  check('coche creado conservado', await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mydakar.save.v2'));
    return s?.createdCars?.length === 1 && s.carModel.startsWith('custom:');
  }));

  await page.locator('.top-tools [data-action="menu"]').click();
  await page.waitForTimeout(150);
  check('salir del taller vuelve al menú', await page.locator('.menu-logo h1').isVisible());
  await page.locator('[data-action="openSettings"]').click();
  await page.locator('.settings-panel [data-action="lang"]').click();
  await page.waitForTimeout(150);
  await page.locator('.settings-panel [data-action="closeSettings"]').click();
  check('cambio de idioma a inglés', (await page.locator('[data-action="new"]').textContent()).toLowerCase().includes('new run'));

  // ---- Controles móviles por gestos (sin botones) ----
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mobileCtx.newPage();
  mp.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
  await mp.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(500);
  await mp.locator('[data-action="new"]').click();
  await mp.waitForTimeout(250);
  await mp.locator('[data-action="rallyStart"]').click();
  await mp.waitForTimeout(250);
  await mp.locator('[data-action="carStepDone"]').click();
  await mp.waitForTimeout(250);
  await mp.locator('[data-action="start"]').click();
  await mp.waitForFunction(() => window.__dakar.phase === 'race' && window.__dakar.input.touchEnabled,
    null, { timeout: 15000 });
  check('sin botones táctiles en móvil', await mp.locator('#touch').count() === 0);
  check('salpicadero móvil apilado sobre la fila de la flecha', await mp.evaluate(() => {
    const dash = document.querySelector('.hud-dashboard').getBoundingClientRect();
    const nav = document.querySelector('.hud-nav').getBoundingClientRect();
    return dash.bottom <= nav.top + 1;
  }));
  check('combustible alineado a la izquierda del salpicadero', await mp.evaluate(() => {
    const panel = document.querySelector('.hud-dashboard').getBoundingClientRect();
    const fuel = document.querySelector('.hud-fuel').getBoundingClientRect();
    return fuel.left - panel.left < 14;
  }));
  const gesture = (type, touches, changed = touches) => mp.evaluate(({ type, touches, changed }) => {
    const c = document.getElementById('game');
    const mk = (p) => new Touch({ identifier: p.id, target: c, clientX: p.x, clientY: p.y });
    c.dispatchEvent(new TouchEvent(type, {
      touches: touches.map(mk), changedTouches: changed.map(mk), bubbles: true, cancelable: true,
    }));
  }, { type, touches, changed });
  await gesture('touchstart', [{ id: 1, x: 195, y: 400 }]);
  await mp.waitForTimeout(120);
  check('un dedo acelera', await mp.evaluate(() => window.__dakar.input.get().gas === 1));
  await gesture('touchmove', [{ id: 1, x: 203, y: 400 }]);
  check('deslizar corto no gira', await mp.evaluate(() => Math.abs(window.__dakar.input.get().steer) < 0.01));
  await gesture('touchmove', [{ id: 1, x: 275, y: 400 }]);
  check('deslizar gira a la derecha', await mp.evaluate(() => window.__dakar.input.get().steer > 0.5));
  await gesture('touchend', [], [{ id: 1, x: 275, y: 400 }]);
  await mp.waitForTimeout(60);
  check('soltar el dedo frena', await mp.evaluate(() => window.__dakar.input.get().brake > 0));
  await gesture('touchstart', [{ id: 2, x: 100, y: 400 }, { id: 3, x: 280, y: 400 }]);
  check('dos dedos frenan', await mp.evaluate(() => window.__dakar.input.get().brake === 1));
  await mp.screenshot({ path: `${OUT}/dakar-mobile.png` });
  await mobileCtx.close();

  // ---- Rally de una etapa: clasificación intermedia y final ----
  await page.locator('[data-action="new"]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-action="stageCount"][data-arg="1"]').click();
  await page.locator('[data-action="rallyStart"]').click();
  await page.waitForTimeout(250);
  await page.locator('[data-action="carStepDone"]').click();
  await page.waitForTimeout(250);
  await page.locator('[data-action="start"]').click();
  await page.waitForFunction(() => window.__dakar.phase === 'race', null, { timeout: 15000 });
  await page.waitForFunction(() => (document.getElementById('hud-stage')?.textContent ?? '').includes('1/1'),
    null, { timeout: 5000 });
  check('HUD con etapa 1/1', (await page.locator('#hud-stage').textContent()).includes('1/1'));
  await page.evaluate(() => {
    const a = window.__dakar;
    const last = a.stage.checkpoints.length - 1;
    const cp = a.stage.checkpoints[last];
    a.car.checkpointIndex = last;
    a.car.x = cp.x;
    a.car.y = cp.y;
    a.car.vx = 0;
    a.car.vy = 0;
    a.car.speed = 0;
  });
  await page.waitForTimeout(450);
  check('clasificación intermedia visible', await page.locator('.standings').isVisible());
  check('20 participantes en la clasificación', await page.locator('.standings tbody tr').count() === 20);
  check('fila del jugador resaltada', await page.locator('.standings tr.me').count() === 1);
  check('resultado sin controles ni presupuesto', await page.locator('.result-grid > div').count() === 2);
  check('resultado sin botones de ajustes', await page.locator('.standings-panel .settings').count() === 0);
  check('pestañas etapa/general', await page.locator('.tabs .tab').count() === 2);
  await page.locator('[data-action="standingsTab"][data-arg="stage"]').click();
  check('pestaña por etapa', (await page.locator('.standings-panel h2').textContent()).includes('STAGE 1'));
  await page.locator('[data-action="standingsTab"][data-arg="general"]').click();
  check('pestaña general', (await page.locator('.standings-panel h2').textContent()).includes('AFTER STAGE'));
  check('botón de clasificación final', await page.locator('[data-action="next"]').isVisible());
  await page.screenshot({ path: `${OUT}/dakar-standings.png` });
  await page.locator('[data-action="next"]').click();
  await page.waitForTimeout(250);
  check('clasificación final visible', await page.locator('.final-head h1').isVisible());
  check('20 pilotos en la clasificación final', await page.locator('.standings tbody tr').count() === 20);
  check('pestañas también en la final', await page.locator('.tabs .tab').count() === 2);
  check('bono de podio concedido', (await page.locator('.result-grid > div:nth-child(4) b').textContent()).includes('+'));
  check('partida terminada borrada', await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mydakar.save.v2'))?.run === null));
  await page.screenshot({ path: `${OUT}/dakar-final.png` });
  await page.locator('[data-action="new"]').click();
  await page.waitForTimeout(200);
  check('volver a configurar un rally', await page.locator('.rally-setup h1').isVisible());
  await page.locator('[data-action="menu"]').click();
  await page.waitForTimeout(150);
  check('menú tras el rally', await page.locator('.menu-logo h1').isVisible());

  console.log(`\nErrores capturados: ${errors.length}`);
  for (const e of errors) console.log(`  - ${e}`);
} finally {
  await browser.close();
  server.close();
}

process.exit(errors.length ? 1 : 0);

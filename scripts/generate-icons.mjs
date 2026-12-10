import { createBuffer, writePNG } from './png.mjs';

function makeIcon(size) {
  const buf = createBuffer(size, size);
  const { set } = buf;

  for (let y = 0; y < size; y++) {
    const t = y / size;
    const sky = [
      Math.round(30 + 225 * t),
      Math.round(20 + 130 * t),
      Math.round(18 + 45 * t),
    ];
    for (let x = 0; x < size; x++) set(x, y, ...sky);
  }

  const cx = size * 0.7, cy = size * 0.32, sr = size * 0.15;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < sr) {
        const k = 1 - d / sr;
        set(x, y, 255, Math.round(190 + 55 * k), Math.round(70 + 90 * k));
      }
    }
  }

  const dune = (base, amp, phase, color) => {
    for (let x = 0; x < size; x++) {
      const yy = base + Math.sin((x / size) * Math.PI * 2 + phase) * amp + Math.sin((x / size) * Math.PI * 5 + phase) * amp * 0.25;
      for (let y = Math.floor(yy); y < size; y++) set(x, y, ...color);
    }
  };
  dune(size * 0.58, size * 0.06, 0.4, [150, 86, 48]);
  dune(size * 0.72, size * 0.08, 2.2, [206, 150, 78]);
  dune(size * 0.86, size * 0.05, 4.1, [236, 196, 124]);

  const roadY = size * 0.79;
  for (let x = 0; x < size; x++) {
    for (let dy = -2; dy <= 2; dy++) set(x, Math.round(roadY + dy), 74, 52, 36);
  }
  const carW = size * 0.22, carH = size * 0.11;
  const cxx = size * 0.4, cyy = roadY;
  for (let y = Math.round(cyy - carH / 2); y <= cyy + carH / 2; y++) {
    for (let x = Math.round(cxx - carW / 2); x <= cxx + carW / 2; x++) {
      const edge = Math.abs(y - cyy) > carH * 0.28 || Math.abs(x - cxx) > carW * 0.4;
      set(x, y, edge ? 30 : 226, edge ? 26 : 124, edge ? 24 : 42);
    }
  }
  for (let x = Math.round(cxx - carW * 0.22); x <= cxx + carW * 0.12; x++) {
    for (let y = Math.round(cyy - carH * 0.2); y <= cyy + carH * 0.2; y++) set(x, y, 40, 70, 88);
  }
  return buf;
}

for (const size of [192, 512]) {
  writePNG(`public/icons/icon-${size}.png`, makeIcon(size));
  console.log(`Generado public/icons/icon-${size}.png`);
}

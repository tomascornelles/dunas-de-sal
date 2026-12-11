import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

/* Genera los logos y los iconos PWA a partir de los SVG de public/assets. */
const inline = (svg) => svg.replace('<svg ', '<svg style="width:100%;height:100%" ');
const full = inline(readFileSync(new URL('../public/assets/logo.svg', import.meta.url), 'utf8'));
const badge = inline(readFileSync(new URL('../public/assets/logo-badge.svg', import.meta.url), 'utf8'));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function render(svg, width, height, path, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`
    <html><body style="margin:0;width:${width}px;height:${height}px;overflow:hidden;${transparent ? '' : 'background:#2a1a12'}">
      <div style="width:${width}px;height:${height}px">${svg}</div>
    </body></html>`);
  await page.screenshot({ path, omitBackground: transparent });
  await page.close();
  console.log(`Generado ${path}`);
}

try {
  await render(full, 1024, 1024, 'public/assets/logo.png');
  await render(badge, 512, 560, 'public/assets/logo-badge.png', true);
  for (const size of [192, 512]) {
    const side = Math.round(size * 0.84);
    await render(badge, side, side, `public/icons/icon-${size}.png`);
  }
} finally {
  await browser.close();
}

// Renders the still image of every model, used when the 3D scene is not available.
// Usage: node tools/serve.cjs   then   node tools/render-stills.cjs
// Needs Playwright and sharp: PLAYWRIGHT_MODULE and SHARP_MODULE accept their paths.
const fs = require('node:fs/promises'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const sharp = require(process.env.SHARP_MODULE || 'sharp');
const base = process.env.BASE_URL || 'http://127.0.0.1:4177/', out = path.resolve(__dirname, '../docs/assets/images/models');
const project = [900, 720], sizes = { pcb: project, bus: project, tv: project, kiosk: project, terrarium: project, diffusion: project, radio: project,
  city: [1600, 560], climb: [640, 840], signature: [900, 680] };
(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  await page.goto(new URL('assets/data/contributions.json', base).href);
  for (const [name, [width, height]] of Object.entries(sizes)) {
    const url = await page.evaluate(async ([base, name, width, height]) => {
      const { createStage } = await import(`${base}assets/scene/stage.mjs`), { parseContributions } = await import(`${base}assets/contributions.mjs`);
      const city = parseContributions(await (await fetch(`${base}assets/data/contributions.json`)).json());
      const canvas = document.createElement('canvas'), stage = createStage(canvas, { names: [], data: { city } });
      stage.resize(width, height, 1);
      stage.render({ frame: { from: name, to: name, mix: 0 }, rects: { [name]: { left: 0, top: 0, width, height } }, progress: { [name]: .62 }, time: 3 });
      const data = canvas.toDataURL('image/png');
      stage.dispose();
      return data;
    }, [base, name, width, height]);
    const file = await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality: 82 }).toFile(path.join(out, `${name}.webp`));
    console.log(name, file.size);
  }
  await browser.close();
})().catch(error => { console.error(error); process.exitCode = 1; });

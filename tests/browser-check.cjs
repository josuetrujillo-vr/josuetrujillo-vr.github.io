// Optional browser checks. Start the server first: node tools/serve.cjs
// PLAYWRIGHT_MODULE accepts the path of an existing Playwright installation.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:4177/';
const REMOTE = '**/raw.githubusercontent.com/**';
const ready = page => page.waitForSelector('html.scene-ready', { timeout: 20000 });
const seen = (page, selector) => page.locator(selector).evaluate(element => getComputedStyle(element).visibility);

const checks = {
  async 'every section draws without errors and without sideways scroll'(open) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 640 }]) {
      const { page, errors } = await open({ viewport });
      await ready(page);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${viewport.width}`);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += viewport.height * .7) {
        await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForTimeout(40);
      }
      assert.equal(await page.locator('html.scene-ready').count(), 1);
      assert.deepEqual(errors, []);
    }
  },
  async 'a direct link shows its model right away'(open) {
    const { page, errors } = await open({ hash: '#contact' });
    await ready(page);
    const top = await page.locator('#contact').evaluate(element => element.getBoundingClientRect().top);
    assert.ok(top < 900, `contact at ${top}`);
    assert.deepEqual(errors, []);
  },
  async 'project details work with the keyboard'(open) {
    const { page } = await open();
    const button = page.locator('[data-dialog="dialog-qrono"]');
    await button.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#dialog-qrono').evaluate(dialog => dialog.open), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#dialog-qrono').evaluate(dialog => dialog.open), false);
    assert.equal(await button.evaluate(element => element === document.activeElement), true);
  },
  async 'pause stops the ambient movement'(open) {
    const { page } = await open();
    await ready(page);
    await page.locator('.motion-toggle').click();
    assert.equal(await page.locator('.motion-toggle').getAttribute('aria-pressed'), 'true');
    for (const selector of ['#hero', '[data-step]:nth-child(3)']) {
      await page.evaluate(target => document.querySelector(target).scrollIntoView({ block: 'center', behavior: 'instant' }), selector);
      await page.waitForTimeout(2600);
      const frames = await page.evaluate(() => new Promise(resolve => {
        const original = window.requestAnimationFrame;
        let count = 0;
        window.requestAnimationFrame = callback => { count++; return original(callback); };
        setTimeout(() => resolve(count), 500);
      }));
      assert.equal(frames, 0, `still drawing at ${selector}`);
    }
  },
  async 'reduced motion shows still images'(open) {
    const { page, errors } = await open({ context: { reducedMotion: 'reduce' } });
    await page.waitForTimeout(800);
    assert.equal(await page.locator('html.scene-ready').count(), 0);
    assert.equal(await seen(page, '[data-scene-slot="pcb"] img'), 'visible');
    assert.deepEqual(errors, []);
  },
  async 'without WebGL the still images stay'(open) {
    const { page } = await open({ init: () => { HTMLCanvasElement.prototype.getContext = () => null; } });
    await page.waitForTimeout(1200);
    assert.equal(await page.locator('html.scene-ready').count(), 0);
    assert.equal(await seen(page, '[data-scene-slot="bus"] img'), 'visible');
    assert.equal(await page.locator('.scene-canvas').isHidden(), true);
  },
  async 'a lost WebGL context brings the still images back'(open) {
    const { page } = await open();
    await ready(page);
    await page.locator('.scene-canvas').evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.waitForTimeout(300);
    assert.equal(await page.locator('html.scene-ready').count(), 0);
    assert.equal(await seen(page, '[data-scene-slot="pcb"] img'), 'visible');
  },
  async 'without JavaScript all project details can be read'(open) {
    const { page } = await open({ context: { javaScriptEnabled: false } });
    assert.equal(await page.locator('#dialog-sdturbo').isVisible(), true);
    assert.ok(await page.locator('#contributions noscript tr').count() >= 12);
  },
  async 'contributions use the bundled copy when the published data fails'(open) {
    const { page } = await open({ remote: route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"days":"broken"}' }) });
    await page.waitForSelector('[data-calendar]:not([hidden])', { state: 'attached' });
    assert.ok(await page.locator('.calendar i').count() > 300);
    assert.ok(await page.locator('[data-days] tbody tr').count() > 0);
    assert.ok(await page.locator('[data-months] tbody tr').count() >= 12);
  },
  async 'without any contribution data the rest of the page works'(open) {
    const { page } = await open({ noData: true });
    await ready(page);
    assert.equal(await page.locator('[data-calendar]').isHidden(), true);
    await page.evaluate(() => document.querySelector('.city-slot').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(500);
    assert.equal(await page.locator('html.scene-ready').count(), 1);
    assert.equal(await seen(page, '[data-scene-slot="city"] img'), 'visible');
  },
};

(async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  let failed = 0;
  const queue = Object.entries(checks);
  await Promise.all([0, 1, 2].map(async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const contexts = [];
      const open = async ({ viewport = { width: 1440, height: 900 }, hash = '', context = {}, init, remote, noData } = {}) => {
        const session = await browser.newContext({ viewport, ...context }), page = await session.newPage(), errors = [];
        contexts.push(session);
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => message.type() === 'error' && !message.location().url.includes('raw.githubusercontent.com') && errors.push(message.text()));
        await page.route(REMOTE, remote || (route => route.abort()));
        if (noData) await page.route('**/contributions.json', route => route.abort());
        if (init) await page.addInitScript(init);
        await page.goto(base + hash);
        return { page, errors };
      };
      try { await next[1](open); console.log(`ok   ${next[0]}`); } catch (error) { failed++; console.log(`FAIL ${next[0]}\n     ${error.message}`); }
      await Promise.all(contexts.map(context => context.close()));
    }
  }));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exitCode = failed ? 1 : 0;
})();

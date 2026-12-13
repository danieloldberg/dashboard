import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { mockHA } from './mock-ha.mjs';
import { fullFixture, parityFixture } from './parity-fixture.mjs';

const browser = await chromium.launch();
const errors = [];
await mkdir('test-results', { recursive: true });
const fixtures = [{ name: 'full', ...fullFixture() }];
if (process.env.AURA_PARITY_CONFIG) {
  const config = JSON.parse(await readFile(process.env.AURA_PARITY_CONFIG, 'utf8'));
  fixtures.push({ name: 'imported', ...parityFixture(config.mitt_hem) });
}
try {
  for (const fixture of fixtures) {
    const server = await mockHA({ config: { lite: false, mitt_hem: fixture.settings }, states: fixture.states,
      history: { 'sensor.temperatur': [{ s: '20', lc: Date.now() / 1000 - 3600 }, { s: '21.5', lu: Date.now() / 1000 }] } });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      await context.addInitScript(() => { delete window.BarcodeDetector; });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error' && message.text().startsWith('Aura ')) errors.push(message.text()); });
      await page.route('**/*', route => {
        if (route.request().url().startsWith(server.url)) return route.continue();
        return route.abort();
      });
      await page.goto(server.url + '/local/aura/index.html?token=test-token');
      await page.waitForSelector('.aura[data-sida="hem"]');
      assert.equal(await page.evaluate(() => window.AuraLegacyCSS), false);
      assert.match(await page.locator('#app > style').textContent(), /color-mix\(/, 'Keep original CSS in capable browsers');
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.fonts.check('400 16px Manrope')), true);
      const nav = await page.locator('.nav [data-a="sida"]').evaluateAll(elements => elements.map(el => el.dataset.v));
      if (fixture.name === 'full') assert.equal(nav.length, 10); // Garage+Väder sammanslagna till Utomhus (-1), Bil tillagd (+1)
      assert.ok(nav.includes('energi') && nav.includes('vader'), 'Real configuration, not demo-only visibility');
      for (const id of nav) {
        await page.locator(`.nav [data-v="${id}"]`).click();
        await page.waitForFunction(value => document.querySelector('.aura').dataset.sida === value, id);
        assert.deepEqual(await page.locator(`.sida[data-p="${id}"] .fel`).filter({ hasText: /^Fel i / }).allTextContents(), [], 'No card errors: ' + id);
        assert.ok(await page.locator(`.sida[data-p="${id}"] [data-s]`).count(), 'Cards present: ' + id);
        const bounds = await page.locator(`.sida[data-p="${id}"]`).boundingBox();
        assert.ok(bounds?.width > 200 && bounds?.height > 30, 'Page is visible: ' + id);
      }
      await page.locator('.nav [data-v="energi"]').click();
      await page.waitForFunction(() => document.querySelector('.aura').dataset.sida === 'energi');
      assert.equal(await page.locator('[data-s="elgraf"] .stapel').count(), 48, 'Today and tomorrow electricity prices are rendered');
      assert.equal(await page.locator('.sida[data-p="energi"] [data-s="elbil"]').count(), 0, 'Bilens kort bor på Bil-sidan, inte Energi');
      await page.screenshot({ path: `test-results/${fixture.name}-energi.png`, fullPage: true, animations: 'disabled' });
      await page.locator('.nav [data-v="bil"]').click();
      await page.waitForFunction(() => document.querySelector('.aura').dataset.sida === 'bil');
      assert.ok((await page.locator('.sida[data-p="bil"] [data-s="elbil"]').textContent()).includes(fixture.settings._elbil.namn), 'Elbilen visas på Bil-sidan');
      await page.screenshot({ path: `test-results/${fixture.name}-bil.png`, fullPage: true, animations: 'disabled' });

      if (fixture.name === 'full') {
        await page.evaluate(() => window.Aura.info(document.body, 'climate.huset'));
        await page.locator('[data-select="hvac_mode"]').selectOption('auto');
        await page.waitForFunction(() => document.querySelector('[data-select="hvac_mode"]').value === 'auto');
        await page.evaluate(() => window.Aura.info(document.body, 'cover.curtain'));
        await page.locator('[data-number="position"]').evaluate(input => { input.value = '35'; });
        await page.locator('[data-number="position"]').dispatchEvent('change');
        await page.evaluate(() => window.Aura.info(document.body, 'vacuum.robot'));
        await page.locator('[data-select="fan_speed"]').selectOption('turbo');
        await page.locator('[data-show-entity="image.robot_map"]').click();
        await page.waitForFunction(() => document.querySelector('.entity-camera')?.naturalWidth > 0);
        assert.match(await page.locator('.entity-camera').getAttribute('src'), /^data:image/);
        await page.evaluate(() => window.Aura.info(document.body, 'camera.front'));
        await page.locator('[data-camera-live]').click();
        assert.match(await page.locator('.entity-camera').getAttribute('src'), /\/api\/camera_proxy_stream\/camera.front\?token=camera-test/);
        await page.evaluate(() => window.Aura.info(document.body, 'sensor.temperatur'));
        await page.waitForSelector('[data-history] svg');
        server.emitState('sensor.temperatur', { ...server.states['sensor.temperatur'], state: '22.5' });
        await page.waitForFunction(() => document.querySelector('[data-entity-state]').textContent === '22.5');
        await page.locator('.dialog-close').click();
        assert.ok(server.commands.some(cmd => cmd.service === 'set_hvac_mode' && cmd.service_data.hvac_mode === 'auto'));
        assert.ok(server.commands.some(cmd => cmd.service === 'set_cover_position' && cmd.service_data.position === 35));
        assert.ok(server.commands.some(cmd => cmd.service === 'set_fan_speed' && cmd.service_data.fan_speed === 'turbo'));

        // Decode an independently drawn EAN-13, with native detection absent
        // and all external network access blocked.
        const decoded = await page.evaluate(async () => {
          const code = '4006381333931';
          const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
          const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
          const parity = 'LGLLGG'; // First digit 4, per the EAN-13 specification.
          const bits = '101' + code.slice(1, 7).split('').map((digit, i) => (parity[i] === 'L' ? L : G)[digit]).join('') +
            '01010' + code.slice(7).split('').map(digit => L[digit].replace(/[01]/g, bit => bit === '0' ? '1' : '0')).join('') + '101';
          const canvas = document.createElement('canvas');
          canvas.width = (bits.length + 40) * 3; canvas.height = 180;
          const draw = canvas.getContext('2d');
          draw.fillStyle = '#fff'; draw.fillRect(0, 0, canvas.width, canvas.height);
          draw.fillStyle = '#000';
          bits.split('').forEach((bit, i) => { if (bit === '1') draw.fillRect((i + 20) * 3, 10, 3, 160); });
          const reader = await window.Aura.streckLasare();
          const results = await reader.detect(canvas);
          draw.fillStyle = '#fff'; draw.fillRect(0, 0, canvas.width, canvas.height);
          return { codes: results.map(item => item.rawValue), blank: await reader.detect(canvas) };
        });
        assert.deepEqual(decoded, { codes: ['4006381333931'], blank: [] });
        await page.locator('.nav [data-v="system"]').click();
        await page.evaluate(() => { window.open = (...args) => { window.openedLink = args; }; });
        await page.locator('[data-a="lank"][data-v="/config/integrations/dashboard"]').click();
        assert.equal(await page.evaluate(() => window.openedLink[0]), server.url + '/config/integrations/dashboard');
        fixture.settings._sidor = ['energi', 'ljus'];
        await page.reload();
        await page.waitForSelector('.aura[data-sida="energi"]');
        assert.deepEqual(await page.locator('.nav [data-a="sida"]').evaluateAll(items => items.map(item => item.dataset.v)), ['energi', 'ljus']);
        assert.equal(await page.locator('.sida[data-p="system"], .sida[data-p="media"], .sida[data-p="sakerhet"]').count(), 0);
      }
      console.log(`Parity browser checks passed (${fixture.name}): ${nav.length} pages, Energy, original styling and configured cards.`);
    } finally {
      await context.close();
      await server.close();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

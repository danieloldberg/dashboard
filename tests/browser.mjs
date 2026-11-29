import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { mockHA } from './mock-ha.mjs';

const server = await mockHA();
const browser = await chromium.launch();
const errors = [];
await mkdir('test-results', { recursive: true });
try {
  // All original views, no Home Assistant runtime, network dependencies blocked.
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1024, height: 600 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true });
    if (viewport.width === 1024) {
      await context.addInitScript(() => {
        delete Array.prototype.flatMap;
        delete String.prototype.padStart;
        delete Object.entries;
        delete Object.values;
        delete Promise.prototype.finally;
        delete NodeList.prototype.forEach;
        delete Element.prototype.prepend;
        delete Element.prototype.scrollBy;
        delete Element.prototype.animate;
        delete window.globalThis;
        window.fetch = undefined;
        const supports = CSS.supports.bind(CSS);
        CSS.supports = (...args) => args.join(' ').includes('color-mix(') ? false : supports(...args);
      });
    }
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && message.text().startsWith('Aura ')) errors.push(message.text()); });
    await page.route('**/*', route => {
      if (route.request().url().startsWith(server.url)) return route.continue();
      return route.abort();
    });
    await page.goto(server.url + '/local/aura/index.html?demo=1');
    await page.waitForSelector('.aura[data-sida="hem"]');
    const nav = await page.locator('.nav [data-a="sida"]').evaluateAll(elements => elements.map(el => el.dataset.v));
    assert.ok(nav.length >= 9);
    for (const id of nav) {
      await page.locator(`.nav [data-v="${id}"]`).click();
      await page.waitForFunction(value => document.querySelector('.aura').dataset.sida === value, id);
      assert.equal(await page.locator(`.sida[data-p="${id}"] .fel`).count(), 0, 'No card render failures: ' + id);
      const visible = await page.locator(`.sida[data-p="${id}"]`).boundingBox();
      assert.ok(visible?.width > 200 && visible?.height > 30, 'Visible view ' + id);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
      assert.equal(overflow, false, `No horizontal overflow: ${id} at ${viewport.width}`);
      const scrollingCards = await page.locator(`.sida[data-p="${id}"] .kort, .sida[data-p="${id}"] .kort *`).evaluateAll(elements =>
        elements.filter(el => {
          const s = getComputedStyle(el);
          return el.clientHeight && ((/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2) ||
            (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 2));
        }).map(el => el.className));
      assert.deepEqual(scrollingCards, [], `No internal card scrolling: ${id} at ${viewport.width}`);
    }
    await page.locator('.nav [data-v="ljus"]').click();
    if (viewport.width === 1024) {
      const overlaps = await page.locator('[data-s="ljusrum"] .rumsek').evaluateAll(rooms =>
        rooms.slice(1).filter((room, i) =>
          rooms[i].querySelector('.tiles').getBoundingClientRect().bottom >
          room.querySelector('.rr').getBoundingClientRect().top
        ).map(room => room.querySelector('h2').textContent));
      assert.deepEqual(overlaps, [], 'Lamp cards must not cover the next room heading');
    }
    const lamp = page.locator('[data-p="ljus"] [data-dim="light.vardagsrum"]');
    await lamp.click();
    await page.waitForFunction(() => window.Aura.hass.states['light.vardagsrum'].state === 'off');
    await page.evaluate(() => window.Aura.ljuspanel('light.vardagsrum'));
    await page.waitForSelector('#aura-ljus');
    const dialog = await page.locator('#aura-ljus .lp').boundingBox();
    assert.ok(dialog.width > 200 && dialog.x >= 0 && dialog.y >= 0);
    await page.locator('#aura-ljus [data-v="x"]').click();
    await page.locator('.nav [data-v="varme"]').click();
    const oldTemperature = await page.evaluate(() => window.Aura.hass.states['climate.huset'].attributes.temperature);
    await page.locator('[data-p="varme"] [data-a="vmsteg"][data-v="1"]').click();
    await page.waitForFunction(value => window.Aura.hass.states['climate.huset'].attributes.temperature > value, oldTemperature);
    await page.locator('.nav [data-v="hushall"]').click();
    await page.locator('.todo-ny input').fill('Kaffe');
    await page.locator('.todo-ny input').press('Enter');
    await page.waitForFunction(() => window.Aura.todo['todo.inkop'].some(item => item.summary === 'Kaffe'));
    await page.evaluate(() => window.Aura.info(document.body, 'sensor.temperatur'));
    await page.waitForSelector('#standalone-dialog');
    assert.match(await page.locator('#standalone-dialog').innerText(), /21.5/);
    await page.locator('.dialog-close').click();
    await page.locator('.nav [data-v="system"]').click();
    await page.locator('[data-a="tema"][data-v="mork"]').click();
    await page.waitForSelector('.aura.mork');
    await page.locator('.nav [data-v="hem"]').click();
    assert.ok((await page.locator('[data-s="hero"]').boundingBox()).height >= 200, 'Hero remains visible on short tablets');
    assert.equal(await page.locator('.pill.ok').first().evaluate(element => {
      const style = getComputedStyle(element);
      return style.color === style.backgroundColor;
    }), false, 'Status badges must have foreground/background contrast');
    await page.screenshot({ path: `test-results/demo-${viewport.width}.png`, fullPage: true });
    await context.close();
  }
  // Actual authentication and service exchange against an HA protocol fixture.
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url + '/local/aura/index.html');
  await page.fill('#ha-token', 'bad-token');
  await page.click('#connect');
  await page.waitForFunction(() => document.querySelector('#setup-error').textContent.includes('Token nekades'));
  await page.fill('#ha-token', 'test-token');
  await page.check('#remember');
  await page.click('#connect');
  await page.waitForSelector('.aura[data-sida="hem"]');
  await page.locator('.nav [data-v="ljus"]').click();
  await page.locator('[data-p="ljus"] [data-dim="light.test"]').click();
  await page.waitForFunction(() => window.Aura.hass.states['light.test'].state === 'on');
  assert.ok(server.commands.some(command => command.type === 'call_service' && command.service_data.entity_id === 'light.test'));
  await page.reload();
  await page.waitForSelector('.aura');
  server.disconnect();
  await page.waitForSelector('#connection:visible');
  await page.waitForFunction(() => document.querySelector('#connection').hidden);
  assert.equal(await page.locator('#connection-settings').count(), 0);
  await context.close();

  // URL token authenticates without the form, overrides old credentials, and
  // stays in the address bar for reconnects and ordinary reloads.
  const urlContext = await browser.newContext();
  const urlPage = await urlContext.newPage();
  urlPage.on('pageerror', error => errors.push(error.message));
  await urlPage.goto(server.url + '/local/aura/index.html');
  await urlPage.evaluate(() => localStorage.setItem('aura.standalone.connection',
    JSON.stringify({ url: location.origin, token: 'old-invalid-token' })));
  await urlPage.goto(server.url + '/local/aura/index.html?token=test%2Dtoken&view=tablet#home');
  await urlPage.waitForSelector('.aura');
  assert.equal(urlPage.url(), server.url + '/local/aura/index.html?token=test%2Dtoken&view=tablet#home');
  await urlPage.reload();
  await urlPage.waitForSelector('.aura');
  assert.equal(new URL(urlPage.url()).searchParams.get('token'), 'test-token');
  for (const [suffix, expected] of [['&lite=0', false], ['&lite=1', true], ['', true]]) {
    await urlPage.goto(server.url + '/local/aura/index.html?token=test-token' + suffix);
    await urlPage.waitForSelector('.aura');
    assert.equal(await urlPage.evaluate(() => document.documentElement.classList.contains('lite')), expected);
    assert.equal(new URL(urlPage.url()).searchParams.get('token'), 'test-token');
    assert.equal(await urlPage.locator('#connection-settings').count(), 0);
  }
  assert.equal(await urlPage.evaluate(() => localStorage.getItem('aura.standalone.connection')), null);
  await urlPage.locator('.nav [data-v="ljus"]').click();
  await urlPage.locator('[data-p="ljus"] [data-dim="light.test"]').click();
  await urlPage.waitForFunction(() => window.Aura.hass.states['light.test'].state === 'off');
  const beforeReconnect = server.commands.filter(command => command.type === 'auth').length;
  server.disconnect();
  await urlPage.waitForSelector('#connection:visible');
  await urlPage.waitForFunction(() => document.querySelector('#connection').hidden);
  const auth = server.commands.filter(command => command.type === 'auth');
  assert.equal(auth.length, beforeReconnect + 1);
  assert.equal(auth[auth.length - 1].access_token, 'test-token');
  await urlPage.goto(server.url + '/local/aura/index.html?token=invalid');
  await urlPage.waitForFunction(() => document.querySelector('#setup-error').textContent.includes('Token nekades'));
  assert.equal(new URL(urlPage.url()).searchParams.get('token'), 'invalid');
  await urlPage.goto(server.url + '/local/aura/index.html?token=');
  await urlPage.waitForFunction(() => document.querySelector('#setup-error').textContent.includes('Ange en åtkomsttoken'));
  await urlContext.close();
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: all views, tablet/mobile, controls, dialogs, themes, form/URL authentication, reconnect and URL lite mode.');
} finally {
  await browser.close();
  await server.close();
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { fullFixture, parityFixture } from './parity-fixture.mjs';

// Frozen upstream baseline, also SHA-256 verified against the installed
// Lovelace engine during the migration audit.
const original = process.env.AURA_REFERENCE_ENGINE
  ? await readFile(process.env.AURA_REFERENCE_ENGINE, 'utf8')
  : execFileSync('git', ['show', '5620b41:www/aura/motor.js'], { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 });
const current = await readFile('src/motor.js', 'utf8');
const now = Date.now();
const normalize = value => String(value).replace(/3\.19\.0-standalone\.\d+/g, '3.19.0')
  .replace(/\/local\/aura\/bilder\//g, 'bilder/');
const plain = value => JSON.parse(JSON.stringify(value));

function loadEngine(source, fixture, standalone) {
  const calls = [];
  const hass = { ...fixture.hass, states: plain(fixture.states),
    callService: async (...args) => { calls.push(args); return { response: {} }; },
    callWS: async () => ({}), connection: { subscribeMessage: async () => () => Promise.resolve() }
  };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const context = {
    hass, console, Date: Clock, URL, URLSearchParams, Image: class {},
    localStorage: { getItem: () => null, setItem() {} },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, requestAnimationFrame: () => 1,
    document: { getElementById: () => ({}), querySelector: () => null, hidden: false,
      visibilityState: 'visible', createElement: () => ({ style: {}, setAttribute() {} }), head: { appendChild() {} } },
    navigator: {}, location: { origin: 'http://test', pathname: '/local/aura/index.html', search: '' },
    history: { pushState() {} }, performance: { now: () => 0 },
    innerWidth: 1280, innerHeight: 800, addEventListener() {}, dispatchEvent() {}, scrollTo() {},
    matchMedia: () => ({ matches: false }),
    fetch: async () => ({ json: async () => [], ok: true }),
    AuraApiUrl: path => path,
    AuraIcon: (icon, px = 20) => `<ha-icon icon="${esc(icon)}" style="--mdc-icon-size:${px}px;width:${px}px;height:${px}px;display:inline-flex;flex:none"></ha-icon>`
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(standalone ? source.replace('export function initEngine', 'function initEngine') + '\ninitEngine(hass);'
    : `(function(hass) { ${source}\n})(hass);`, context);
  const engine = context.Aura;
  engine.k = engine.konf(plain(fixture.settings));
  return { engine, calls };
}

async function assertParity(fixture) {
  const old = loadEngine(original, fixture, false), app = loadEngine(current, fixture, true);
  // Bil-sidan (standalone.3) och sammanslagningen Garage+Väder→Utomhus är tillägg utöver originalets sidor; filtrera bort dem ur jämförelsen.
  const utanTillagg = lista => lista.filter(x => !['bil', 'vader', 'portar'].includes(x[0]));
  assert.deepEqual(plain(utanTillagg(app.engine.SIDOR)), plain(utanTillagg(old.engine.SIDOR)));
  assert.deepEqual(plain(utanTillagg(app.engine.sidor(app.engine.k))), plain(utanTillagg(old.engine.sidor(old.engine.k))));
  assert.equal(normalize(JSON.stringify(app.engine.k)), normalize(JSON.stringify(old.engine.k)), 'All resolved home settings match');
  const slots = Object.keys(old.engine.S);
  assert.equal(slots.length, 49, 'Audit must cover every original card renderer');
  // Nya kortfunktioner från Desktop Dashboard (smartladdning, vitvaror, matsedel, laddboxnyckeltal) får finnas utöver originalets 49.
  assert.deepEqual(Object.keys(app.engine.S).filter(x => !slots.includes(x)).sort(), ['boxstat', 'matsedel', 'smart', 'vitvaror']);
  assert.deepEqual(Object.keys(app.engine.S).filter(x => slots.includes(x)), slots);
  const stripCSS = html => normalize(html.replace(/<style>[\s\S]*?<\/style>/g, ''));
  const skalUtanBil = html => stripCSS(html)
    .replace(/<div class="el-vanster">(<div[^>]*data-s="elnu"[^>]*><\/div>)<div[^>]*data-s="elbil"[^>]*><\/div><\/div>/, '$1')
    .replace(/ medbil/g, '')
    .replace(/<button class="navk" data-a="sida" data-v="(?:bil|portar)"[\s\S]*?<\/button>/, '')
    .replace(/\n\s*<section class="sida" data-p="(?:bil|portar)">[\s\S]*?<\/section>/, '')
    .replace(/<div class="kort portlagen" data-s="portlagen"[^>]*><\/div>/g, '')
    .replace(/<div class="kort portkort" data-s="portgrupp"[^>]*><\/div>/g, '')
    .replace(/Utomhus/g, 'Väder');
  assert.equal(skalUtanBil(app.engine.skal(app.engine.k)), skalUtanBil(old.engine.skal(old.engine.k)), 'Navigation, page structure, slots and administration links match');
  for (const name of slots) {
    if (name === 'spa' && !app.engine.k.spa) continue; // Not mounted without a spa.
    const args = name === 'portgrupp' ? ['markis', 'gardin', 'rullgardin', 'garage'] :
      name === 'varmekort' ? app.engine.k.varme.map(item => item.e) : [''];
    for (const arg of args) {
      const before = old.engine.S[name](arg, old.engine.k);
      let after = app.engine.S[name](arg, app.engine.k);
      // Elbilsrutans/förslagets länk går till Bil-sidan i stället för Energi (standalone.3+)
      if (name === 'enheter' || name === 'forslag') after = after.replace(/data-v="bil"/g, 'data-v="energi"');
      assert.equal(normalize(after), normalize(before), 'Original card content: ' + name + '/' + arg);
    }
  }
  const actions = [
    { a: 'scen', e: 'scene.cozy' }, { a: 'tj', d: 'light.turn_on', e: 'light.vardagsrum', x: '{"brightness_pct":40}' },
    { a: 'port', d: 'close_cover', e: 'cover.garage' }, { a: 'vmlage', e: 'climate.huset', v: 'heat' },
    { a: 'media', d: 'media_play_pause' }, { a: 'allapa' }, { a: 'allaav' }
  ];
  for (const engine of [old.engine, app.engine]) {
    for (const dataset of actions) {
      const button = { dataset, classList: { contains: () => false, add() {}, toggle() {} }, closest: () => null };
      await engine.klick({ target: { closest: () => button }, stopPropagation() {} }, { contains: () => true });
    }
  }
  assert.deepEqual(plain(app.calls), plain(old.calls), 'Same controls emit the same service calls');
}

test('original and standalone match all ten pages, 49 card renderers and device commands', async () => {
  await assertParity(fullFixture());
});

test('explicit pages control selection, order and navigation without requiring Home', () => {
  const fixture = fullFixture();
  fixture.settings._sidor = ['energi', 'ljus', 'energi', 'unknown'];
  const { engine } = loadEngine(current, fixture, true);
  assert.deepEqual(plain(engine.sidor(engine.k).map(s => s[0])), ['energi', 'ljus']);
  const html = engine.skal(engine.k);
  assert.doesNotMatch(html, /data-p="(?:hem|media|sakerhet|system)"/);
  engine.sida = 'energi';
  engine.byt('system');
  assert.equal(engine.sida, 'energi');
  engine.byt('ljus');
  assert.equal(engine.sida, 'ljus');
  assert.equal(engine.dir, 'fram');
  engine.k.sidor = [];
  assert.deepEqual(plain(engine.sidor(engine.k).map(s => s[0])), ['hem']);
});

if (process.env.AURA_PARITY_CONFIG) {
  test('the actual imported home retains original navigation, settings, card content and controls', async () => {
    const config = JSON.parse(await readFile(process.env.AURA_PARITY_CONFIG, 'utf8'));
    // Tilläggen från Desktop Dashboard (standalone.3) har ingen motsvarighet i originalmotorn.
    // Pariteten gäller den ursprungliga delmängden av inställningarna; tilläggen testas i desktop-features.test.mjs.
    const hem = JSON.parse(JSON.stringify(config.mitt_hem));
    delete hem._enheter; delete hem._vitvaror; delete hem._matsedel; delete hem._huslage; delete hem._huslage_slut;
    if (hem._elbil) { delete hem._elbil.box_prefix; delete hem._elbil.smart_prefix; delete hem._elbil.service;
      delete hem._elbil.laddlage; delete hem._elbil.laddlage_pa; delete hem._elbil.laddlage_av; }
    await assertParity(parityFixture(hem));
  });
}

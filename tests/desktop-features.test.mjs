import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createDemo } from '../src/demo.js';

// Funktioner som Desktop Dashboard hade men Aura saknade: laddbox/statistik och
// smartladdning i elbilen, extra enheter (timer/switchar/hjälpare) på Hem,
// vitvaror och matsedel i Hushåll samt husläge i Värme. Allt är valfritt:
// utan nya nycklar i konfigen ska inställningarna vara exakt som i originalet.
const source = await readFile('src/motor.js', 'utf8');

function loadEngine(settings) {
  const demo = createDemo(() => {});
  const calls = [];
  const hass = demo.hass;
  const demoCall = hass.callService;
  hass.callService = async (...args) => { calls.push(args); return demoCall(...args); };
  const now = Date.now();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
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
    AuraIcon: (icon, px = 20) => `<ha-icon icon="${esc(icon)}"></ha-icon>`
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source.replace('export function initEngine', 'function initEngine') + '\ninitEngine(hass);', context);
  const engine = context.Aura;
  engine.k = engine.konf(JSON.parse(JSON.stringify(settings)));
  return { engine, calls, hass };
}

const demoSettings = createDemo(() => {}).settings;
const medElbil = JSON.parse(JSON.stringify(demoSettings));
medElbil._elbil = { namn: 'Elbilen', batteri: 'sensor.bil_batteri', rackvidd: 'sensor.bil_rackvidd', laddstatus: 'binary_sensor.bil_laddar',
  effekt: 'sensor.bil_laddeffekt', kabel: 'binary_sensor.bil_kabel', mal: 'number.bil_mal', laddbox: 'switch.laddbox', kapacitet: 77, laddeffekt: 11,
  box_prefix: 'laddbox', smart_prefix: 'smartladdning', service: 'sensor.bil_service',
  laddlage: 'input_select.laddlage', laddlage_pa: 'input_datetime.laddlage', laddlage_av: 'input_datetime.laddlage' };

test('Desktop-funktioner läses in i konfigen när de ställts in', () => {
  const { engine } = loadEngine(medElbil);
  const k = engine.k;
  assert.equal(k.elbil.box, 'laddbox');
  assert.equal(k.elbil.smartP, 'smartladdning');
  assert.equal(k.elbil.service, 'sensor.bil_service');
  assert.equal(k.elbil.laddlage, 'input_select.laddlage');
  assert.equal(k.enheter.length, 3);
  assert.equal(k.enheter[2].varde, 'input_number.tv_max_volym');
  assert.equal(k.enheter[2].enhet, '%');
  assert.equal(k.vitvaror.length, 3);
  assert.equal(k.matsedel[1].namn, 'Gånghesterskolan');
  assert.equal(k.huslage, 'input_select.huslage');
  assert.equal(k.huslageSlut, 'input_datetime.huslage_slut');
});

test('utan nya nycklar tillkommer inga inställningar (paritet med originalet)', () => {
  const settings = JSON.parse(JSON.stringify(medElbil));
  delete settings._enheter; delete settings._vitvaror; delete settings._matsedel;
  delete settings._huslage; delete settings._huslage_slut;
  delete settings._elbil.box_prefix; delete settings._elbil.smart_prefix; delete settings._elbil.service;
  delete settings._elbil.laddlage; delete settings._elbil.laddlage_pa; delete settings._elbil.laddlage_av;
  const { engine } = loadEngine(settings);
  for (const key of ['enheter', 'vitvaror', 'matsedel', 'huslage', 'huslageSlut']) assert.ok(!(key in engine.k), key + ' ska saknas');
  for (const key of ['box', 'smartP', 'laddlage', 'laddlagePa', 'laddlageAv', 'service']) assert.ok(!(key in engine.k.elbil), key + ' ska saknas i elbilen');
  const skal = engine.skal(engine.k).replace(/<style>[\s\S]*?<\/style>/g, '');
  assert.doesNotMatch(skal, /data-s="(smart|vitvaror|matsedel)"/);
});

test('laddbox och smartladdning hittas via prefix och visas i korten', () => {
  const { engine } = loadEngine(medElbil);
  const k = engine.k;
  const box = engine.boxData(k);
  assert.equal(box.txt, 'Laddar');
  assert.equal(box.dag, 6.3);
  assert.equal(box.max, 16);
  const smart = engine.smartData(k);
  assert.equal(smart.statusTxt, 'Laddar nu');
  assert.equal(smart.bars.length, 48);
  assert.ok(smart.bars.some(Boolean), 'planerade pass ska markeras');
  assert.equal(smart.bars[23], 2, 'start 23:30 ger 2/4 i timme 23');
  assert.equal(smart.bars[24], 4, 'hel planerad timme ger 4/4');
  assert.equal(smart.bars[29], 2, 'stopp 05:30 ger 2/4 i timme 05');
  assert.match(smart.planTxt, /05:30/, 'planerad laddning ska ha en sluttid oavsett om passet startat än eller inte');
  assert.equal(smart.startId, 'button.smartladdning_manually_start_charging');
  assert.ok(smart.varden.some(x => x.label === 'Prisgräns' && x.varde.includes('kr/kWh')));
  assert.ok(smart.vxl.some(x => x.label === 'Kontinuerlig laddning'));

  const elbil = engine.S.elbil('', k);
  assert.match(elbil, /Laddboxen/);
  assert.match(elbil, /Service om/);
  assert.match(elbil, /4\s488 km/);
  assert.match(engine.S.boxstat('', k), /Laddat idag/);
  assert.match(engine.S.boxstat('', k), /Max ström/);
  assert.doesNotMatch(engine.S.elstat('', k), /Laddat idag/, 'laddboxnyckeltalen hör till Bil-sidan');

  const smartHtml = engine.S.smart('', k);
  assert.match(smartHtml, /Smart laddning/);
  assert.match(smartHtml, /Starta nu/);
  assert.match(smartHtml, /sm-axel/, 'tidaxel under staplarna');
  assert.match(smartHtml, /class="sm-nu" style="left:[\d.]+%"/, 'nu-pil positionerad vid aktuell timme');
  assert.match(smartHtml, /Imorgon/, 'midnattsmarkering i axeln');
  assert.match(smartHtml, /andel av timmen/, 'förklaring av stapplehöjden');
  assert.doesNotMatch(smartHtml, /Prisgräns/, 'inställningar fällda som standard');
  engine.smartOppna = true;
  const smartOppna = engine.S.smart('', k);
  assert.match(smartOppna, /Laddläge &amp; schema|Prisgräns/);
  assert.match(smartOppna, /Laddläge/);
  assert.match(smartOppna, /Kontinuerlig laddning/);
});

test('extra enheter, vitvaror, matsedel och husläge renderas där de hör hemma', () => {
  const { engine } = loadEngine(medElbil);
  const k = engine.k;
  const enheter = engine.S.enheter('', k);
  assert.match(enheter, /TV Plug/);
  assert.match(enheter, /Kupévärmare/);
  assert.match(enheter, /timer\.start/);
  assert.match(enheter, /TV-volymstak/);
  assert.match(enheter, /20 %/);
  const vitvaror = engine.S.vitvaror('', k);
  assert.match(vitvaror, /Tvättmaskin/);
  assert.match(vitvaror, /1 kör|1 av .* kör/);
  assert.match(vitvaror, /Diskmaskin/);
  const matsedel = engine.S.matsedel('', k);
  assert.match(matsedel, /Skogsgläntan/);
  assert.match(matsedel, /Grillkorv med bröd/);
  assert.match(matsedel, /Julgröt/);
  assert.match(matsedel, /Quorngryta med couscous/);
  const vmlagen = engine.S.vmlagen('', k);
  assert.match(vmlagen, /Husets läge/);
  assert.match(vmlagen, /Super Saver/);
  assert.match(vmlagen, /Slut 19:00/);
  const skal = engine.skal(k);
  assert.match(skal, /data-p="bil"/);
  assert.match(skal, /data-s="smart"/);
  assert.match(skal, /data-s="boxstat"/);
  assert.match(skal, /data-s="vitvaror"/);
  assert.match(skal, /data-s="matsedel"/);
  const energiAvsnitt = (skal.match(/<section class="sida" data-p="energi">[\s\S]*?<\/section>/) || [''])[0];
  assert.ok(energiAvsnitt, 'Energi-sektionen finns i skalet');
  assert.doesNotMatch(energiAvsnitt, /data-s="(?:elbil|smart)"/, 'bilstyrningen bor på Bil-sidan, inte Energi');
  assert.doesNotMatch(energiAvsnitt, /el-vanster/, 'vänsterkolumnen med elbilen är borttagen från Energi');
  assert.match(engine.S.enheter('', k), /data-v="bil"/, 'Hem-rutan för elbilen länkar till Bil-sidan');
});

test('timer-rutan startar timern med konfigurerad varaktighet', async () => {
  const { engine, calls } = loadEngine(medElbil);
  const button = { dataset: { a: 'tj', d: 'timer.start', e: 'timer.kup_varmare', x: '{"duration":"00:30:00"}' },
    classList: { contains: () => false, add() {}, toggle() {} }, closest: () => null };
  await engine.klick({ target: { closest: () => button }, stopPropagation() {} }, { contains: () => true });
  assert.ok(calls.some(([dom, tj, data]) => dom === 'timer' && tj === 'start' && data.entity_id === 'timer.kup_varmare' && data.duration === '00:30:00'),
    'timer.start ska anropas med varaktigheten');
});

test('Garage och Väder är sammanslagna till Utomhus; gamla portar i _sidor mappas dit', () => {
  const settings = JSON.parse(JSON.stringify(medElbil));
  settings._sidor = ['hem', 'portar', 'vader', 'energi'];
  const { engine } = loadEngine(settings);
  assert.deepEqual(JSON.parse(JSON.stringify(engine.sidor(engine.k).map(s => s[0]))), ['hem', 'vader', 'energi']);
  assert.equal(engine.SIDOR.find(s => s[0] === 'vader')[1], 'Utomhus');
  assert.ok(!engine.SIDOR.some(s => s[0] === 'portar'));
  const skal = engine.skal(engine.k);
  assert.doesNotMatch(skal, /data-p="portar"/);
  assert.match(skal, /data-s="portlagen"/, 'garagelägena ligger på Utomhus-sidan');
  assert.match(skal, /data-s="portgrupp"/, 'garagegruppen ligger på Utomhus-sidan');
  assert.match(skal, /data-s="vprog"/, 'väderprognosen ligger kvar på samma sida');
});

test('Energi-knappen får dollarbadgen i stället för anonym prick när elen är billig', () => {
  const { engine, hass } = loadEngine(medElbil);
  const k = engine.k;
  const midnatt = new Date(); midnatt.setHours(0, 0, 0, 0);
  const mk = (dag, fn) => Array.from({ length: 24 }, (_, h) => ({ start: new Date(+midnatt + dag * 864e5 + h * 36e5).toISOString(), value: fn(h) }));
  const btn = { dataset: { v: 'energi' } };
  const rot = { querySelectorAll: () => [btn] };
  const elpris = hass.states['sensor.elpris'];
  // Billigt nu: priset under gränsen (1 kr/kWh) hela dygnet
  elpris.state = '0.4';
  elpris.attributes.raw_today = mk(0, () => 0.4); elpris.attributes.raw_tomorrow = mk(1, () => 0.4);
  elpris.last_updated = '2026-12-13T00:00:00+01:00';
  engine.prickSatt(rot, k);
  assert.equal(btn.dataset.prick, 'ok');
  assert.equal(btn.dataset.pricktxt, '$');
  // Dyrt nu och billigast först imorgon: pricken och texten ska bort
  elpris.state = '2.0';
  elpris.attributes.raw_today = mk(0, () => 2); elpris.attributes.raw_tomorrow = mk(1, h => h >= 4 && h < 7 ? 0.2 : 2);
  elpris.last_updated = '2026-12-13T01:00:00+01:00';
  engine.prickSatt(rot, k);
  assert.equal(btn.dataset.prick, undefined);
  assert.equal(btn.dataset.pricktxt, undefined);
});

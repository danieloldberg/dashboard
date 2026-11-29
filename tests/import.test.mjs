import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
const exec = promisify(execFile);

test('imports the original settings, drops loader code, and never overwrites a home', async t => {
  await mkdir('test-results', { recursive: true });
  const directory = await mkdtemp(resolve('test-results/import-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const output = directory + '/config.json';
  await exec(process.execPath, ['scripts/import-config.mjs', 'legacy/dashboard/aura_dashboard.yaml', output]);
  const result = JSON.parse(await readFile(output, 'utf8'));
  assert.ok(result.mitt_hem._rum.length);
  assert.equal(result.lite, true);
  assert.equal(result.mitt_hem.motor, undefined);
  assert.equal(result.button_card_templates, undefined);
  await writeFile(output, 'DO NOT OVERWRITE');
  await assert.rejects(exec(process.execPath, ['scripts/import-config.mjs', 'legacy/dashboard/aura_dashboard.yaml', output]));
  assert.equal(await readFile(output, 'utf8'), 'DO NOT OVERWRITE');
});

test('imports HA storage exports without dropping nested devices, false, empty or zero values', async t => {
  await mkdir('test-results', { recursive: true });
  const directory = await mkdtemp(resolve('test-results/import-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const settings = {
    _elpris: 'sensor.nordpool', _el_prefix: 'hem', _el_effekt: 'sensor.power',
    _vader: 'weather.hem', _handla: [{ lista: 'todo.ica', butik: 'Butik' }],
    _rum: [{ namn: 'Kök', lampor: [{ entity: 'light.kitchen', typ: 'led' }] }],
    _elbil: { batteri: 'sensor.car_battery', bild: 'data:image/svg+xml,<svg></svg>' },
    _bakgrundsbild: '', _radar: false, _vilo: 0
  };
  const input = directory + '/lovelace.json', output = directory + '/config.json';
  await writeFile(input, JSON.stringify({ data: { config: {
    button_card_templates: { mitt_hem: { variables: settings }, aura_app: { variables: { motor: 'loader' } } }
  } } }));
  await exec(process.execPath, ['scripts/import-config.mjs', input, output]);
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')).mitt_hem, settings);
});

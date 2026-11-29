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

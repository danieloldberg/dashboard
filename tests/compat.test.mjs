import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from 'acorn';
import { compatibleText } from '../scripts/compat.mjs';

test('shipped scripts are ES5 with no module loader or HA frontend dependency', async () => {
  for (const file of ['app.js', 'qrcode.js', 'barcode.js']) parse(await readFile('www/aura/' + file, 'utf8'), { ecmaVersion: 5 });
  const html = await readFile('www/aura/index.html', 'utf8');
  assert.doesNotMatch(html, /type="module"|\/frontend_latest\/|button-card/);
});

test('legacy CSS transforms nested colors, modal placement and grid gaps', () => {
  const css = compatibleText('.x { inset:0;place-items:center;gap:12px;width:min(420px,94vw);height:100dvh;background:color-mix(in srgb, rgb(var(--c)) 18%, var(--yta)); }');
  assert.match(css, /top:0;right:0;bottom:0;left:0/);
  assert.match(css, /align-items:center;justify-items:center/);
  assert.match(css, /grid-gap:12px/);
  assert.match(css, /width:420px;max-width:94vw/);
  assert.match(css, /height:100vh/);
  assert.match(css, /background:var\(--yta\)/);
  assert.match(compatibleText('color-mix(in srgb, var(--ok) 14%, transparent)'), /rgba\(128,128,128,0.14\)/);
});

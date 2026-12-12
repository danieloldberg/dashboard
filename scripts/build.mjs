import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { transformAsync } from '@babel/core';
import { build } from 'esbuild';
import { parse } from 'acorn';
import { compatibleText, standaloneText } from './compat.mjs';

await mkdir('www/aura', { recursive: true });
const motor = await readFile('src/motor.js', 'utf8');
let iconSources = motor + await readFile('src/app.js', 'utf8') + await readFile('src/demo.js', 'utf8');
for (const filename of ['www/aura/config.example.json', 'www/aura/config.json', 'legacy/dashboard/aura_dashboard.yaml']) {
  try { iconSources += await readFile(filename, 'utf8'); } catch (_) {}
}
const names = new Set(iconSources.match(/mdi:[a-z0-9-]+/g));
names.add('mdi:help-circle-outline');
const available = new Set(await readdir('node_modules/@mdi/svg/svg'));
const icons = {};
for (const name of names) {
  const file = name.slice(4) + '.svg';
  if (!available.has(file)) continue;
  const svg = await readFile('node_modules/@mdi/svg/svg/' + file, 'utf8');
  icons[name] = svg.match(/<path[^>]*\bd="([^"]+)"/)?.[1] || '';
}
// In-memory module: generated icon data never needs a separate source file.
const result = await build({
  entryPoints: ['src/app.js'], bundle: true, write: false, format: 'iife', target: 'esnext',
  plugins: [{
    name: 'aura-assets',
    setup(builder) {
      builder.onResolve({ filter: /icons\.generated\.js$/ }, () => ({ path: 'icons', namespace: 'aura' }));
      builder.onLoad({ filter: /.*/, namespace: 'aura' }, () => ({ contents: 'export const icons = ' + JSON.stringify(icons), loader: 'js' }));
      builder.onLoad({ filter: /motor\.js$/ }, async () => {
        const converted = await transformAsync(motor, {
          configFile: false, babelrc: false, compact: true,
          plugins: [({ types: t }) => ({ visitor: {
            TemplateLiteral: { exit(path) {
              const native = t.cloneNode(path.node, true), legacy = t.cloneNode(path.node, true);
              for (const [node, convert] of [[native, standaloneText], [legacy, compatibleText]]) {
                node.quasis.forEach(quasi => {
                  quasi.value.raw = convert(quasi.value.raw);
                  if (quasi.value.cooked != null) quasi.value.cooked = convert(quasi.value.cooked);
                });
              }
              const changed = native.quasis.some((quasi, i) => quasi.value.raw !== legacy.quasis[i].value.raw);
              path.replaceWith(changed ? t.conditionalExpression(
                t.memberExpression(t.identifier('window'), t.identifier('AuraLegacyCSS')), legacy, native
              ) : native);
              path.skip();
            } },
            StringLiteral(path) {
              const native = standaloneText(path.node.value), legacy = compatibleText(path.node.value);
              if (native === legacy) path.node.value = native;
              else {
                path.replaceWith(t.conditionalExpression(t.memberExpression(t.identifier('window'), t.identifier('AuraLegacyCSS')),
                  t.stringLiteral(legacy), t.stringLiteral(native)));
                path.skip();
              }
            }
          } })]
        });
        return { contents: converted.code, loader: 'js' };
      });
    }
  }]
});
const transformed = await transformAsync(result.outputFiles[0].text, {
  configFile: false, babelrc: false, sourceType: 'script', comments: false, compact: true,
  presets: [['@babel/preset-env', { targets: { ie: '11' }, modules: false, useBuiltIns: false }]]
});
// The distributable must parse as ES5, including bundled dependencies.
parse(transformed.code, { ecmaVersion: 5 });
await writeFile('www/aura/app.js', '/* Aura standalone · MIT · build: npm run build */\n' + transformed.code + '\n');
await writeFile('www/aura/app.css', await readFile('src/app.css', 'utf8'));
const qr = await readFile('node_modules/qrcode-generator/qrcode.js', 'utf8');
parse(qr, { ecmaVersion: 5 });
await copyFile('node_modules/qrcode-generator/qrcode.js', 'www/aura/qrcode.js');
const barcode = await build({ entryPoints: ['src/barcode.js'], bundle: true, write: false, format: 'iife', target: 'esnext' });
const barcodeES5 = await transformAsync(barcode.outputFiles[0].text, {
  configFile: false, babelrc: false, sourceType: 'script', comments: false, compact: true,
  presets: [['@babel/preset-env', { targets: { ie: '11' }, modules: false, useBuiltIns: false }]]
});
parse(barcodeES5.code, { ecmaVersion: 5 });
await writeFile('www/aura/barcode.js', barcodeES5.code + '\n');
await mkdir('www/aura/fonts', { recursive: true });
for (const weight of [300, 400, 500, 600, 700, 800]) {
  await copyFile(`node_modules/@fontsource/manrope/files/manrope-latin-${weight}-normal.woff2`, `www/aura/fonts/manrope-${weight}.woff2`);
}
await writeFile('www/aura/THIRD-PARTY.txt',
  'Aura uses core-js (MIT), whatwg-fetch (MIT), qrcode-generator (MIT), Material Design Icons (Apache-2.0), ZXing (Apache-2.0) and Manrope (SIL OFL-1.1).\n\n' +
  await readFile('node_modules/core-js/LICENSE', 'utf8') + '\n\n' +
  await readFile('node_modules/whatwg-fetch/LICENSE', 'utf8') + '\n\n' +
  await readFile('node_modules/@mdi/svg/LICENSE', 'utf8') + '\n\n' +
  'qrcode-generator: Copyright (c) 2009 Kazuhiko Arase. MIT license.\n' +
  'https://github.com/kazuhikoarase/qrcode-generator\n\n' +
  await readFile('node_modules/@zxing/library/LICENSE', 'utf8') + '\n\n' +
  await readFile('node_modules/@fontsource/manrope/LICENSE', 'utf8'));
console.log(`Built www/aura/app.js (${Math.round(transformed.code.length / 1024)} KiB, ES5) with ${Object.keys(icons).length} local icons.`);

import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { transformAsync } from '@babel/core';
import { build } from 'esbuild';
import { parse } from 'acorn';
import { compatibleText } from './compat.mjs';

await mkdir('www/aura', { recursive: true });
const motor = await readFile('src/motor.js', 'utf8');
let iconSources = motor + await readFile('src/app.js', 'utf8');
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
          plugins: [() => ({ visitor: {
            TemplateElement(path) {
              // raw/cooked must remain consistent when escaping backslashes.
              path.node.value.raw = compatibleText(path.node.value.raw);
              if (path.node.value.cooked != null) path.node.value.cooked = compatibleText(path.node.value.cooked);
            },
            StringLiteral(path) { path.node.value = compatibleText(path.node.value); }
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
await writeFile('www/aura/THIRD-PARTY.txt',
  'Aura uses core-js (MIT), whatwg-fetch (MIT), qrcode-generator (MIT) and Material Design Icons (Apache-2.0).\n\n' +
  await readFile('node_modules/core-js/LICENSE', 'utf8') + '\n\n' +
  await readFile('node_modules/whatwg-fetch/LICENSE', 'utf8') + '\n\n' +
  await readFile('node_modules/@mdi/svg/LICENSE', 'utf8') + '\n\n' +
  'qrcode-generator: Copyright (c) 2009 Kazuhiko Arase. MIT license.\n' +
  'https://github.com/kazuhikoarase/qrcode-generator\n');
console.log(`Built www/aura/app.js (${Math.round(transformed.code.length / 1024)} KiB, ES5) with ${Object.keys(icons).length} local icons.`);

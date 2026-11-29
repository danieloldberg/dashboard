import { readFile, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';

const [input, output = 'www/aura/config.json'] = process.argv.slice(2);
if (!input) {
  console.error('Användning: npm run import-config -- dashboard.yaml|lovelace.json [config.json]');
  process.exitCode = 1;
} else {
  const source = parse(await readFile(input, 'utf8'));
  const dashboard = source?.data?.config || source?.config || source;
  const settings = dashboard?.button_card_templates?.mitt_hem?.variables || dashboard?.mitt_hem || dashboard;
  if (!settings || Array.isArray(settings) || typeof settings !== 'object' || !Object.keys(settings).some(key => key.startsWith('_'))) {
    throw new Error('Hittade inget mitt_hem-block med Aura-inställningar.');
  }
  const mitt_hem = Object.fromEntries(Object.entries(settings).filter(([key]) => key.startsWith('_') && key !== '_motor_url'));
  // Exclusive creation protects a previously configured home.
  await writeFile(output, JSON.stringify({ homeAssistantUrl: '', lite: true, mitt_hem }, null, 2) + '\n', { flag: 'wx' });
  console.log('Konverterade inställningarna till ' + output);
}

// Guard: tokens.css must keep the brand values of the design source of truth.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8').toLowerCase();
const json = JSON.parse(
  readFileSync(new URL('../../../docs/05_maquette/sporting-connect-tokens.json', import.meta.url), 'utf8'),
);
const brand = Object.values(json.color.brand).map((t) => t.value.toLowerCase());
const missing = brand.filter((hex) => !css.includes(hex));
if (missing.length) {
  console.error('tokens.css is missing brand colors:', missing);
  process.exit(1);
}
console.log(`tokens OK (${brand.length} brand colors present)`);

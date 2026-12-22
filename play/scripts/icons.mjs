// Copies the icons used by the site out of Fluent Emoji (MIT) into src/content/icons.json.
// Run `npm run icons` after using a new icon name in src/.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const set = JSON.parse(
  readFileSync(join(root, 'node_modules/@iconify-json/fluent-emoji-flat/icons.json'), 'utf8'),
);

const sources = readdirSync(join(root, 'src'), { recursive: true })
  .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
  .map((f) => readFileSync(join(root, 'src', f), 'utf8'));
// Every quoted word that is the name of an icon. A few extra matches do no harm.
const words = new Set(sources.join('\n').match(/[a-z0-9]+(?:-[a-z0-9]+)*/g));

const icons = {};
for (const name of [...words].sort()) {
  const source = set.icons[name] ?? set.icons[set.aliases?.[name]?.parent];
  if (!source) continue;
  // Ids must stay unique when several icons are drawn in one picture.
  icons[name] = source.body
    .replace(/id="([^"]+)"/g, `id="${name}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${name}-$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${name}-$1"`);
}
writeFileSync(join(root, 'src/content/icons.json'), JSON.stringify(icons, null, 1) + '\n');
console.log(`${Object.keys(icons).length} icons`);

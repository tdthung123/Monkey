import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes dist/sw.js with the list of every built file, so the site works offline. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    closeBundle() {
      const dist = join(import.meta.dirname, 'dist');
      const files = readdirSync(dist, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.woff'))
        .map((f) => join(f.parentPath, f.name))
        // Pictures for link previews and the install window: never shown on the site itself.
        .filter((f) => !f.startsWith(join(dist, 'share')))
        .sort();
      const hash = createHash('sha256');
      files.forEach((f) => hash.update(f).update(readFileSync(f)));
      const list = files.map((f) => f.slice(dist.length + 1)).filter((f) => f !== 'index.html');
      const source = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8')
        .replace('__FILES__', JSON.stringify(['./', ...list]))
        .replace('__VERSION__', hash.digest('hex').slice(0, 12));
      writeFileSync(join(dist, 'sw.js'), source);
    },
  };
}

export default defineConfig({
  // Relative URLs: works at tdthung123.github.io/<any repo name>/ .
  base: './',
  // Everything is one small site that must work offline: one file is fine.
  build: { chunkSizeWarningLimit: 1300 },
  plugins: [react(), tailwindcss(), offline()],
});

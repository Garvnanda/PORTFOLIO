import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';

const FILE = new URL('./src/content/portfolio.json', import.meta.url);
const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/**
 * The owner's words on their way into the site. What is hidden is taken out here, before anything
 * is built from it, so it is in no download; and the page gets the title and description that
 * whoever does not run scripts will see.
 */
const words = (): Plugin => ({
  name: 'words',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/content/portfolio.json')) return;
    return JSON.stringify(JSON.parse(code, (_, value) => (Array.isArray(value) ? value.filter((v) => !v?.hidden) : value)));
  },
  transformIndexHtml(html) {
    const { site } = JSON.parse(readFileSync(FILE, 'utf8'));
    return html.replace(/%(title|description|share)%/g, (_, key) => site[key].replace(/[&<>"]/g, (c: string) => ENTITIES[c]));
  },
});

export default defineConfig({
  plugins: [words(), react(), glsl()],
  // Not the default `assets`: browsers may hold a 404 from there for a year. See docs/TECHNICAL.md, "Hosting".
  build: { assetsDir: 'static' },
});

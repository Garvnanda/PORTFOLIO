import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';
import { dressed } from './src/built.ts';

const FILE = new URL('./src/content/portfolio.json', import.meta.url);

/**
 * The owner's words on their way into the site. What is hidden is taken out here, before anything
 * is built from it, so it is in no download; and the page gets its title and colours. The panel puts
 * in another `read`, with what is typed and not saved.
 */
const words = (): Plugin => {
  const api = { read: () => readFileSync(FILE, 'utf8') };
  return {
    name: 'words',
    enforce: 'pre',
    api,
    transform(code, id) {
      if (!id.endsWith('/src/content/portfolio.json')) return;
      return JSON.stringify(JSON.parse(code, (_, value) => (Array.isArray(value) ? value.filter((v) => !v?.hidden) : value)));
    },
    // Before the styles in it are read as styles.
    transformIndexHtml: { order: 'pre', handler: (html) => dressed(html, JSON.parse(api.read())) },
  };
};

export default defineConfig({
  plugins: [words(), react(), glsl()],
  // Not the default `assets`: browsers may hold a 404 from there for a year. See docs/TECHNICAL.md, "Hosting".
  build: { assetsDir: 'static' },
});

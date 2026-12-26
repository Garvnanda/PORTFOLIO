import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
  plugins: [react(), glsl()],
  // Not the default `assets`: browsers may hold a 404 from there for a year. See docs/TECHNICAL.md, "Hosting".
  build: { assetsDir: 'static' },
});

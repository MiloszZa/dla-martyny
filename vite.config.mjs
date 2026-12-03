import { defineConfig } from 'vite';
import teksty from './teksty.mjs';

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0 },
  plugins: [teksty()],
});

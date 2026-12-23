import { defineConfig } from 'vite';

// Relative paths let the built game run from any folder or web host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });

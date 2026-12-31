import type { Server } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { attachRelay } from './server/relay.ts';

/** Online rooms work in `npm run dev` and `npm run preview` too. */
const onlineRooms: Plugin = {
  name: 'sweet-day-online-rooms',
  configureServer(server) {
    if (server.httpServer) attachRelay(server.httpServer as Server);
  },
  configurePreviewServer(server) {
    attachRelay(server.httpServer as Server);
  },
};

export default defineConfig({
  base: './',
  plugins: [onlineRooms],
  server: { port: 5173, open: false },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0, // keep pixel-art PNGs as separate files
    chunkSizeWarningLimit: 2000, // Phaser is a single large chunk
  },
});

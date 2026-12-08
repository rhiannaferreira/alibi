import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Frontend-only dev server with mock data (the @devvit/start plugin only supports `vite build`).
 * From the alibi folder:
 *
 *   npx vite --config src/client/vite.mock.config.ts
 *
 * then open http://localhost:5174/game.html (full game) or /splash.html (feed view).
 * Add ?case=3 to play case #3. The real build (`npm run build`) never includes mocks.
 */
export default defineConfig({
  root: 'src/client',
  plugins: [react()],
  server: { port: 5174, host: true },
  build: { outDir: '../../dist/mock-preview', emptyOutDir: true },
});

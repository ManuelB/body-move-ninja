import { defineConfig } from 'vitest/config';
import { licenses } from './scripts/licenses-plugin.mjs';
import { cspMetaTag, SECURITY_HEADERS } from './server/headers.mjs';
import { lanHttps } from './server/lan-https.mjs';

export default defineConfig({
  // Relative URLs, so the build also works in a subfolder such as /body-move-ninja/.
  base: './',
  plugins: [cspMetaTag(), licenses(), lanHttps({ devPort: 5174, previewPort: 4281 })],
  server: { headers: SECURITY_HEADERS },
  preview: { port: 4280, strictPort: true, headers: SECURITY_HEADERS },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
    rollupOptions: { input: { main: 'index.html', controller: 'controller.html' } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});

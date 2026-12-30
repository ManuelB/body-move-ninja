import https from 'node:https';
import { lanAddresses, loadCertificate } from './network.mjs';

const RETRIES = 10;

/**
 * Serves the same files over HTTPS to the local network, for `npm run dev` and
 * `npm start`. Phones only expose motion sensors on HTTPS pages. On a public
 * HTTPS host such as GitHub Pages none of this is needed.
 *
 * It only delivers files: game and phone talk to each other directly.
 */
export function lanHttps({ devPort, previewPort }) {
  const serve = async (server, port) => {
    if (!server.httpServer) return; // middleware mode, e.g. vitest
    const { logger } = server.config;
    // The browser does not know the LAN address of its computer, but the QR code needs it.
    server.middlewares.use('/lan', (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(lanAddresses().map((ip) => `https://${ip}:${port}`)));
    });
    const lan = https.createServer(await loadCertificate(server.config.root), server.middlewares);
    let attempts = 0;
    lan.on('error', (error) => {
      // After a config change Vite starts the new server before the old one is gone.
      if (error.code === 'EADDRINUSE' && attempts++ < RETRIES) setTimeout(() => lan.listen(port), 300);
      else logger.error(`[lan-https] ${error.message}`);
    });
    lan.listen(port);
    server.httpServer.on('close', () => {
      attempts = RETRIES;
      lan.close();
      lan.closeAllConnections();
    });
  };
  return {
    name: 'lan-https',
    configureServer: (server) => serve(server, devPort),
    configurePreviewServer: (server) => serve(server, previewPort),
  };
}

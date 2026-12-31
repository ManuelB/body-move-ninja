/** Public Nostr relays for the statistics and the leaderboard: the four defaults of the SDK in src/vendor/crypto-manager, and three spare ones */
const RELAYS =
  'wss://nos.lol wss://relay.primal.net wss://nostr.mom wss://offchain.pub wss://relay.snort.social wss://nostr.bitcoiner.social wss://purplerelay.com';

/**
 * Everything the game needs is served from its own origin, except for the relays. Restricting
 * connect-src also stops the usage metrics that MediaPipe would otherwise send
 * to Google (see "Privacy" in the README).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data: ${RELAYS}`,
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

export const SECURITY_HEADERS = {
  'Content-Security-Policy': `${CONTENT_SECURITY_POLICY}; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

/** GitHub Pages cannot send headers, so the built pages carry the policy themselves. */
export const cspMetaTag = () => ({
  name: 'csp-meta-tag',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
  ],
});

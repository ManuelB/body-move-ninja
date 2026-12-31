import { expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY } from '../server/headers.mjs';
import { DEFAULT_RELAYS, SPARE_RELAYS } from '../src/vendor/crypto-manager/sdk.mjs';

it('allows exactly the relays that the SDK uses, including the spare ones', () => {
  const allowed = CONTENT_SECURITY_POLICY.match(/connect-src ([^;]*)/)![1].split(' ').filter((source) => source.startsWith('wss:'));
  expect(allowed).toEqual([...DEFAULT_RELAYS, ...SPARE_RELAYS]);
});

import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { decodeAnswer, decodeOffer, encodeAnswer, encodeOffer, fromSdp, toIceCandidates, toSdp, type Description } from '../src/tracking/signaling';

const offer: Description = {
  ufrag: 'aB3+',
  pwd: 'q9WnZ/k3Rt+Lm0PxYv7Hc2Ds',
  fingerprint: Uint8Array.from({ length: 32 }, (_, i) => (i * 37) & 255),
  replyTo: null,
  candidates: [
    { address: '192.168.1.20', port: 54321 },
    { address: '0f9c1b2d-3e4f-4a5b-8c6d-7e8f90a1b2c3.local', port: 9 },
  ],
};

describe('signaling', () => {
  const answer: Description = { ...offer, replyTo: 200, candidates: [offer.candidates[1]] };

  it('survives the trip through both QR codes', () => {
    expect(decodeOffer(encodeOffer(offer))).toEqual(offer);
    expect(decodeAnswer(encodeAnswer(answer))).toEqual(answer);
    // Firefox uses longer credentials than Chrome and Safari.
    const firefox = { ...answer, ufrag: '0a1b2c3d', pwd: '0123456789abcdef0123456789abcdef', replyTo: 0 };
    expect(decodeAnswer(encodeAnswer(firefox))).toEqual(firefox);
  });

  it('keeps the answer coarse enough for a webcam', () => {
    expect(QRCode.create(encodeAnswer(answer), { errorCorrectionLevel: 'L' }).modules.size).toBe(33);
  });

  it('rebuilds an equivalent SDP', () => {
    const sdp = toSdp(answer, 'answer') + 'a=candidate:1 1 udp 2113937151 192.168.1.20 54321 typ host\r\n';
    expect(fromSdp(sdp, 200)).toEqual({ ...answer, candidates: [offer.candidates[0]] });
    expect(toIceCandidates(answer)[0].candidate).toContain('.local 9 typ host');
  });

  it('puts the home network before Docker and leaves out IPv6 and TCP', () => {
    const line = (proto: string, address: string) => `a=candidate:1 1 ${proto} 1 ${address} 5000 typ host\r\n`;
    const sdp = toSdp(offer, 'offer') +
      line('udp', '172.17.0.1') + line('udp', 'fe80::1') + line('tcp', '192.168.1.7') + line('udp', '192.168.1.20');
    expect(fromSdp(sdp).candidates.map((c) => c.address)).toEqual(['192.168.1.20', '172.17.0.1']);
  });

  it('rejects foreign, truncated and swapped codes', () => {
    expect(decodeOffer('https://example.com/some/other/qr/code/that/is/long/enough')).toBeNull();
    expect(decodeAnswer('HTTPS://EXAMPLE.COM/SOME/OTHER/QR/CODE/THAT/IS/LONG/ENOUGH')).toBeNull();
    expect(decodeOffer(encodeOffer(offer).slice(0, 60))).toBeNull();
    expect(decodeAnswer(encodeAnswer(answer).slice(0, 60))).toBeNull();
    expect(decodeAnswer(encodeOffer(offer))).toBeNull();
  });
});

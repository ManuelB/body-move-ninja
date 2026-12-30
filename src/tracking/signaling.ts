/**
 * Serverless WebRTC signaling. Offer and answer each travel through one QR code,
 * so they carry only what differs between two connections; the rest of the SDP
 * is the same every time and is rebuilt on the other side.
 *
 * Every byte counts, because a webcam has to read the answer from a phone. It
 * fits into 75 bytes, which is a QR code of 33 x 33 modules.
 *
 *   1 byte   version (2 bits), length of pwd (6 bits)
 *   1 byte   answer flag (1 bit), length of ufrag (7 bits)
 *   n bytes  ufrag and pwd, 6 bits per character
 *   32 bytes certificate fingerprint
 *   1 byte   tag of the offer (answers only)
 *   n times  candidate: address length (4 = IPv4, 16 = mDNS), address, port
 */
export interface Description {
  ufrag: string;
  pwd: string;
  /** SHA-256 of the DTLS certificate. It ties the connection to the scanned code. */
  fingerprint: Uint8Array;
  /** In an answer: offerTag() of the offer it belongs to. Null in an offer. */
  replyTo: number | null;
  /** Best one first. An answer only has room for one. */
  candidates: Candidate[];
}

export interface Candidate {
  /** IPv4 address, or an mDNS name such as "1b2c….local" if the browser hides the address. */
  address: string;
  port: number;
}

const VERSION = 1;
const MAX_OFFER_CANDIDATES = 4;
const IPV4 = 4;
const MDNS = 16;
const MDNS_NAME = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;
const IPV4_ADDRESS = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
/** The characters ICE allows, in base64 order. */
const ICE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** What the compact alphanumeric mode of QR codes can hold (RFC 9285). */
const BASE45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** For the hash of a URL. */
export function encodeOffer(offer: Description): string {
  const bytes = pack({ ...offer, replyTo: null, candidates: offer.candidates.slice(0, MAX_OFFER_CANDIDATES) });
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Returns null for anything that is not one of our codes. The same goes for decodeAnswer(). */
export function decodeOffer(code: string): Description | null {
  if (!/^[\w-]{40,400}$/.test(code)) return null;
  const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(code.length / 4) * 4, '='));
  const offer = unpack(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
  return offer?.replyTo === null ? offer : null;
}

/** For a QR code of its own. */
export function encodeAnswer(answer: Description): string {
  const bytes = pack({ ...answer, candidates: answer.candidates.slice(0, 1) });
  let text = '';
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let value = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = 0; k < (pair ? 3 : 2); k++, value = Math.floor(value / 45)) text += BASE45[value % 45];
  }
  return text;
}

export function decodeAnswer(code: string): Description | null {
  if (code.length < 40 || code.length > 400) return null;
  const bytes: number[] = [];
  for (let i = 0; i < code.length; i += 3) {
    const digits = [...code.slice(i, i + 3)].map((c) => BASE45.indexOf(c));
    const value = digits.reduceRight((sum, digit) => sum * 45 + digit, 0);
    if (digits.includes(-1) || digits.length === 1 || value > (digits.length === 3 ? 0xffff : 0xff)) return null;
    if (digits.length === 3) bytes.push(value >> 8);
    bytes.push(value & 255);
  }
  const answer = unpack(Uint8Array.from(bytes));
  return answer?.replyTo === null ? null : answer;
}

/** Tells the game whether an answer belongs to the offer on the screen. */
export function offerTag(offer: Description): number {
  return offer.fingerprint[0];
}

function pack(d: Description): number[] {
  const isAnswer = d.replyTo !== null;
  const bytes = [(VERSION << 6) | d.pwd.length, (isAnswer ? 0x80 : 0) | d.ufrag.length];
  let buffer = 0;
  let bits = 0;
  for (const char of d.ufrag + d.pwd) {
    buffer = (buffer << 6) | ICE_CHARS.indexOf(char);
    bits += 6;
    if (bits >= 8) bytes.push((buffer >> (bits -= 8)) & 255);
    buffer &= 0xff;
  }
  if (bits > 0) bytes.push((buffer << (8 - bits)) & 255);
  bytes.push(...d.fingerprint);
  if (d.replyTo !== null) bytes.push(d.replyTo);
  for (const { address, port } of d.candidates) {
    const raw = addressBytes(address);
    if (raw) bytes.push(raw.length, ...raw, port >> 8, port & 255);
  }
  return bytes;
}

function unpack(bytes: Uint8Array): Description | null {
  let at = 0;
  const take = (n: number) => {
    if (at + n > bytes.length) throw new RangeError('truncated');
    return bytes.slice(at, (at += n));
  };
  try {
    const [first, second] = take(2);
    if (first >> 6 !== VERSION) return null;
    const pwdLength = first & 63;
    const ufragLength = second & 127;
    // ICE_CHARS cannot contain a line break, so nothing can sneak extra lines into the SDP.
    const packed = take(Math.ceil(((ufragLength + pwdLength) * 6) / 8));
    let chars = '';
    for (let i = 0; i < ufragLength + pwdLength; i++) {
      const bit = i * 6;
      const window = (packed[bit >> 3] << 8) | (packed[(bit >> 3) + 1] ?? 0);
      chars += ICE_CHARS[(window >> (10 - (bit & 7))) & 63];
    }
    const fingerprint = take(32);
    const replyTo = second & 0x80 ? take(1)[0] : null;
    const candidates: Candidate[] = [];
    while (at < bytes.length) {
      const address = addressText(take(take(1)[0]));
      const [high, low] = take(2);
      candidates.push({ address, port: high * 256 + low });
    }
    // RFC 8445 demands at least 4 and 22 characters.
    if (ufragLength < 4 || pwdLength < 22) return null;
    return { ufrag: chars.slice(0, ufragLength), pwd: chars.slice(ufragLength), fingerprint, replyTo, candidates };
  } catch {
    return null;
  }
}

export function fromSdp(sdp: string, replyTo: number | null = null): Description {
  const field = (name: string) => {
    const match = sdp.match(new RegExp(`^a=${name}:(.+?)\\r?$`, 'm'));
    if (!match) throw new Error(`The browser created an SDP without ${name}.`);
    return match[1];
  };
  const fingerprint = field('fingerprint');
  if (!/^sha-256 /i.test(fingerprint)) throw new Error(`Unexpected fingerprint: ${fingerprint}`);
  const candidates = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)]
    .map(([, address, port]) => ({ address, port: Number(port) }))
    .filter(({ address }) => addressBytes(address))
    .sort((a, b) => rank(a.address) - rank(b.address));
  return {
    ufrag: field('ice-ufrag'),
    pwd: field('ice-pwd'),
    fingerprint: Uint8Array.from(fingerprint.slice(8).split(':'), (h) => parseInt(h, 16)),
    replyTo,
    candidates,
  };
}

export function toSdp(d: Description, type: 'offer' | 'answer'): string {
  const fingerprint = [...d.fingerprint].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
  return [
    'v=0',
    'o=- 1 1 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${d.ufrag}`,
    `a=ice-pwd:${d.pwd}`,
    `a=fingerprint:sha-256 ${fingerprint}`,
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:65536',
    '',
  ].join('\r\n');
}

export function toIceCandidates(d: Description): RTCIceCandidateInit[] {
  return d.candidates.map(({ address, port }, i) => ({
    candidate: `candidate:${i + 1} 1 udp ${2113937151 - i} ${address} ${port} typ host`,
    sdpMid: '0',
    sdpMLineIndex: 0,
    usernameFragment: d.ufrag,
  }));
}

function addressBytes(address: string): number[] | null {
  const v4 = address.match(IPV4_ADDRESS);
  if (v4) return v4.slice(1).map(Number);
  const mdns = address.match(MDNS_NAME);
  return mdns ? mdns.slice(1).join('').match(/../g)!.map((h) => parseInt(h, 16)) : null;
}

function addressText(bytes: Uint8Array): string {
  if (bytes.length === IPV4) return bytes.join('.');
  if (bytes.length !== MDNS) throw new RangeError('unknown address type');
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}.local`;
}

/** Home networks first; 172.16.0.0/12 is mostly Docker. */
function rank(address: string): number {
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  if (address.startsWith('172.')) return 3;
  return 2;
}

import QRCode from 'qrcode';
import { Quaternion } from 'three';
import type { Hand } from './bodyPose';
import { createPeer, describe, type Peer } from './peer';
import { parsePose, type HostMessage, type PhoneMessage } from './protocol';
import { decodeAnswer, encodeOffer, offerTag, toIceCandidates, toSdp } from './signaling';

/**
 * waiting:    the QR code is shown, the webcam looks for the answer on the phone
 * connecting: the answer was read
 */
export type LinkState = 'idle' | 'waiting' | 'connecting' | 'connected';

const CONNECT_TIMEOUT_MS = 10_000;

/**
 * The game's end of the connection to the phone. There is no signaling server:
 * the phone scans the offer from the screen, and the webcam reads the answer
 * from the phone. After that both talk directly over WebRTC.
 */
export class PhoneLink {
  state: LinkState = 'idle';
  /** Set when a working connection broke or could not be made. */
  problem: 'lost' | 'unreachable' | 'outdated' | null = null;
  onChange: () => void = () => {};
  onPose: (orientation: Quaternion, time: number) => void = () => {};
  onRecenter: () => void = () => {};
  onHand: (hand: Hand) => void = () => {};
  onPause: () => void = () => {};

  private peer: Peer | null = null;
  private offer = { code: '', tag: 0 };
  private pages: string[] = [];
  private pageIndex = 0;
  private timeout = 0;

  /** Creates a new offer. Call this after the camera is on, see README. */
  async prepare(problem: PhoneLink['problem'] = null): Promise<void> {
    this.pages = this.pages.length > 0 ? this.pages : await findPhonePages();
    this.close();
    const peer = createPeer();
    this.peer = peer;
    const isCurrent = () => this.peer === peer;
    const lose = () => {
      if (isCurrent()) void this.prepare(this.state === 'connected' ? 'lost' : 'unreachable');
    };
    peer.control.onopen = () => {
      if (!isCurrent()) return;
      clearTimeout(this.timeout);
      this.problem = null;
      this.setState('connected');
    };
    peer.control.onclose = lose;
    peer.control.onmessage = ({ data }) => this.onControl(String(data));
    peer.poses.onmessage = ({ data }) => {
      const q = parsePose(String(data));
      if (q) this.onPose(new Quaternion(...q).normalize(), performance.now() / 1000);
    };
    peer.connection.onconnectionstatechange = () => {
      if (peer.connection.connectionState === 'failed') lose();
    };

    const description = await describe(peer.connection);
    if (!isCurrent()) return;
    this.offer = { code: encodeOffer(description), tag: offerTag(description) };
    this.problem = problem;
    this.setState('waiting');
  }

  get phoneUrl(): string {
    return `${this.pages[this.pageIndex % this.pages.length]}#${this.offer.code}`;
  }

  /** True if the computer has several addresses and the phone might need another one. */
  get hasAlternatives(): boolean {
    return this.pages.length > 1;
  }

  nextAddress(): void {
    this.pageIndex++;
    this.onChange();
  }

  drawQr(canvas: HTMLCanvasElement): Promise<void> {
    return QRCode.toCanvas(canvas, this.phoneUrl, {
      margin: 1,
      width: 320,
      errorCorrectionLevel: 'L',
      color: { dark: '#1b1024', light: '#f7ecd7' },
    });
  }

  /** Takes the text of any QR code the webcam sees and ignores foreign ones. */
  accept(text: string): void {
    if (this.state !== 'waiting' || !this.peer) return;
    const answer = decodeAnswer(text);
    if (!answer) return;
    if (answer.replyTo !== this.offer.tag) {
      if (this.problem !== 'outdated') {
        this.problem = 'outdated';
        this.onChange();
      }
      return;
    }
    this.problem = null;
    this.setState('connecting');
    const { connection } = this.peer;
    this.timeout = window.setTimeout(() => void this.prepare('unreachable'), CONNECT_TIMEOUT_MS);
    connection
      .setRemoteDescription({ type: 'answer', sdp: toSdp(answer, 'answer') })
      .then(() =>
        // The phone's address is optional: the phone also knocks on ours.
        Promise.allSettled(toIceCandidates(answer).map((c) => connection.addIceCandidate(c))),
      )
      .catch((error) => {
        console.error('Phone link:', error);
        void this.prepare('unreachable');
      });
  }

  send(message: HostMessage): void {
    if (this.peer?.control.readyState === 'open') this.peer.control.send(JSON.stringify(message));
  }

  private onControl(text: string): void {
    let message: PhoneMessage;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (message?.type === 'recenter') this.onRecenter();
    else if (message?.type === 'pause') this.onPause();
    else if (message?.type === 'hand') this.onHand(message.hand === 'left' ? 'left' : 'right');
  }

  private close(): void {
    clearTimeout(this.timeout);
    const { peer } = this;
    this.peer = null; // first, so that the events below are ignored
    peer?.connection.close();
  }

  private setState(state: LinkState): void {
    this.state = state;
    this.onChange();
  }
}

/** Where the phone can load controller.html from. */
async function findPhonePages(): Promise<string[]> {
  const page = new URL('controller.html', location.href);
  page.hash = page.search = '';
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return [page.href];
  const response = await fetch('/lan');
  if (!response.ok) throw new Error('The address of this computer is unknown. Start the game with npm start.');
  const origins = (await response.json()) as string[];
  if (origins.length === 0) throw new Error('This computer is not connected to a network.');
  return origins.map((origin) => origin + page.pathname);
}

import { createPeer, describe, type Peer } from '../tracking/peer';
import type { HostMessage, PhoneMessage, PoseMessage } from '../tracking/protocol';
import { encodeAnswer, offerTag, toIceCandidates, toSdp, type Description } from '../tracking/signaling';

/** The phone's end of the connection, see PhoneLink. */
export class GameLink {
  /** A new answer to show as a QR code. */
  onAnswer: (code: string) => void = () => {};
  onState: (state: 'open' | 'interrupted' | 'lost') => void = () => {};
  onMessage: (message: HostMessage) => void = () => {};
  private peer: Peer | null = null;
  private opened = false;

  constructor(private readonly offer: Description) {}

  async start(): Promise<void> {
    const peer = createPeer();
    this.peer = peer;
    const { connection, control } = peer;
    control.onopen = () => {
      this.opened = true;
      this.onState('open');
    };
    control.onclose = () => this.end(peer);
    control.onmessage = ({ data }) => this.onMessage(JSON.parse(String(data)));
    connection.onconnectionstatechange = () => {
      const state = connection.connectionState;
      if (state === 'failed') this.end(peer);
      else if (this.opened) this.onState(state === 'connected' ? 'open' : 'interrupted');
    };

    await connection.setRemoteDescription({ type: 'offer', sdp: toSdp(this.offer, 'offer') });
    const answer = await describe(connection, offerTag(this.offer));
    // Knock on the game's door until the webcam has read the answer and it opens.
    for (const candidate of toIceCandidates(this.offer)) await connection.addIceCandidate(candidate);
    this.onAnswer(encodeAnswer(answer));
  }

  sendPose(pose: PoseMessage): void {
    const channel = this.peer?.poses;
    // Skip poses while the network is congested; only the newest one matters.
    if (channel?.readyState === 'open' && channel.bufferedAmount < 256) channel.send(JSON.stringify(pose));
  }

  send(message: PhoneMessage): void {
    if (this.peer?.control.readyState === 'open') this.peer.control.send(JSON.stringify(message));
  }

  /** Tells the game at once, instead of letting it run into a timeout. */
  close(): void {
    this.peer?.connection.close();
  }

  private end(peer: Peer): void {
    if (this.peer !== peer) return;
    this.peer = null;
    peer.connection.close();
    if (this.opened) return this.onState('lost');
    // The browser gave up waiting. The offer is still valid, so show a fresh answer.
    void this.start();
  }
}

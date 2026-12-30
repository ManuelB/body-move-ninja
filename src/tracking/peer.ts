import { fromSdp, type Description } from './signaling';

export interface Peer {
  connection: RTCPeerConnection;
  /** Orientation at 60 Hz. Lost packets are not repeated; the next one is already on its way. */
  poses: RTCDataChannel;
  /** Buttons and vibration, which must arrive. */
  control: RTCDataChannel;
}

/** Without STUN or TURN servers the connection stays inside the local network. */
export function createPeer(): Peer {
  const connection = new RTCPeerConnection({ iceServers: [] });
  return {
    connection,
    poses: connection.createDataChannel('poses', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }),
    control: connection.createDataChannel('control', { negotiated: true, id: 1 }),
  };
}

const GATHERING_TIMEOUT_MS = 2000;

/** Waits until the local addresses are known, because a QR code cannot be updated later. */
export async function describe(connection: RTCPeerConnection, replyTo: number | null = null): Promise<Description> {
  await connection.setLocalDescription();
  if (connection.iceGatheringState !== 'complete') {
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, GATHERING_TIMEOUT_MS);
      connection.addEventListener('icegatheringstatechange', () => {
        if (connection.iceGatheringState !== 'complete') return;
        clearTimeout(timeout);
        resolve();
      });
    });
  }
  return fromSdp(connection.localDescription!.sdp, replyTo);
}

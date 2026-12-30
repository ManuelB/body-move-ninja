# 0005: How the phone talks to the game

- Status: accepted
- Date: 2026-12-30

## Context

The phone sends its orientation 60 times a second, and every millisecond of delay is felt in the sword. The game should run as a plain static site on GitHub Pages, so there is no server of our own that could pass messages on. Phone and computer may be required to share a local network.

A direct browser connection means WebRTC. It is fast, encrypted and needs no server once it stands. But before that, both sides have to exchange a description: credentials, a certificate fingerprint and network addresses. That exchange is called signaling, and it needs some other channel, in both directions.

## Options

1. **WebSocket relay on the computer.** Works without a camera, and only the phone has to scan. The player has to install and run a server, and GitHub Pages is out.
2. **WebRTC with a public signaling service** (Trystero with Nostr relays, PeerJS). One scan and done. Depends on a third party being up, and that party sees both IP addresses.
3. **WebRTC with a QR code in each direction.** The phone scans the offer from the screen, then the webcam scans the answer from the phone.

## Decision

Option 3. The camera is there anyway, because the game needs it to see the player.

- Neither STUN nor TURN servers are configured, so only addresses in the local network are used.
- Both codes contain only what differs between connections. The rest of the session description is rebuilt on the other side (`src/tracking/signaling.ts`).
- Webcams are bad at reading small codes. The answer is therefore squeezed into 75 bytes and written in the alphanumeric QR mode. That gives 33 modules per side instead of 45, and in a simulated 720p camera image the code was read from a width of about 130 pixels instead of 170.
- There are two data channels. Orientation goes over an unordered one without retransmission, because an old pose is worthless. Buttons and vibration go over a reliable one.
- The fingerprint in the code ties the connection to the device that was scanned. Nobody else in the network can take over the sword.

## Consequences

- The published game needs nothing but a browser, and no data passes through anyone else's server.
- The player has to hold the phone up to the camera once per session. After a connection is lost, both codes are needed again; the pause screen shows them.
- Without a webcam the phone cannot be connected.
- Networks that keep devices apart, such as many guest networks, do not work.
- The camera must be turned on before the offer is made. Browsers hide local addresses behind mDNS names until a page may use the camera, and some routers do not pass mDNS on.
- When the game runs from `npm start`, the phone page still comes from that computer over HTTPS, since phones share motion data with secure pages only. That server delivers files and nothing else.

## Revisit when

- Players often fail at the second scan. Option 2 could then be offered as an alternative.

# Body Move Ninja

A 3D browser game inspired by Fruit Ninja. You hold a sword: your **webcam** sees where your hand is, your **phone** knows how it is turned. Together they give the pose of the blade. Cut the fruit, avoid the bombs, dodge the shuriken.

![A round of Body Move Ninja](docs/screenshot.jpg)

## Play

**[Open the game](https://manuelb.github.io/body-move-ninja/)** on a computer with a webcam. You also need a phone in the same Wi-Fi.

The website first asks a grown-up to allow [statistics](#privacy). Without that, the game stays closed there.

1. Turn on the camera and pick your sword hand.
2. Scan the code on the screen with the phone and tap **Draw the sword**.
3. The phone answers with a code of its own. Hold it up to the camera, about 30 cm away. As soon as the phone is connected, you are in the dojo.
4. Put on headphones, point the top edge of the phone at the screen and press **Hold to calibrate** for about a second. Before that, no fruit can be sliced.
5. Step back about two metres and slice a fruit to start.

Without a phone, click **Enter the dojo**.

Hold the phone firmly or use a wrist strap, and make sure nobody stands within arm's reach.

You can also play with only one of the sensors, or with none:

| Available | The sword does this |
| --- | --- |
| Camera and phone | Position from the hand, rotation from the phone |
| Phone only, when you leave the camera image | Swings around a fixed shoulder |
| Camera only | Continues the line of the forearm |
| Neither | The tip follows the mouse |

Keys: `A` `D` `S` lean and duck, `P` pause, `R` recenter, `M` mute, `F` full screen.

## Game mechanics

**Modes.** Arcade lasts 120 seconds and ends with the giant pomegranate. Survival gives you three lives; missed fruit, bombs and shuriken each cost one.

**Phases.** They come in random order, and each one appears before any repeats.

| Phase | What happens |
| --- | --- |
| Power Phase | Triple points |
| Slow Phase | Fruit and sound slow down to 38%, your sword does not |
| Fruit Frenzy | Fruit pours in from both sides, no bombs |
| Shuriken Storm | Shuriken fly at your head: lean away, duck, or parry them |
| Blackout | The lights go out. Double points, and you have to listen where the fruit is |
| Dragon Blade | The sword is 50% longer |
| Giant Pomegranate | Takes 14 cuts before it bursts |

**Always on.**

- **Combo:** three or more fruits in quick succession give a bonus.
- **Critical cut:** a fast hit with the top third of the blade counts double. A real katana cuts best there, too.
- **Arrow fruit:** cut along the arrow for triple points.
- **Pickups:** a golden apple starts a Power Phase, a frozen lime a Slow Phase.
- **Bombs:** do not touch. You can hear the fuse.

## Public leaderboard

On the website, your best round of the month appears on the leaderboard for your mode by itself, live for everyone. You are called "Player" and five characters, for example "Player 3f2a9". They come from a [key pair](https://github.com/ManuelB/crypto-manager/blob/main/docs/adr/0011-player-keys.md) that your browser makes for you. If you like, choose a pseudonym on the start screen. **The leaderboard is public: do not use your real name.** "Take me off the leaderboard" takes everything back that was published from your browser, and later rounds stay away.

The leaderboard has no server. Results travel through public [Nostr](https://nostr.com) relays, so they can be forged; the game only sorts out impossible ones.

## 3D sound

Every flying object has its own voice, placed in space with the browser's HRTF panner. On headphones you hear whether something comes from the left, the right, above or behind you. Some fruit starts behind your back, so you hear it before you see it. Large fruit hums low and small fruit whistles. All sounds are generated in code.

## How the tracking works

```mermaid
flowchart LR
  cam[Webcam] -->|frames| worker[Pose model<br/>in a Web Worker]
  worker -->|hand, forearm, head| fusion[SwordFusion]
  phone[Phone gyroscope] -->|quaternion, 60 Hz<br/>WebRTC in the local network| fusion
  fusion -->|hilt and rotation| sword[Sword]
  fusion -->|head offset| view[Camera, 3D sound, dodging]
```

- **Position** is measured relative to your shoulders and in shoulder widths, so it does not matter where you stand. The pose arrives late, so the hand is extrapolated by the age of the camera image.
- **Rotation** comes from the phone and is precise and fast.
- **Drift:** phone gyroscopes slowly lose their heading. If the blade points further away from the forearm than a wrist can bend, it is pulled back gently.
- **Speed:** the pose model runs on the GPU or the CPU. The game measures both when the camera starts and keeps the faster one.

The decisions behind this are in [docs/adr](docs/adr/README.md).

### Connecting the phone

The phone talks to the game directly over WebRTC, without a server in between. To find each other, both need a short description of the other side. It travels in two QR codes: the phone scans the offer from the screen, and the webcam reads the answer from the phone. No STUN or TURN server is involved, so this works within one local network only.

If the connection drops, the game pauses and shows a new code.

## Privacy

- The video never leaves your computer. The pose model runs in the browser.
- The phone sends its orientation straight to your computer, encrypted. Nobody else can join, because the QR codes contain the fingerprints of both devices.
- The MediaPipe library normally sends usage metrics to Google. The game blocks that, in `src/tracking/poseWorker.ts` and with a Content Security Policy.
- GitHub hosts the page and sees the IP address of everyone who opens it, as with any website. To avoid that, run the game yourself.

Two things only exist on the website, not when you [run the game yourself](#run-it-yourself). Agreeing to them is the condition for playing there: the game only opens after a grown-up has agreed, and nothing is loaded or sent before that. You can leave the leaderboard at any time and still play.

| | Public leaderboard | Statistics |
| --- | --- | --- |
| Starts when | a grown-up chooses "Agree and play" | a grown-up chooses "Agree and play" |
| Contains | your public key, a pseudonym if you have chosen one, mode, points, length and time of your best round per month | see below |
| Who can read it | everyone on the internet | only the maker of the game, because it is encrypted ([Crypto Manager](https://github.com/ManuelB/crypto-manager)) |
| Kept for | about 100 days | about 100 days on the relays, longer at the maker of the game |
| How to end it | "Take me off the leaderboard". The relays are asked to delete them, but somebody may have made copies | "Turn off statistics" on the start screen. This also takes you off the leaderboard, deletes the key pair in the browser and closes the game |

Statistics contain:

- **Visit:** an ID made from your public key, playing time, kind of device, operating system, browser, language, the website you came from (only its name), and the wallet address from an affiliate link if you used one
- **Setup:** how long loading took, whether camera and phone worked and if not, what kind of problem it was, calibration, sword hand
- **Game:** screens, start of a round, and its result: mode, points, length, fruit sliced and missed, accuracy, combos, critical hits, dodges, bombs, kind of control and frames per second
- **Also:** pausing, sound, full screen, that you change your name (not the name itself), leaving or joining the leaderboard, and for errors in the game their type and line of code

Both use four public relays at a time, out of seven: nos.lol, relay.primal.net, nostr.mom, offchain.pub, relay.snort.social, nostr.bitcoiner.social and purplerelay.com. If one refuses, the next one takes over. They see your IP address. Statistics never contain the pseudonym, video or motion data. Because both use the same key pair, the maker of the game can see which leaderboard entry belongs to which visits; nobody else can. The secret key stays in your browser. Responsible for the website: Manuel Blechschmidt, contact through [GitHub issues](https://github.com/ManuelB/body-move-ninja/issues).

## Run it yourself

You need Node.js 20.19 or newer.

```sh
git clone https://github.com/ManuelB/body-move-ninja.git
cd body-move-ninja
npm install
npm run build
npm start        # http://localhost:4280
```

Phones share motion data with HTTPS pages only, so your computer also serves the phone page at `https://<its LAN address>:4281` with a certificate it makes itself. The phone warns about it once: choose Advanced, then continue. To use your own certificate, set `BMN_CERT` and `BMN_KEY` to its files.

You can host the contents of `dist` on any static web server with HTTPS.

## Development

```sh
npm run dev      # http://localhost:5173, phone on https://<LAN address>:5174
npm test         # slicing, tracking, game rules, QR signaling
npm run assets   # rebuild public/models from Poly Haven
```

In development mode the keys `1` to `7` start a phase immediately.

| Folder | Contents |
| --- | --- |
| `src/tracking` | Camera, phone link, sensor fusion |
| `src/game` | Rules, phases, scoring, throws, blade hit test |
| `src/engine` | Stage, models, mesh slicing, effects, physics |
| `src/audio` | 3D sound and music |
| `src/controller` | The page on the phone |
| `src/online.ts` | Statistics and public leaderboard |
| `src/vendor/crypto-manager` | Built SDK of [Crypto Manager](https://github.com/ManuelB/crypto-manager). To update it, build it there and copy `dist/sdk/tracker.mjs` and `LICENSES.txt` |
| `server` | Vite plugins: HTTPS for the phone during local use, security headers |

Every push to `main` is tested and published to GitHub Pages.

## Troubleshooting

- **The camera does not read the code on the phone.** Turn up the brightness of the phone, avoid reflections, and move it slowly between 20 and 40 cm from the camera.
- **The phone answered but cannot be reached.** Both devices must be in the same Wi-Fi, without a VPN. Guest networks often keep devices apart; a hotspot opened by the phone helps.
- **The phone cannot open the page** when you run the game yourself. A firewall has to allow port 4281, or 5174 in development. If the computer has several addresses, the setup screen offers to switch.
- **The sword points in the wrong direction.** Point the phone at the screen and hold **Recenter**.
- **The sword jumps.** The camera needs light and must see both shoulders and the sword hand.
- **It stutters.** Quality drops automatically. If that is not enough, make the window smaller.

Models and libraries are listed in [CREDITS.md](CREDITS.md).

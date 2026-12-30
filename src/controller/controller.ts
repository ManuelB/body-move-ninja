import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-500.css';
import '@fontsource/zen-kaku-gothic-new/latin-700.css';
import './controller.css';
import QRCode from 'qrcode';
import type { Hand } from '../tracking/bodyPose';
import { deviceToGame } from '../tracking/orientation';
import { decodeOffer } from '../tracking/signaling';
import { GameLink } from './GameLink';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const HOLD_MS = 600;
const SEND_INTERVAL_MS = 1000 / 70;

const offer = decodeOffer(location.hash.slice(1));
const link = offer && new GameLink(offer);
let lastSent = 0;
let sensorSeen = false;

function show(step: 'start' | 'answer' | 'calibrate' | 'play' | 'error', message = ''): void {
  document.body.dataset.step = step;
  if (message) $('error-text').textContent = message;
}

if (link) {
  link.onAnswer = (code) => {
    void QRCode.toCanvas($<HTMLCanvasElement>('answer'), code, { margin: 2, width: 640, errorCorrectionLevel: 'L' });
  };
  link.onState = (state) => {
    document.body.dataset.link = state;
    $('link').textContent = { open: 'Connected', interrupted: 'Connection interrupted', lost: '' }[state];
    if (state === 'lost') show('error', 'The connection to the game ended. Scan the new code on the game screen.');
    else if (document.body.dataset.step === 'answer') {
      navigator.vibrate?.(60);
      show('calibrate');
    }
  };
  link.onMessage = (message) => {
    if (message.type === 'vibrate') navigator.vibrate?.(message.ms);
    if (message.type === 'hand') showHand(message.hand);
  };
  addEventListener('pagehide', () => link.close());
}

function onOrientation(event: DeviceOrientationEvent): void {
  if (event.alpha === null || event.beta === null || event.gamma === null) return;
  sensorSeen = true;
  const now = performance.now();
  if (now - lastSent < SEND_INTERVAL_MS) return;
  lastSent = now;
  const q = deviceToGame(event.alpha, event.beta, event.gamma);
  const round = (v: number) => Math.round(v * 1e5) / 1e5;
  link?.sendPose([round(q.x), round(q.y), round(q.z), round(q.w)]);
}

/** Must run inside a tap, otherwise iOS refuses to ask for permission. */
async function enableSensors(): Promise<void> {
  const api = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
  if (api.requestPermission && (await api.requestPermission()) !== 'granted') {
    return show('error', 'Motion access was denied. Close this tab, scan the code again and choose Allow.');
  }
  addEventListener('deviceorientation', onOrientation);
  void keepAwake();
  await link?.start();
  show('answer');
  setTimeout(() => {
    if (!sensorSeen) show('error', 'No motion data arrives. Check that this phone has a gyroscope and that the browser may use motion sensors.');
  }, 3000);
}

async function keepAwake(): Promise<void> {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // Low battery mode; the player will notice and tap the screen.
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && sensorSeen) void keepAwake();
});

/** A fist touches the screen all the time, so buttons react to holding, not to tapping. */
function onHold(button: HTMLElement, action: () => void): void {
  let timer = 0;
  const cancel = () => {
    clearTimeout(timer);
    button.classList.remove('holding');
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.classList.add('holding');
    timer = window.setTimeout(() => {
      cancel();
      navigator.vibrate?.(35);
      action();
    }, HOLD_MS);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, cancel);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

function showHand(hand: Hand): void {
  $('hand').dataset.hand = hand;
  $('hand-name').textContent = hand === 'right' ? 'Right hand' : 'Left hand';
}

function recenter(): void {
  link?.send({ type: 'recenter' });
  show('play');
}

$('enable').addEventListener('click', () => {
  enableSensors().catch((error: Error) => show('error', error.message));
});
onHold($('calibrate'), recenter);
onHold($('recenter'), recenter);
onHold($('pause'), () => link?.send({ type: 'pause' }));
onHold($('hand'), () => {
  const hand: Hand = $('hand').dataset.hand === 'right' ? 'left' : 'right';
  showHand(hand);
  link?.send({ type: 'hand', hand });
});

showHand('right');
if (!link) show('error', 'This link has no game code. Scan the QR code on the game screen.');
else if (!isSecureContext || !('DeviceOrientationEvent' in window)) {
  show('error', 'Motion sensors need HTTPS. Open the address from the QR code, it starts with https.');
} else show('start');

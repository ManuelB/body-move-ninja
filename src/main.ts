import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-500.css';
import '@fontsource/zen-kaku-gothic-new/latin-700.css';
import './ui/style.css';
import { AudioEngine } from './audio/AudioEngine';
import { Effects } from './engine/Effects';
import { loadModels } from './engine/models';
import { Physics } from './engine/Physics';
import { Stage } from './engine/Stage';
import { Sword } from './engine/Sword';
import { Game } from './game/Game';
import type { PhaseId } from './game/phases';
import { Online } from './online';
import { BodyTracker } from './tracking/BodyTracker';
import type { Hand } from './tracking/bodyPose';
import { PhoneLink } from './tracking/PhoneLink';
import { QrScanner } from './tracking/QrScanner';
import { SwordFusion } from './tracking/SwordFusion';
import { Hud } from './ui/Hud';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = new Stage($<HTMLCanvasElement>('stage'));
const fusion = new SwordFusion();
const hud = new Hud(stage);
const body = new BodyTracker($<HTMLCanvasElement>('preview'));
const phone = new PhoneLink();
const online = Online.available ? new Online() : null;
let game: Game | null = null;
/** For the optional statistics. Does nothing without permission. */
const track: Online['track'] = (name, details) => online?.track(name, details);

// -------------------------------------------------------------- sensors

function setHand(hand: Hand): void {
  fusion.setHand(hand);
  body.hand = hand;
  document.querySelector<HTMLInputElement>(`input[name="hand"][value="${hand}"]`)!.checked = true;
}
document.querySelectorAll<HTMLInputElement>('input[name="hand"]').forEach((input) =>
  input.addEventListener('change', () => {
    setHand(input.value as Hand);
    phone.send({ type: 'hand', hand: input.value as Hand });
    track('hand', { hand: input.value });
  }),
);

body.onPose = (pose, scale, time) => fusion.onBody(pose, scale, time);
$('enable-camera').addEventListener('click', async () => {
  const button = $<HTMLButtonElement>('enable-camera');
  const note = $('camera-note');
  button.disabled = true;
  note.textContent = 'Loading the body model';
  try {
    await body.start();
    $('preview').hidden = false;
    button.hidden = true;
    note.textContent = 'Camera is on. Step back until your shoulders are visible.';
    $('step-camera').classList.add('done');
    track('camera', { ok: true });
    preparePhone();
  } catch (error) {
    track('camera', { ok: false, reason: (error as Error).name });
    button.disabled = false;
    note.textContent =
      (error as Error).name === 'NotAllowedError'
        ? 'Camera access was denied. Allow it in the address bar and try again.'
        : `The camera did not start: ${(error as Error).message}`;
  }
});

phone.onPose = (orientation, time) => fusion.onPhone(orientation, time);
phone.onRecenter = () => {
  fusion.recenter();
  track('calibrate');
  if (aiming) aim(false);
};
phone.onHand = setHand;
phone.onPause = () => game?.togglePause();
/**
 * A phone has connected but does not know yet where the screen is, so the sword points anywhere.
 * Until it is calibrated, no fruit can start a round by accident.
 */
let aiming = false;
function aim(waiting: boolean): void {
  aiming = waiting;
  $('lobby-hint').textContent = waiting ? 'Point the phone at the screen and hold its button to calibrate' : 'Slice a fruit to start';
  game?.armMenu(menuDelay());
}
/** The player still stands right in front of the screen: leave time to step back. */
const menuDelay = () => (aiming ? Infinity : 3);
let phoneBefore: string = phone.state;
let problemBefore = phone.problem;
phone.onChange = () => {
  const connected = phone.state === 'connected';
  if (connected && phoneBefore !== 'connected') {
    track('phone_connected');
    aim(true);
    // The phone is the last thing to set up, so nobody has to walk back to the button.
    void enterDojo('phone');
  }
  if (!connected && aiming) aim(false);
  if (phone.problem && phone.problem !== problemBefore) track('phone_problem', { problem: phone.problem });
  phoneBefore = phone.state;
  problemBefore = phone.problem;
  $('step-phone').dataset.link = phone.state;
  $('step-phone').classList.toggle('done', connected);
  $('phone-note').textContent = phoneNote();
  $('next-address').hidden = phone.state !== 'waiting' || !phone.hasAlternatives;
  if (connected) phone.send({ type: 'hand', hand: fusion.hand });
  if (phone.state === 'waiting') void phone.drawQr($<HTMLCanvasElement>('qr'));
  // Without the phone the blade loses its edge control, so give the player time to reconnect.
  if (phone.problem === 'lost' && game && !game.paused) game.togglePause();
};
$('next-address').addEventListener('click', () => phone.nextAddress());
document.querySelector<HTMLElement>('#step-phone .local')!.hidden = location.protocol === 'https:';

function phoneNote(): string {
  if (phone.state === 'connected') return 'Phone connected';
  if (phone.state === 'connecting') return 'Code read, connecting';
  switch (phone.problem) {
    case 'lost':
      return 'The phone is gone. Scan the new code to reconnect.';
    case 'unreachable':
      return 'The phone answered but cannot be reached. Put both in the same Wi-Fi and scan the new code.';
    case 'outdated':
      return 'The phone shows a reply to an older code. Scan this one.';
    default:
      return '';
  }
}

/** Only after the camera: it has to read the reply, and it lets the browser put real addresses into the offer. */
function preparePhone(): void {
  phone.prepare().catch((error: Error) => ($('phone-note').textContent = error.message));
}

const scanner = new QrScanner(body.video, (text) => phone.accept(text));

/** Scanning costs CPU time, so it only runs while the code is on the screen. */
function updateScanner(): void {
  const codeVisible = !game || game.paused;
  if (phone.state === 'waiting' && codeVisible && body.video.srcObject) scanner.start();
  else scanner.stop();
}

function updateChips(): void {
  const tracking = Boolean(body.video.srcObject);
  const chip = (id: string, state: string, text: string) => {
    $(id).className = state;
    const label = $(id).querySelector('span')!;
    if (label.textContent !== text) label.textContent = text;
  };
  if (!tracking) chip('chip-body', '', 'Body: mouse and keyboard');
  else if (fusion.bodyVisible) chip('chip-body', 'live', `Body: ${body.posesPerSecond} poses/s (${body.delegate})`);
  else chip('chip-body', 'lost', 'Body: step into view');
  const connected = phone.state === 'connected';
  chip('chip-phone', connected ? 'live' : '', connected ? 'Phone: connected' : 'Phone: not connected');
}

// ---------------------------------------------------- mouse and keyboard

addEventListener('pointermove', (e) =>
  fusion.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
);
const held = new Set<string>();
const updateLean = () =>
  fusion.setLean((held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0), held.has('KeyS') ? -1 : 0);
let muted = false;
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target === $('pseudonym')) return;
  held.add(e.code);
  updateLean();
  if (e.code === 'KeyP') game?.togglePause();
  if (e.code === 'KeyR') fusion.recenter();
  if (e.code === 'KeyM' && audio) {
    audio.muted = muted = !muted;
    track('sound', { on: !muted });
  }
  if (e.code === 'KeyF') {
    track('fullscreen', { on: !document.fullscreenElement });
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  }
  const phases: PhaseId[] = ['power', 'slow', 'frenzy', 'shuriken', 'blackout', 'dragon', 'boss'];
  const index = Number(e.key) - 1;
  if (import.meta.env.DEV && phases[index]) game?.triggerPhase(phases[index]);
});
addEventListener('keyup', (e) => {
  held.delete(e.code);
  updateLean();
});
addEventListener('blur', () => {
  held.clear();
  updateLean();
});

// ----------------------------------------------------------------- boot

let audio: AudioEngine | null = null;
const enter = $<HTMLButtonElement>('enter');
let entering = false;

const ready = Promise.all([
  loadModels((done, total) => (enter.textContent = `Loading the dojo ${Math.round((done / total) * 100)}%`)),
  Physics.create(),
]).then(async ([models, physics]) => {
  const all = [...Object.values(models.fruits), ...Object.values(models.specials)];
  await stage.prewarm(all.flatMap((m) => [m.skin, m.flesh]));
  enter.textContent = 'Enter the dojo';
  enter.disabled = entering;
  track('loaded', { seconds: Math.round(performance.now() / 1000) });
  return [models, physics] as const;
});
ready.catch((error: Error) => {
  console.error(error);
  enter.textContent = 'The dojo failed to load';
});
enter.addEventListener('click', () => void enterDojo('button'));

async function enterDojo(by: 'button' | 'phone'): Promise<void> {
  if (entering || online?.closed) return;
  entering = true;
  enter.disabled = true;
  // Browsers only allow sound after a click: the one on this button, or before a phone can connect, the one that turned on the camera.
  audio = new AudioEngine();
  void audio.resume();
  const loaded = await ready.catch(() => null);
  if (!loaded) return;
  const [models, physics] = loaded;
  const sword = new Sword(stage.scene, models.katana);
  game = new Game(stage, models, physics, audio, new Effects(stage.scene), sword, fusion, hud);
  game.onHaptic = (ms) => phone.send({ type: 'vibrate', ms });
  if (online) {
    game.onRoundStart = (mode) => {
      frames = playTime = 0;
      online.roundStarted({ mode, control: fusion.source, hand: fusion.hand });
    };
    game.onRoundEnd = (result) => online.roundFinished(result, { control: fusion.source, fps: Math.round(frames / Math.max(1, playTime)) });
    game.onPause = (paused) => track(paused ? 'pause' : 'resume');
    online.enter({ by, control: fusion.source });
  }
  document.body.dataset.state = 'lobby';
  $('paused').append($('step-phone')); // to connect or reconnect later
  game.enterLobby(by === 'phone' || aiming ? menuDelay() : undefined);
  if (import.meta.env.DEV) Object.assign(window, { game, fusion, audio, stage });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !game.paused) game.togglePause();
});

let last = performance.now();
let chipTimer = 0;
/** Of the current round */
let frames = 0;
let playTime = 0;
stage.renderer.setAnimationLoop((time: number) => {
  const frame = Math.max(0, (time - last) / 1000);
  last = time;
  const dt = Math.min(frame, 0.05);
  if (game?.state === 'playing' && !game.paused) {
    frames++;
    playTime += frame;
  }
  if (game) game.update(performance.now() / 1000, dt);
  else stage.update(dt, fusion.head);
  hud.updateLabels();
  chipTimer -= frame;
  if (chipTimer <= 0) {
    chipTimer = 0.3;
    updateChips();
    updateScanner();
  }
  stage.render(Math.min(frame, 0.1));
});

import { TextureLoader, SRGBColorSpace, type Texture } from 'three';
import collection from './data/collection.json';
import { loadCollection } from './data/collection';
import { createCoverLoader } from './data/loadCover';
import { createStage } from './scene/stage';
import { fallbackCoverTexture } from './scene/textures';
import { atTurntable } from './record/machine';
import { createPickup } from './record/pickup';
import { createShelf } from './shelf/shelf';
import { stepFocus } from './shelf/layout';
import { createSwipe } from './ui/swipe';
import { takeFocusBackFromFrame } from './ui/focus';
import { touchCapable } from './ui/device';
import type { View } from './scene/framing';
import type { RecordState } from './record/machine';
import { createOverlay } from './ui/overlay';
import { createYoutubePlayer } from './player/youtube';
import { createDeckSession } from './turntable/session';
import { createTurntable, PLATTER_SPOT } from './turntable/turntable';

/** Camera framing for each moment of the record's life: the turntable from the moment the vinyl
 * leaves for it until it is back in its sleeve, the record in hand, or the shelf. */
function viewFor(phase: RecordState['phase']): View {
  if (atTurntable(phase)) return 'deck';
  return phase === 'shelf' ? 'shelf' : 'held';
}

const app = document.getElementById('app')!;
const overlay = createOverlay(document.body);
const stage = createStage(app);

const { albums, error } = loadCollection(collection);
if (error) {
  console.error(error);
  overlay.showError('La collection est invalide : voir la console.');
}

const textureLoader = new TextureLoader().setCrossOrigin('anonymous');
const getCover = createCoverLoader<Texture>(async (url) => {
  const texture = await textureLoader.loadAsync(url);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}, fallbackCoverTexture);

// Each cover comes from Cover Art Archive through two redirects to archive.org, often seconds per
// hop: fetching it only when its record is focused left the sleeve blank when it came out. Fetch
// them all once the page itself has loaded (the cache keeps one request per album).
const preloadCovers = () => albums.forEach((album) => void getCover(album));
if (document.readyState === 'complete') preloadCovers();
else window.addEventListener('load', preloadCovers, { once: true });

const shelf = createShelf(stage, albums);
const setFocus = (index: number | null) => {
  if (!shelf.focus(index)) return;
  overlay.showAlbum(index === null ? null : albums[index]);
  // A record focused before the page has loaded asks for its cover now (cached: once per album).
  if (index !== null) void getCover(albums[index]);
};

const turntable = createTurntable(stage);
const playerHost = document.createElement('div');
const screenMessage = document.createElement('p');
screenMessage.className = 'screen-message';
screenMessage.dataset.testid = 'screen-message';
turntable.screen.append(playerHost, screenMessage);
const EMPTY_SCREEN = 'Pose un disque sur la platine';
/** The screen invites to play only while no vinyl is on or heading to the platter. */
const refreshScreen = () => {
  const { deck } = session;
  const incoming = atTurntable(pickup.state.phase);
  const message =
    deck.phase === 'error' ? deck.message : deck.phase === 'empty' && !incoming ? EMPTY_SCREEN : '';
  screenMessage.textContent = message;
  screenMessage.hidden = message === '';
  screenMessage.classList.toggle('error', deck.phase === 'error');
};

const session = createDeckSession(turntable, createYoutubePlayer(playerHost), (deck) => {
  document.body.dataset.deck = deck.phase;
  overlay.showDeck(deck);
  refreshScreen();
});
document.body.dataset.deck = session.deck.phase;

const pickup = createPickup(
  stage,
  shelf,
  albums,
  getCover,
  {
    platter: PLATTER_SPOT,
    onPlaced: (vinyl, index) => {
      turntable.holdVinyl(vinyl);
      session.placeRecord(albums[index].youtube);
    },
    onRemoving: () => session.removeRecord(),
  },
  (record) => {
    document.body.dataset.record = record.phase;
    overlay.setRecordOut(record.phase !== 'shelf');
    const album = record.phase === 'shelf' ? null : albums[record.index];
    if (record.phase === 'open') overlay.showRecord(album, 'look');
    else if (record.phase === 'onDeck') overlay.showRecord(album, 'deck');
    else overlay.showRecord(null);
    stage.setView(viewFor(record.phase));
    // A finger cannot hover to reveal the screen: on any touch-capable device, while the record
    // plays, taps go straight to the YouTube player (the panel buttons drive the arm).
    const touchOnDeck = touchCapable && record.phase === 'onDeck';
    // Only a record on the turntable makes the player reachable, by Tab or otherwise.
    turntable.screen.inert = record.phase !== 'onDeck';
    if (record.phase !== 'onDeck') takeFocusBackFromFrame();
    stage.renderer.domElement.classList.toggle('pass-through', touchOnDeck);
    refreshScreen();
  },
);
document.body.dataset.record = pickup.state.phase;
turntable.screen.inert = true;
refreshScreen();
overlay.onPutBack(() => pickup.putBack());
overlay.onPlay(() => pickup.play());
overlay.onToggleArm(() => session.toggleArm());
const onShelf = () => pickup.state.phase === 'shelf';

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') return pickup.putBack();
  // Keys on a focused button keep their usual meaning (Enter/Space click it).
  if (event.target instanceof HTMLButtonElement) return;
  if (pickup.state.phase === 'open' && event.key === 'Enter') return pickup.play();
  if (pickup.state.phase === 'onDeck' && event.key === ' ') {
    event.preventDefault();
    return session.toggleArm();
  }
  if (!onShelf()) return;
  if (event.key === 'Enter' && shelf.focused !== null) {
    event.preventDefault();
    return pickup.pick(shelf.focused);
  }
  const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  setFocus(stepFocus(shelf.focused, delta, albums.length));
});

const canvas = stage.renderer.domElement;
/** Spine under the pointer, only while browsing the shelf. */
const spineAt = (event: MouseEvent) =>
  onShelf() ? shelf.pick(event.clientX, event.clientY) : null;

const swipe = createSwipe();
let swiped = false;

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch' && onShelf()) swipe.start(event.clientX);
});

canvas.addEventListener('pointerup', () => {
  swiped = swipe.end();
});
// The system took the gesture over (scroll, call…): forget it, so the next tap counts.
canvas.addEventListener('pointercancel', () => {
  swipe.end();
  swiped = false;
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') {
    // A finger drags along the shelf to browse it; it does not hover.
    const steps = onShelf() ? swipe.move(event.clientX) : 0;
    if (steps !== 0) setFocus(stepFocus(shelf.focused, steps, albums.length));
    return;
  }
  const index = spineAt(event);
  const onDeck = pickup.state.phase === 'onDeck';
  const target = onDeck ? turntable.pick(event.clientX, event.clientY) : null;
  // Over the playing screen, let the pointer reach the YouTube player underneath the canvas.
  canvas.classList.toggle('pass-through', target === 'screen');
  stage.setCursor(index === null && target !== 'arm' ? '' : 'pointer');
  if (index !== null) setFocus(index);
});
// Back on the canvas once the pointer leaves the screen.
turntable.screen.addEventListener('pointerleave', () => {
  canvas.classList.remove('pass-through');
  // Shortcuts work again once the mouse leaves the player it may have clicked into (#13).
  takeFocusBackFromFrame();
});
// Same after a press anywhere else on the page (a finger never "leaves" the screen).
document.addEventListener('pointerdown', () => takeFocusBackFromFrame(), { capture: true });

canvas.addEventListener('click', (event) => {
  // The tap that ends a swipe is not a choice.
  if (swiped) {
    swiped = false;
    return;
  }
  const onTurntable = turntable.pick(event.clientX, event.clientY);
  if (pickup.state.phase === 'open' && onTurntable) return pickup.play();
  if (pickup.state.phase === 'onDeck' && onTurntable === 'arm') return session.toggleArm();
  const index = spineAt(event);
  if (index === null) return;
  setFocus(index);
  pickup.pick(index);
});

stage.invalidate();

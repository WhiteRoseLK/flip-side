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
import { createOverlay } from './ui/overlay';
import { createYoutubePlayer } from './player/youtube';
import { createDeckSession } from './turntable/session';
import { createTurntable, PLATTER_SPOT } from './turntable/turntable';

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

const shelf = createShelf(stage, albums);
const setFocus = (index: number | null) => {
  if (!shelf.focus(index)) return;
  overlay.showAlbum(index === null ? null : albums[index]);
  // Fetch the cover now so it is ready when the record turns towards the camera.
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
    // Frame the turntable from the moment the vinyl leaves for it until it is back in its sleeve.
    stage.setView(atTurntable(record.phase) ? 'deck' : 'shelf');
    if (record.phase !== 'onDeck') stage.renderer.domElement.classList.remove('pass-through');
    refreshScreen();
  },
);
document.body.dataset.record = pickup.state.phase;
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

canvas.addEventListener('pointermove', (event) => {
  const index = spineAt(event);
  const onDeck = pickup.state.phase === 'onDeck';
  const target = onDeck ? turntable.pick(event.clientX, event.clientY) : null;
  // Over the playing screen, let the pointer reach the YouTube player underneath the canvas.
  canvas.classList.toggle('pass-through', target === 'screen');
  stage.setCursor(index === null && target !== 'arm' ? '' : 'pointer');
  if (index !== null) setFocus(index);
});
// Back on the canvas once the pointer leaves the screen.
turntable.screen.addEventListener('pointerleave', () => canvas.classList.remove('pass-through'));

canvas.addEventListener('click', (event) => {
  const onTurntable = turntable.pick(event.clientX, event.clientY);
  if (pickup.state.phase === 'open' && onTurntable) return pickup.play();
  if (pickup.state.phase === 'onDeck' && onTurntable === 'arm') return session.toggleArm();
  const index = spineAt(event);
  if (index === null) return;
  setFocus(index);
  pickup.pick(index);
});

stage.invalidate();

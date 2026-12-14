import { TextureLoader, SRGBColorSpace, type Texture } from 'three';
import collection from './data/collection.json';
import { loadCollection } from './data/collection';
import { createCoverLoader } from './data/loadCover';
import { createStage } from './scene/stage';
import { fallbackCoverTexture } from './scene/textures';
import { createPickup } from './record/pickup';
import { createShelf } from './shelf/shelf';
import { stepFocus } from './shelf/layout';
import { createOverlay } from './ui/overlay';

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

const pickup = createPickup(stage, shelf, albums, getCover, (record) => {
  document.body.dataset.record = record.phase;
  overlay.setRecordOut(record.phase !== 'shelf');
  overlay.showRecord(record.phase === 'open' ? albums[record.index] : null);
});
document.body.dataset.record = pickup.state.phase;
overlay.onPutBack(() => pickup.putBack());
const onShelf = () => pickup.state.phase === 'shelf';

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') return pickup.putBack();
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
  stage.setCursor(index === null ? '' : 'pointer');
  if (index !== null) setFocus(index);
});

canvas.addEventListener('click', (event) => {
  const index = spineAt(event);
  if (index === null) return;
  setFocus(index);
  pickup.pick(index);
});

stage.invalidate();

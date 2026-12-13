import { TextureLoader, SRGBColorSpace, type Texture } from 'three';
import collection from './data/collection.json';
import { loadCollection } from './data/collection';
import { createCoverLoader } from './data/loadCover';
import { createStage } from './scene/stage';
import { fallbackCoverTexture } from './scene/textures';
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

const shelf = createShelf(stage, albums, getCover);
const setFocus = (index: number | null) => {
  if (shelf.focus(index)) overlay.showAlbum(index === null ? null : albums[index]);
};

window.addEventListener('keydown', (event) => {
  const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  setFocus(stepFocus(shelf.focused, delta, albums.length));
});

stage.renderer.domElement.addEventListener('pointermove', (event) => {
  const index = shelf.pick(event.clientX, event.clientY);
  stage.setCursor(index === null ? '' : 'pointer');
  if (index !== null) setFocus(index);
});

stage.invalidate();

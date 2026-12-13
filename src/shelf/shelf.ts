import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Raycaster,
  Vector2,
  type Texture,
} from 'three';
import type { Album } from '../data/collection';
import { fallbackColor } from '../data/cover';
import { damp, settled } from '../anim/damp';
import type { Stage } from '../scene/stage';
import { spineTexture, woodTexture } from '../scene/textures';
import { spineOffsets } from './layout';

const SLEEVE = 0.315;
const THICKNESS = 0.02;
const GAP = 0.004;
const PULL_OUT = 0.05;

const UNIT = { width: 0.9, height: 0.4, depth: 0.34, plank: 0.025 };
const ROW_X = -0.17;
const DISPLAY_X = 0.2;

export type Shelf = {
  /** Spine index under the pointer, or null. */
  pick: (clientX: number, clientY: number) => number | null;
  /** Currently focused spine, or null. */
  readonly focused: number | null;
  /** Pulls out the spine (null: none) and shows its cover; returns false if it was already focused. */
  focus: (index: number | null) => boolean;
};

/** Builds the wooden unit, one sleeve per album and a stand showing the focused cover. */
export function createShelf(
  stage: Stage,
  albums: Album[],
  getCover: (album: Album) => Promise<Texture>,
): Shelf {
  const unit = new Group();
  unit.position.z = -0.2 + UNIT.depth / 2;
  stage.scene.add(unit);

  const wood = new MeshStandardMaterial({ map: woodTexture(), roughness: 0.6, metalness: 0 });
  const plank = (w: number, h: number, d: number, x: number, y: number, z = 0) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), wood);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    unit.add(mesh);
  };
  const { width, height, depth, plank: t } = UNIT;
  plank(width, t, depth, 0, -t / 2);
  plank(width, t, depth, 0, height + t / 2);
  plank(t, height + 2 * t, depth, -width / 2 - t / 2, height / 2);
  plank(t, height + 2 * t, depth, width / 2 + t / 2, height / 2);
  plank(t, height, depth, 0.02, height / 2);
  const back = new Mesh(
    new BoxGeometry(width, height, 0.008),
    new MeshStandardMaterial({ map: woodTexture('#3b2414'), roughness: 0.75 }),
  );
  back.position.set(0, height / 2, -depth / 2 + 0.004);
  back.receiveShadow = true;
  unit.add(back);
  // Warm strip under the top plank, like a small LED, so the inside isn't a black hole.
  for (const x of [-width / 4, width / 4]) {
    const strip = new PointLight('#ffae5c', 0.12, 0.7, 1.5);
    strip.position.set(x, height - 0.03, 0.06);
    unit.add(strip);
  }

  const sleeveGeometry = new BoxGeometry(THICKNESS, SLEEVE, SLEEVE);
  const restZ = depth / 2 - SLEEVE / 2 - 0.025;
  const sleeves = spineOffsets(albums.length, THICKNESS, GAP).map((x, i) => {
    const album = albums[i];
    const side = new MeshStandardMaterial({ color: fallbackColor(album), roughness: 0.7 });
    const spine = new MeshStandardMaterial({ map: spineTexture(album), roughness: 0.65 });
    // BoxGeometry faces: +x, -x, +y, -y, +z (spine, facing the room), -z.
    const mesh = new Mesh(sleeveGeometry, [side, side, side, side, spine, side]);
    mesh.position.set(ROW_X + x, SLEEVE / 2, restZ);
    mesh.castShadow = mesh.receiveShadow = true;
    unit.add(mesh);
    return mesh;
  });

  const coverMaterial = new MeshStandardMaterial({ color: '#2a1d15', roughness: 0.5 });
  const backMaterial = new MeshStandardMaterial({ color: '#1c130d', roughness: 0.8 });
  // BoxGeometry face 4 (+z) is the front; the cover goes there.
  const displayFaces = Array(6).fill(backMaterial);
  displayFaces[4] = coverMaterial;
  const display = new Mesh(new BoxGeometry(SLEEVE, SLEEVE, 0.004), displayFaces);
  display.position.set(DISPLAY_X, SLEEVE / 2 + 0.01, -0.02);
  display.rotation.x = -0.12;
  display.castShadow = true;
  unit.add(display);

  let focused: number | null = null;
  let shown: string | null = null;
  const offsets = sleeves.map(() => 0);

  stage.onFrame((dt) => {
    let moving = false;
    sleeves.forEach((mesh, i) => {
      const target = i === focused ? PULL_OUT : 0;
      offsets[i] = damp(offsets[i], target, 14, dt);
      if (settled(offsets[i], target)) offsets[i] = target;
      else moving = true;
      mesh.position.z = restZ + offsets[i];
    });
    return moving;
  });

  const showCover = (album: Album) => {
    shown = album.id;
    void getCover(album).then((texture) => {
      if (shown !== album.id) return;
      coverMaterial.map = texture;
      coverMaterial.color.set('#ffffff');
      coverMaterial.needsUpdate = true;
      stage.invalidate();
    });
  };
  if (albums.length) showCover(albums[0]);

  const raycaster = new Raycaster();
  const pointer = new Vector2();

  return {
    pick(clientX, clientY) {
      pointer.set(...stage.toNdc(clientX, clientY));
      raycaster.setFromCamera(pointer, stage.camera);
      const [hit] = raycaster.intersectObjects(sleeves, false);
      return hit ? sleeves.indexOf(hit.object as (typeof sleeves)[number]) : null;
    },
    get focused() {
      return focused;
    },
    focus(index) {
      if (index === focused) return false;
      focused = index;
      if (index !== null) showCover(albums[index]);
      stage.invalidate();
      return true;
    },
  };
}

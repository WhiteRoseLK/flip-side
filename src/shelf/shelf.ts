import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Raycaster,
  Vector3,
  Vector2,
} from 'three';
import type { Album } from '../data/collection';
import { fallbackColor } from '../data/cover';
import { damp, settled } from '../anim/damp';
import type { Stage } from '../scene/stage';
import { spineTexture, woodTexture } from '../scene/textures';
import { SLEEVE, type Vec3 } from '../scene/dimensions';
import { PULL_OUT, sleevePosition, spineOffsets } from './layout';

const THICKNESS = 0.02;
const GAP = 0.004;

const UNIT = { width: 0.9, height: 0.4, depth: 0.34, plank: 0.025 };
const ROW_X = -0.17;

export type Shelf = {
  /** Spine index under the pointer, or null. */
  pick: (clientX: number, clientY: number) => number | null;
  /** Currently focused spine, or null. */
  readonly focused: number | null;
  /** Pulls out the spine (null: none); returns false if it was already focused. */
  focus: (index: number | null) => boolean;
  /** World position of a sleeve's centre when pulled out (focused), whatever its animation. */
  pulledOutPosition: (index: number) => Vec3;
  /** Hides a sleeve while the record is out of the shelf. */
  setSleeveVisible: (index: number, visible: boolean) => void;
};

/** Builds the wooden unit and one sleeve per album. */
export function createShelf(stage: Stage, albums: Album[]): Shelf {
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
    mesh.position.set(...sleevePosition(ROW_X + x, restZ));
    mesh.castShadow = mesh.receiveShadow = true;
    unit.add(mesh);
    return mesh;
  });

  let focused: number | null = null;
  const offsets = sleeves.map(() => 0);

  stage.onFrame((dt) => {
    let moving = false;
    sleeves.forEach((mesh, i) => {
      const target = i === focused ? PULL_OUT : 0;
      if (offsets[i] === target) return;
      offsets[i] = damp(offsets[i], target, 14, dt);
      if (settled(offsets[i], target)) offsets[i] = target;
      else moving = true;
      mesh.position.z = restZ + offsets[i];
      stage.shadowsChanged();
    });
    return moving;
  });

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
      stage.invalidate();
      return true;
    },
    pulledOutPosition(index) {
      const local = new Vector3(...sleevePosition(sleeves[index].position.x, restZ, PULL_OUT));
      return unit.localToWorld(local).toArray();
    },
    setSleeveVisible(index, visible) {
      sleeves[index].visible = visible;
      stage.shadowsChanged();
      stage.invalidate();
    },
  };
}

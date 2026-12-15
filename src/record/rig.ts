import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import type { Album } from '../data/collection';
import { fallbackColor } from '../data/cover';
import { fallbackCoverTexture, spineTexture, vinylTexture } from '../scene/textures';
import { SLEEVE } from '../scene/dimensions';
import type { PlayPose } from './playPose';
import type { RecordPose } from './pose';

const BODY_DEPTH = 0.014;
const PANEL = 0.002;
const VINYL_RADIUS = 0.148;

export type RecordRig = {
  group: Group;
  apply: (pose: RecordPose) => void;
  /**
   * Poses the sleeve and vinyl while playing; once the vinyl leaves the sleeve it is moved to
   * `world` and posed there, until a later pose puts it back in the sleeve.
   */
  applyPlay: (pose: PlayPose, world: Object3D) => void;
  /** The vinyl mesh, handed to the turntable while it plays. */
  vinyl: Mesh;
  /** Puts the cover image on the front panel once it has loaded. */
  setCover: (cover: Texture) => void;
  dispose: () => void;
};

/**
 * The record the user holds: a sleeve with its cover on the front and the vinyl inside. The front
 * panel hinges on the spine so the open (+x) edge can flare a little while the vinyl slides out.
 * Built facing +z (cover towards the camera); the spine is -x.
 */
export function createRecordRig(album: Album): RecordRig {
  const group = new Group();
  const tint = new MeshStandardMaterial({ color: fallbackColor(album), roughness: 0.7 });
  const inner = new MeshStandardMaterial({ color: '#d9cdb6', roughness: 0.9 });
  const spine = new MeshStandardMaterial({ map: spineTexture(album), roughness: 0.65 });
  // Until the real cover arrives, the front shows a generated one (tint, title and artist).
  const placeholder = fallbackCoverTexture(album);
  const front = new MeshStandardMaterial({ map: placeholder, roughness: 0.5 });

  // Box faces: +x, -x, +y, -y, +z, -z.
  const body = new Mesh(new BoxGeometry(SLEEVE, SLEEVE, BODY_DEPTH), [
    tint,
    spine,
    tint,
    tint,
    inner,
    tint,
  ]);
  body.position.z = -BODY_DEPTH / 2;
  body.castShadow = true;
  group.add(body);

  const vinylMaterial = new MeshStandardMaterial({
    map: vinylTexture(album),
    roughness: 0.3,
    metalness: 0.2,
  });
  const vinylEdge = new MeshStandardMaterial({ color: '#0b0908', roughness: 0.4 });
  const vinyl = new Mesh(new CylinderGeometry(VINYL_RADIUS, VINYL_RADIUS, 0.0015, 96), [
    vinylEdge,
    vinylMaterial,
    vinylMaterial,
  ]);
  vinyl.rotation.x = Math.PI / 2;
  vinyl.position.z = 0.002;
  vinyl.castShadow = true;
  group.add(vinyl);

  const hinge = new Group();
  hinge.position.set(-SLEEVE / 2, 0, 0.004);
  const panel = new Mesh(new BoxGeometry(SLEEVE, SLEEVE, PANEL), [
    tint,
    tint,
    tint,
    tint,
    front,
    inner,
  ]);
  panel.position.x = SLEEVE / 2;
  panel.castShadow = true;
  hinge.add(panel);
  group.add(hinge);

  return {
    group,
    apply(pose) {
      group.position.set(...pose.position);
      group.rotation.set(pose.rotationX, pose.rotationY, 0, 'YXZ');
      hinge.rotation.y = -pose.coverAngle;
      vinyl.position.x = pose.vinylSlide;
      // A slight turn as it slides, like a record eased out by hand.
      vinyl.rotation.y = -pose.vinylSlide * 1.5;
      // Hidden inside the sleeve until it starts sliding out.
      vinyl.visible = pose.vinylSlide > 0;
    },
    applyPlay(pose, world) {
      group.position.set(...pose.sleeve.position);
      group.rotation.set(pose.sleeve.rotationX, pose.sleeve.rotationY, 0, 'YXZ');
      hinge.rotation.y = -pose.sleeve.coverAngle;
      vinyl.visible = true;
      if (!pose.vinyl) {
        if (vinyl.parent !== group) group.add(vinyl);
        vinyl.position.set(pose.vinylSlide, 0, 0.002);
        vinyl.rotation.set(Math.PI / 2, -pose.vinylSlide * 1.5, 0);
        return;
      }
      if (vinyl.parent !== world) world.add(vinyl);
      vinyl.position.set(...pose.vinyl.position);
      // Facing the camera (axis along z) → lying flat (axis up), turning as it travels.
      vinyl.rotation.set((Math.PI / 2) * (1 - pose.vinyl.flat), -pose.vinyl.spin, 0);
    },
    vinyl,
    setCover(cover) {
      front.map = cover;
      front.needsUpdate = true;
      placeholder.dispose();
    },
    dispose() {
      group.add(vinyl);
      group.removeFromParent();
      group.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      for (const m of [tint, inner, spine, vinylMaterial, vinylEdge]) {
        m.map?.dispose();
        m.dispose();
      }
      placeholder.dispose();
      front.dispose(); // The cover texture is cached and shared, keep it.
    },
  };
}

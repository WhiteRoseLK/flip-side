import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoBlending,
  PlaneGeometry,
  Raycaster,
  Vector2,
  type Object3D,
} from 'three';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { damp, settled } from '../anim/damp';
import { SCREEN, type Vec3 } from '../scene/dimensions';
import type { Stage } from '../scene/stage';
import { woodTexture } from '../scene/textures';
import type { ArmPosition } from './deck';

/** Turntable on top of the shelf unit (whose top plank is at y = 0.425). */
const BASE = { x: 0.13, y: 0.425, z: -0.03, width: 0.46, height: 0.07, depth: 0.34 };
const PLATTER = { x: 0.07, radius: 0.155, height: 0.02 };
const BASE_TOP = BASE.y + BASE.height;
const PLATTER_TOP = BASE_TOP + PLATTER.height;

/** Where a vinyl sits on the platter. */
export const PLATTER_SPOT: Vec3 = [PLATTER.x, PLATTER_TOP + 0.001, BASE.z];

/** Screen: 16:9, rendered by an HTML iframe of SCREEN_PX pixels, scaled into the scene. */
const SCREEN_PX = { width: 640, height: 360 };

const ARM = { x: 0.29, y: BASE_TOP + 0.045, z: -0.15, length: 0.25 };
/** Arm swing (around its pillar) and tilt (tip down > 0) for each position. */
const ARM_POSES: Record<ArmPosition, { swing: number; tilt: number }> = {
  rest: { swing: 0, tilt: 0.04 },
  lifted: { swing: -0.66, tilt: -0.04 },
  down: { swing: -0.66, tilt: 0.14 },
};

export type Turntable = {
  /** The HTML element shown on the screen (the YouTube player goes inside). */
  screen: HTMLElement;
  setArm: (position: ArmPosition) => void;
  /** Platter speed to reach, radians per second (0: motor off). */
  setSpeed: (speed: number) => void;
  /** Called once the arm has reached the position last asked for. */
  onArmArrived: (fn: (position: ArmPosition) => void) => void;
  /** Lays a vinyl on the platter so it turns with it. */
  holdVinyl: (vinyl: Object3D) => void;
  /** What is under the pointer: the arm, the screen, the rest of the turntable, or nothing. */
  pick: (clientX: number, clientY: number) => 'arm' | 'screen' | 'turntable' | null;
};

export function createTurntable(stage: Stage): Turntable {
  const root = new Group();
  stage.scene.add(root);

  const wood = new MeshStandardMaterial({ map: woodTexture('#2e1b10'), roughness: 0.55 });
  const metal = new MeshStandardMaterial({ color: '#b8b0a4', roughness: 0.3, metalness: 0.9 });
  const black = new MeshStandardMaterial({ color: '#141110', roughness: 0.6 });

  const base = new Mesh(new BoxGeometry(BASE.width, BASE.height, BASE.depth), wood);
  base.position.set(BASE.x, BASE.y + BASE.height / 2, BASE.z);
  base.castShadow = base.receiveShadow = true;
  root.add(base);

  const platter = new Group();
  platter.position.set(PLATTER.x, BASE_TOP, BASE.z);
  const rim = new Mesh(new CylinderGeometry(PLATTER.radius, PLATTER.radius, PLATTER.height, 96), [
    metal,
    black,
    black,
  ]);
  rim.position.y = PLATTER.height / 2;
  rim.castShadow = rim.receiveShadow = true;
  // A light mark on the mat so the rotation reads even without a record.
  const mark = new Mesh(new BoxGeometry(0.004, 0.001, 0.05), metal);
  mark.position.set(0, PLATTER.height + 0.0005, PLATTER.radius - 0.035);
  const spindle = new Mesh(new CylinderGeometry(0.0035, 0.0035, 0.02, 16), metal);
  spindle.position.y = PLATTER.height + 0.008;
  platter.add(rim, mark, spindle);
  root.add(platter);

  // Tonearm: pillar, then a pivot carrying the tube and the headshell at its tip (towards +z).
  const pillar = new Mesh(new CylinderGeometry(0.015, 0.018, 0.045, 24), metal);
  pillar.position.set(ARM.x, BASE_TOP + 0.0225, ARM.z);
  const armRest = new Mesh(new BoxGeometry(0.012, 0.03, 0.012), black);
  armRest.position.set(ARM.x, BASE_TOP + 0.015, ARM.z + ARM.length * 0.75);
  root.add(pillar, armRest);
  const arm = new Group();
  arm.position.set(ARM.x, ARM.y, ARM.z);
  arm.rotation.order = 'YXZ';
  const tube = new Mesh(new CylinderGeometry(0.0035, 0.0035, ARM.length, 12), metal);
  tube.rotation.x = Math.PI / 2;
  tube.position.z = ARM.length / 2;
  const head = new Mesh(new BoxGeometry(0.02, 0.01, 0.035), black);
  head.position.set(0, -0.006, ARM.length);
  const counterweight = new Mesh(new CylinderGeometry(0.014, 0.014, 0.03, 20), metal);
  counterweight.rotation.x = Math.PI / 2;
  counterweight.position.z = -0.03;
  arm.add(tube, head, counterweight);
  arm.traverse((o) => (o.castShadow = true));
  root.add(arm);

  // Screen: a dark bezel on a neck, with a hole the HTML player shows through.
  const bezel = new Mesh(
    new BoxGeometry(SCREEN.width + 0.024, SCREEN.height + 0.024, 0.018),
    black,
  );
  bezel.position.set(SCREEN.x, SCREEN.y, SCREEN.z - 0.01);
  bezel.castShadow = true;
  const neck = new Mesh(
    new BoxGeometry(0.04, SCREEN.y - SCREEN.height / 2 - BASE.y - BASE.height, 0.015),
    black,
  );
  neck.position.set(SCREEN.x, (SCREEN.y - SCREEN.height / 2 + BASE_TOP) / 2, SCREEN.z - 0.012);
  const hole = new Mesh(
    new PlaneGeometry(SCREEN.width, SCREEN.height),
    new MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: NoBlending }),
  );
  hole.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  root.add(bezel, neck, hole);

  const screen = document.createElement('div');
  screen.className = 'screen';
  screen.dataset.testid = 'screen';
  const screenObject = new CSS3DObject(screen);
  screenObject.position.copy(hole.position);
  screenObject.scale.setScalar(SCREEN.width / SCREEN_PX.width);
  stage.cssScene.add(screenObject);

  let armGoal: ArmPosition = 'rest';
  let speedGoal = 0;
  let speed = 0;
  let notified = true;
  const armListeners: ((p: ArmPosition) => void)[] = [];

  // Reduced motion: the arm and platter reach their goal about three times faster.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  stage.onFrame((dt) => {
    const pace = reducedMotion.matches ? 3 : 1;
    const goal = ARM_POSES[armGoal];
    arm.rotation.y = damp(arm.rotation.y, goal.swing, 3 * pace, dt);
    // Tilt follows faster once the swing is done, so the arm lands rather than slides.
    const swingDone = Math.abs(arm.rotation.y - goal.swing) < 0.02;
    arm.rotation.x = damp(
      arm.rotation.x,
      swingDone ? goal.tilt : ARM_POSES.lifted.tilt,
      5 * pace,
      dt,
    );
    const armSettled =
      settled(arm.rotation.y, goal.swing, 2e-3) && settled(arm.rotation.x, goal.tilt, 2e-3);
    if (!armSettled || !notified) stage.shadowsChanged();
    if (armSettled && !notified) {
      notified = true;
      armListeners.forEach((fn) => fn(armGoal));
    }

    speed = damp(speed, speedGoal, 1.6 * pace, dt);
    if (settled(speed, speedGoal, 1e-3)) speed = speedGoal;
    platter.rotation.y -= speed * dt;
    return !armSettled || speed !== 0 || speed !== speedGoal;
  });

  const raycaster = new Raycaster();
  const pointer = new Vector2();

  return {
    screen,
    setArm(position) {
      if (position === armGoal) return;
      armGoal = position;
      notified = false;
      stage.invalidate();
    },
    setSpeed(next) {
      speedGoal = next;
      stage.invalidate();
    },
    onArmArrived: (fn) => armListeners.push(fn),
    holdVinyl(vinyl) {
      platter.attach(vinyl);
      vinyl.position.set(0, PLATTER.height + 0.001, 0);
      vinyl.rotation.set(0, vinyl.rotation.y, 0);
      stage.shadowsChanged();
    },
    pick(clientX, clientY) {
      pointer.set(...stage.toNdc(clientX, clientY));
      raycaster.setFromCamera(pointer, stage.camera);
      const [hit] = raycaster.intersectObject(root, true);
      if (!hit) return null;
      if (hit.object === hole) return 'screen';
      let o: Object3D | null = hit.object;
      while (o && o !== arm) o = o.parent;
      return o === arm || hit.object === pillar ? 'arm' : 'turntable';
    },
  };
}

import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  Fog,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  SpotLight,
  SRGBColorSpace,
  Timer,
  Vector3,
  WebGLRenderer,
} from 'three';
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { damp } from '../anim/damp';
import { wallTexture } from './textures';

const ROOM_COLOR = '#120c08';

/** Camera framings: browsing the shelf, and the turntable with its screen while playing. */
const VIEWS = {
  shelf: { position: new Vector3(0, 0.32, 1.45), target: new Vector3(0, 0.08, 0) },
  deck: { position: new Vector3(0.1, 0.78, 0.92), target: new Vector3(0.1, 0.55, -0.1) },
};
export type View = keyof typeof VIEWS;

export type Stage = {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  /** Layer behind the canvas for HTML placed in the scene (the turntable screen). */
  cssScene: Scene;
  /** Glides the camera to a framing. */
  setView: (view: View) => void;
  /** Ask for a redraw; frames run only while something is dirty or animating. */
  invalidate: () => void;
  /** Called every frame with the delta in seconds; return true to keep animating. */
  onFrame: (fn: (dt: number) => boolean) => void;
  /** Pointer position in normalised device coordinates (-1..1). */
  toNdc: (clientX: number, clientY: number) => [number, number];
  setCursor: (cursor: string) => void;
};

/** Dim, warm room: dark wall, a warm spot from above and a low amber fill. */
export function createStage(container: HTMLElement): Stage {
  // Alpha lets a mesh punch a transparent hole where the HTML screen behind must show through.
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.classList.add('webgl');
  const cssRenderer = new CSS3DRenderer();
  cssRenderer.domElement.classList.add('css3d');
  container.append(cssRenderer.domElement, renderer.domElement);
  const cssScene = new Scene();

  const scene = new Scene();
  scene.background = new Color(ROOM_COLOR);
  scene.fog = new Fog(ROOM_COLOR, 2.5, 6);

  const camera = new PerspectiveCamera(35, 1, 0.05, 20);
  let view: View = 'shelf';
  // Narrow screens pull the camera back along its line of sight to keep things in frame.
  let distanceFactor = 1;
  const lookAt = VIEWS.shelf.target.clone();
  const goal = new Vector3();
  const placeFor = (v: View, out: Vector3) =>
    out
      .subVectors(VIEWS[v].position, VIEWS[v].target)
      .multiplyScalar(distanceFactor)
      .add(VIEWS[v].target);
  placeFor('shelf', camera.position);
  camera.lookAt(lookAt);

  const wall = new Mesh(
    new PlaneGeometry(8, 5),
    new MeshStandardMaterial({ map: wallTexture(), roughness: 0.95 }),
  );
  wall.position.set(0, 0.5, -0.2);
  wall.receiveShadow = true;
  scene.add(wall);

  scene.add(new AmbientLight('#ffb880', 0.35));

  const spot = new SpotLight('#ffc58a', 7, 4, Math.PI / 5, 0.8, 1.4);
  spot.position.set(-0.35, 1.3, 1.1);
  spot.target.position.set(0.05, 0.05, -0.1);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0005;
  spot.shadow.radius = 4;
  scene.add(spot, spot.target);

  const glow = new PointLight('#ff8a3d', 0.6, 2.5, 2);
  glow.position.set(0.9, 0.0, 0.6);
  scene.add(glow);

  const frameHandlers: ((dt: number) => boolean)[] = [];
  const timer = new Timer();
  let scheduled = false;

  const frame = (time: number) => {
    scheduled = false;
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1);
    let animating = moveCamera(dt);
    for (const fn of frameHandlers) animating = fn(dt) || animating;
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);
    if (animating) invalidate();
  };

  const moveCamera = (dt: number) => {
    placeFor(view, goal);
    const target = VIEWS[view].target;
    let moving = false;
    for (const axis of ['x', 'y', 'z'] as const) {
      camera.position[axis] = damp(camera.position[axis], goal[axis], 2.5, dt);
      lookAt[axis] = damp(lookAt[axis], target[axis], 2.5, dt);
      moving ||= Math.abs(camera.position[axis] - goal[axis]) > 1e-4;
      moving ||= Math.abs(lookAt[axis] - target[axis]) > 1e-4;
    }
    camera.lookAt(lookAt);
    return moving;
  };

  const invalidate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(frame);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    cssRenderer.setSize(w, h);
    const aspect = w / h;
    camera.aspect = aspect;
    distanceFactor = aspect < 1.2 ? (1.2 / aspect) ** 0.8 : 1;
    placeFor(view, camera.position);
    lookAt.copy(VIEWS[view].target);
    camera.lookAt(lookAt);
    camera.updateProjectionMatrix();
    invalidate();
  };
  window.addEventListener('resize', resize);
  resize();

  const toNdc = (clientX: number, clientY: number): [number, number] => {
    const rect = renderer.domElement.getBoundingClientRect();
    return [
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    ];
  };

  return {
    scene,
    camera,
    renderer,
    cssScene,
    setView: (next) => {
      view = next;
      invalidate();
    },
    invalidate,
    onFrame: (fn) => frameHandlers.push(fn),
    toNdc,
    setCursor: (cursor) => (renderer.domElement.style.cursor = cursor),
  };
}

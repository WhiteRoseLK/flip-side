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
import { touchFirst } from '../ui/device';
import { cameraPose, FOV, type View } from './framing';
import { wallTexture } from './textures';

const ROOM_COLOR = '#120c08';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export type Stage = {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  /** Layer behind the canvas for HTML placed in the scene (the turntable screen). */
  cssScene: Scene;
  /** Glides the camera to a framing. */
  setView: (view: View) => void;
  /** Something that casts a shadow moved: recompute shadows on the next frame. */
  shadowsChanged: () => void;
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
  // Dense screens hide aliasing on their own; phones also get fewer pixels to shade.
  const dpr = window.devicePixelRatio;
  const renderer = new WebGLRenderer({ antialias: dpr < 2, alpha: true });
  renderer.setPixelRatio(Math.min(dpr, touchFirst ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Shadows are recomputed only when something that casts one moves (see shadowsChanged), not
  // on every frame of a spinning platter.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.classList.add('webgl');
  const cssRenderer = new CSS3DRenderer();
  cssRenderer.domElement.classList.add('css3d');
  container.append(cssRenderer.domElement, renderer.domElement);
  const cssScene = new Scene();

  const scene = new Scene();
  scene.background = new Color(ROOM_COLOR);
  scene.fog = new Fog(ROOM_COLOR, 2.5, 6);

  const camera = new PerspectiveCamera(FOV, 1, 0.05, 20);
  let view: View = 'shelf';
  const lookAt = new Vector3();
  const goal = new Vector3();
  const goalTarget = new Vector3();
  const size = { width: 1, height: 1 };
  /** Where the current view wants the camera, for the current screen size. */
  const aim = () => {
    const pose = cameraPose(view, size.width, size.height);
    goal.set(...pose.position);
    goalTarget.set(...pose.target);
  };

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
  spot.shadow.mapSize.setScalar(touchFirst ? 512 : 1024);
  spot.shadow.bias = -0.0005;
  spot.shadow.radius = 4;
  scene.add(spot, spot.target);

  const glow = new PointLight('#ff8a3d', 0.6, 2.5, 2);
  glow.position.set(0.9, 0.0, 0.6);
  scene.add(glow);

  const frameHandlers: ((dt: number) => boolean)[] = [];
  let firstFrameMarked = false;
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
    if (!firstFrameMarked) {
      firstFrameMarked = true;
      performance.mark('flip-side:first-frame');
    }
    if (animating) invalidate();
  };

  const moveCamera = (dt: number) => {
    aim();
    const speed = reducedMotion.matches ? 8 : 2.5;
    let moving = false;
    for (const axis of ['x', 'y', 'z'] as const) {
      camera.position[axis] = damp(camera.position[axis], goal[axis], speed, dt);
      lookAt[axis] = damp(lookAt[axis], goalTarget[axis], speed, dt);
      moving ||= Math.abs(camera.position[axis] - goal[axis]) > 1e-4;
      moving ||= Math.abs(lookAt[axis] - goalTarget[axis]) > 1e-4;
    }
    camera.lookAt(lookAt);
    return moving;
  };

  const invalidate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(frame);
  };

  let placed = false;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    cssRenderer.setSize(w, h);
    const aspect = w / h;
    camera.aspect = aspect;
    size.width = w;
    size.height = h;
    // Place the camera at once the first time; after a rotation or resize it glides there.
    if (!placed) {
      placed = true;
      aim();
      camera.position.copy(goal);
      lookAt.copy(goalTarget);
      camera.lookAt(lookAt);
    }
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
    shadowsChanged: () => {
      renderer.shadowMap.needsUpdate = true;
    },
    onFrame: (fn) => frameHandlers.push(fn),
    toNdc,
    setCursor: (cursor) => (renderer.domElement.style.cursor = cursor),
  };
}

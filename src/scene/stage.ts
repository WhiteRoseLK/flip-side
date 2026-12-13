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
  WebGLRenderer,
} from 'three';
import { wallTexture } from './textures';

const ROOM_COLOR = '#120c08';
const CAMERA_DISTANCE = 1.45;

export type Stage = {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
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
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(ROOM_COLOR);
  scene.fog = new Fog(ROOM_COLOR, 2.5, 6);

  const camera = new PerspectiveCamera(35, 1, 0.05, 20);
  camera.position.set(0, 0.32, CAMERA_DISTANCE);
  camera.lookAt(0, 0.08, 0);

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
    let animating = false;
    for (const fn of frameHandlers) animating = fn(dt) || animating;
    renderer.render(scene, camera);
    if (animating) invalidate();
  };

  const invalidate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(frame);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Keep the shelf in frame on narrow screens by pulling the camera back.
    const aspect = w / h;
    camera.position.z = CAMERA_DISTANCE * (aspect < 1.2 ? (1.2 / aspect) ** 0.8 : 1);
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
    invalidate,
    onFrame: (fn) => frameHandlers.push(fn),
    toNdc,
    setCursor: (cursor) => (renderer.domElement.style.cursor = cursor),
  };
}

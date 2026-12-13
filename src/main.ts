import { WebGLRenderer, Scene, PerspectiveCamera, Color } from 'three';

const app = document.getElementById('app')!;
const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new Scene();
scene.background = new Color('#120c08');
const camera = new PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);

renderer.render(scene, camera);

import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Album } from '../data/collection';
import { drawFallbackCover, fallbackColor, inkFor } from '../data/cover';

function createCanvas(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return [el, el.getContext('2d')!];
}

function toTexture(el: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function tiled(texture: CanvasTexture): CanvasTexture {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Procedural walnut-like grain, tiled along the plank. */
export function woodTexture(base = '#5a3720'): CanvasTexture {
  const [el, ctx] = createCanvas(512, 128);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, el.width, el.height);
  for (let y = 0; y < el.height; y += 1) {
    const wave = Math.sin(y * 0.21) * 0.5 + Math.sin(y * 0.047 + 1.3) * 0.5;
    ctx.fillStyle = `rgba(${wave > 0 ? '30,15,6' : '120,80,45'},${0.05 + Math.abs(wave) * 0.12})`;
    ctx.fillRect(0, y, el.width, 1);
  }
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(25,12,5,${0.05 + Math.random() * 0.1})`;
    ctx.lineWidth = 0.5 + Math.random() * 1.5;
    ctx.beginPath();
    const y = Math.random() * el.height;
    ctx.moveTo(0, y);
    for (let x = 0; x <= el.width; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
    ctx.stroke();
  }
  return tiled(toTexture(el));
}

/** Dark plaster wall with a faint mottling. */
export function wallTexture(): CanvasTexture {
  const [el, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#2a1d15';
  ctx.fillRect(0, 0, el.width, el.height);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,230,200' : '0,0,0'},0.035)`;
    const r = 2 + Math.random() * 6;
    ctx.fillRect(Math.random() * el.width, Math.random() * el.height, r, r);
  }
  const texture = tiled(toTexture(el));
  texture.repeat.set(6, 4);
  return texture;
}

/** Sleeve spine: album tint with artist and title running bottom to top. */
export function spineTexture(album: Album): CanvasTexture {
  const [el, ctx] = createCanvas(64, 1024);
  const tint = fallbackColor(album);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, el.width, el.height);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 0, 3, el.height);
  ctx.fillRect(el.width - 3, 0, 3, el.height);
  ctx.save();
  ctx.translate(el.width / 2, el.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkFor(tint);
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`${album.artist.toUpperCase()}  ·  ${album.album}`, 0, 0, el.height * 0.9);
  ctx.restore();
  return toTexture(el);
}

/** Generated cover for when the real one can't load. */
export function fallbackCoverTexture(album: Album): CanvasTexture {
  const [el, ctx] = createCanvas(512, 512);
  drawFallbackCover(ctx, album);
  return toTexture(el);
}

/** Small deterministic PRNG (mulberry32) so a record looks the same every time. */
function seededRandom(seed: string): () => number {
  let a = 0;
  for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Vinyl face: black grooves with a light sheen and a tinted centre label. */
export function vinylTexture(album: Album): CanvasTexture {
  const size = 1024;
  const [el, ctx] = createCanvas(size, size);
  const c = size / 2;
  const random = seededRandom(album.id);
  ctx.fillStyle = '#0b0908';
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  for (let r = c * 0.36; r < c * 0.97; r += 2.2) {
    ctx.strokeStyle = `rgba(255,255,255,${0.02 + random() * 0.035})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Two soft highlight wedges, like light catching the grooves.
  for (const start of [-0.6, Math.PI - 0.6]) {
    const sheen = ctx.createRadialGradient(c, c, c * 0.35, c, c, c);
    sheen.addColorStop(0, 'rgba(255,220,180,0)');
    sheen.addColorStop(0.7, 'rgba(255,220,180,0.08)');
    sheen.addColorStop(1, 'rgba(255,220,180,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c * 0.97, start, start + 0.5);
    ctx.fill();
  }
  const tint = fallbackColor(album);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = inkFor(tint);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(size / 26)}px Georgia, serif`;
  ctx.fillText(album.artist, c, c - c * 0.13, c * 0.5);
  ctx.font = `${Math.round(size / 34)}px Georgia, serif`;
  ctx.fillText(album.album, c, c + c * 0.17, c * 0.5);
  ctx.fillText(`${album.year}`, c, c + c * 0.25);
  ctx.fillStyle = '#d8d0c0';
  ctx.beginPath();
  ctx.arc(c, c, size * 0.008, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(el);
}

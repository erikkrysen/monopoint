// Canvas-drawn textures. Glow and blur are baked in here instead of using a
// bloom pass: cheaper on phones, and it keeps working inside a WebXR session.
import * as THREE from 'three';

function texture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Keeps only a soft disc of what has been drawn so far.
function fadeOut(cx, s, inner) {
  const g = cx.createRadialGradient(s / 2, s / 2, s * inner, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#000');
  g.addColorStop(1, 'transparent');
  cx.globalCompositeOperation = 'destination-in';
  cx.fillStyle = g;
  cx.fillRect(0, 0, s, s);
}

export const softDisc = () => texture(256, (cx, s) => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, s, s); fadeOut(cx, s, 0.12); });

// Glowing band; radii are fractions of half the texture size.
export const softRing = (inner, outer) => texture(512, (cx, s) => {
  const mid = (inner + outer) / 2, spread = (outer - inner) / 2 + 0.16;
  const g = cx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (let i = 0; i <= 40; i++) {
    const p = i / 40, v = Math.max(0, 1 - Math.abs(p - mid) / spread);
    g.addColorStop(p, `rgba(255,255,255,${v * v * (3 - 2 * v)})`);
  }
  cx.fillStyle = g;
  cx.fillRect(0, 0, s, s);
});

export const plusGrid = () => texture(2048, (cx, s) => {
  const step = s / 44;
  cx.lineCap = 'round';
  for (const [width, alpha] of [[7, 0.1], [4.5, 0.2], [2.5, 0.4]]) { // stacked strokes = slight blur
    cx.lineWidth = width;
    cx.strokeStyle = `rgba(255,255,255,${alpha})`;
    cx.beginPath();
    for (let x = step / 2; x < s; x += step) for (let y = step / 2; y < s; y += step) {
      cx.moveTo(x - 9, y); cx.lineTo(x + 9, y);
      cx.moveTo(x, y - 9); cx.lineTo(x, y + 9);
    }
    cx.stroke();
  }
  fadeOut(cx, s, 0.1);
});

export const blurredDots = () => texture(1024, (cx, s) => {
  const step = s / 22;
  for (let x = step / 2; x < s; x += step) for (let y = step / 2; y < s; y += step) {
    const g = cx.createRadialGradient(x, y, 0, x, y, step * 0.42);
    g.addColorStop(0, 'rgba(255,255,255,.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = g;
    cx.fillRect(x - step / 2, y - step / 2, step, step);
  }
  fadeOut(cx, s, 0.05);
});

const ICONS = { // drawn in a 100 x 100 box
  space: 'M24 46V62H76V46',
  delete: 'M40 28H80V72H40L20 50ZM51 41L69 59M69 41L51 59',
  shift: 'M50 22L78 52H62V76H38V52H22Z',
  enter: 'M76 28V56H26M40 42L26 56L40 70',
};

const labels = new Map();
export function label(name) { // white on transparent; tinted by the material
  if (!labels.has(name)) labels.set(name, texture(256, (cx, s) => {
    cx.fillStyle = cx.strokeStyle = '#fff';
    if (ICONS[name]) {
      cx.scale(s / 100, s / 100);
      cx.lineWidth = 6;
      cx.lineJoin = cx.lineCap = 'round';
      cx.stroke(new Path2D(ICONS[name]));
      return;
    }
    cx.font = `${name.length > 1 ? 66 : 124}px Michroma, sans-serif`;
    cx.textAlign = 'center';
    // Letters are centred on cap height so they share a line; punctuation keeps its place.
    const cap = cx.measureText('H').actualBoundingBoxAscent;
    cx.fillText(name, s / 2, s / 2 + cap / 2);
  }));
  return labels.get(name);
}

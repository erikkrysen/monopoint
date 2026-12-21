// Canvas-drawn textures: key labels and the HUD frame.
import * as THREE from 'three';

const MONO = "'Share Tech Mono', monospace";
const DISPLAY = 'Michroma, sans-serif';

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.redraw = (...args) => {
    const cx = canvas.getContext('2d');
    cx.clearRect(0, 0, width, height);
    draw(cx, ...args);
    t.needsUpdate = true;
  };
  t.redraw();
  return t;
}

export const softDisc = () => texture(64, 64, (cx) => {
  const g = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);
});

const ICONS = { // drawn in a 100 x 100 box
  space: 'M24 46V62H76V46',
  delete: 'M40 28H80V72H40L20 50ZM51 41L69 59M69 41L51 59',
  shift: 'M50 22L78 52H62V76H38V52H22Z',
  enter: 'M76 28V56H26M40 42L26 56L40 70',
};

const labels = new Map();
export function label(name) { // white on transparent; tinted by the material
  if (!labels.has(name)) labels.set(name, texture(256, 256, (cx) => {
    cx.fillStyle = cx.strokeStyle = '#fff';
    if (ICONS[name]) {
      cx.scale(2.56, 2.56);
      cx.lineWidth = 5;
      cx.lineJoin = cx.lineCap = 'round';
      cx.stroke(new Path2D(ICONS[name]));
      return;
    }
    cx.font = `${name.length > 1 ? 60 : 112}px ${DISPLAY}`;
    cx.textAlign = 'center';
    // Letters are centred on cap height so they share a line; punctuation keeps its place.
    const cap = cx.measureText('H').actualBoundingBoxAscent;
    cx.fillText(name, 128, 128 + cap / 2);
  }));
  return labels.get(name);
}

// Corner brackets, tick rows and small readouts around the keyboard.
export const PX = 128; // texture pixels per world unit
export const frame = (w, h) => texture(w * PX, h * PX, (cx) => {
  const W = w * PX, H = h * PX, m = 24, arm = W * 0.2, leg = H * 0.2, cut = 44;
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.lineWidth = 5;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx > 0 ? m : W - m, y = sy > 0 ? m : H - m;
    cx.beginPath();
    cx.moveTo(x + sx * arm, y);
    cx.lineTo(x + sx * cut, y);
    cx.lineTo(x, y + sy * cut);
    cx.lineTo(x, y + sy * leg);
    cx.stroke();
    cx.fillRect(x + sx * arm - 9, y - 9, 18, 18); // end nubs
    cx.fillRect(x - 7, y + sy * leg - 7, 14, 14);
    cx.globalAlpha = 0.4; // thinner inner bracket
    cx.lineWidth = 2;
    cx.strokeRect(x + sx * 34 - (sx < 0 ? 46 : 0), y + sy * 34 - (sy < 0 ? 46 : 0), 46, 46);
    cx.globalAlpha = 1;
    cx.lineWidth = 5;
  }
  cx.globalAlpha = 0.35;
  for (let x = m + arm + 60; x < W - m - arm - 40; x += 48) {
    cx.fillRect(x, m - 4, 8, 8);
    cx.fillRect(x, H - m - 4, 8, 8);
  }
  cx.globalAlpha = 0.6;
  cx.font = `34px ${MONO}`;
  cx.fillText('MP-01 // SINGLE POINTER INPUT', m + 20, m + 90);
  cx.textAlign = 'right';
  cx.fillText('37 KEYS · FREQUENCY ORDER', W - m - 20, H - m - 60);
});

function roundRect(cx, x, y, w, h, r) {
  cx.beginPath();
  cx.roundRect(x, y, w, h, r);
}

// Fits text into a width by shrinking the font.
function fitText(cx, text, x, y, maxWidth, size, family) {
  cx.font = `${size}px ${family}`;
  const w = cx.measureText(text).width;
  if (w > maxWidth) cx.font = `${Math.floor((size * maxWidth) / w)}px ${family}`;
  cx.fillText(text, x, y);
}

// Suggestion pill, like the labelled ports in a routing diagram. Empty = waiting.
export const pill = () => texture(512, 102, (cx, word = '') => {
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.globalAlpha = word ? 1 : 0.3;
  cx.lineWidth = 3;
  roundRect(cx, 4, 4, 504, 94, 10);
  cx.stroke();
  cx.beginPath(); // port notch on the left
  cx.arc(30, 51, 13, Math.PI / 2, -Math.PI / 2);
  cx.fill();
  cx.fillRect(30, 38, 8, 26);
  cx.textAlign = 'center';
  if (word) fitText(cx, word.toUpperCase(), 270, 66, 400, 40, DISPLAY);
  else { cx.font = `30px ${MONO}`; cx.fillText('- - -', 270, 62); }
});

// Holds the word being typed.
export const buffer = () => texture(420, 82, (cx, typed = '') => {
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.lineWidth = 3;
  cx.globalAlpha = 0.85;
  roundRect(cx, 3, 3, 414, 76, 8);
  cx.stroke();
  cx.fillRect(100, 14, 2, 54);
  cx.globalAlpha = 0.6;
  cx.font = `24px ${MONO}`;
  cx.fillText('BUFFER', 14, 50);
  cx.globalAlpha = 1;
  if (typed) fitText(cx, typed.toUpperCase(), 118, 54, 284, 32, DISPLAY);
  else { cx.globalAlpha = 0.4; cx.font = `24px ${MONO}`; cx.fillText('EMPTY', 118, 50); }
});

// Patch rack the wires run through: a rail with one small socket per wire.
export const rack = (w, slots) => texture(w * PX, 0.8 * PX, (cx) => {
  const W = w * PX, H = 0.8 * PX, step = (W - 0.6 * PX) / (slots - 1);
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.globalAlpha = 0.5;
  cx.fillRect(0, H / 2 - 1, W, 2);
  cx.globalAlpha = 1;
  cx.lineWidth = 2;
  for (let s = 0; s < slots; s++) {
    const x = 0.3 * PX + s * step;
    cx.fillStyle = '#050608';
    cx.fillRect(x - 9, H / 2 - 26, 18, 52);
    cx.strokeRect(x - 9, H / 2 - 26, 18, 52);
    cx.fillStyle = '#fff';
    cx.fillRect(x - 3, H / 2 - 4, 6, 8);
  }
  cx.globalAlpha = 0.6;
  cx.font = `20px ${MONO}`;
  cx.fillText('ROUTE', 4, 18);
});

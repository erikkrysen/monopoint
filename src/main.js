import * as THREE from 'three';
import { KEYS, EMPTY, press, insert, keyFor } from './layout.js';
import { softDisc, softRing, plusGrid, blurredDots, label } from './textures.js';

const BLUE = new THREE.Color('#2f8bff'), DEEP = new THREE.Color('#1456c8'), PALE = new THREE.Color('#9cd0ff');
const WHITE = new THREE.Color('#fff'), NIGHT = new THREE.Color('#070c16');
const TILT = -0.42; // radians; steeper looks better but makes the far letters hard to read
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Labels are drawn to canvas, so the font has to be there first. Falls back to sans-serif.
await Promise.race([
  document.fonts.load('124px Michroma', 'AÖ').catch(() => {}),
  new Promise((r) => setTimeout(r, 2500)),
]);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const canvas = renderer.domElement;
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Hexagonal on-screen keyboard. You can also type on your own keyboard.');
document.body.prepend(canvas);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-4, 8, 7);
scene.add(sun, new THREE.HemisphereLight(0xbfdcff, 0x0a1a3a, 1.6));

const stage = new THREE.Group();
stage.rotation.x = TILT;
scene.add(stage);

// ---------- background and foreground layers ----------
const glowMaterial = (map, color, opacity) => new THREE.MeshBasicMaterial({
  map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
function sheet(map, size, [x, y, z], color, opacity) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), glowMaterial(map, color, opacity));
  mesh.position.set(x, y, z);
  stage.add(mesh);
  return mesh;
}
sheet(plusGrid(), 62, [0, 0, -5], WHITE, 0.22);
// Tilting pushes deeper layers down the screen, so the ring is raised to stay centred on the keys.
const RING_Y = 1.1;
sheet(softRing(0.62, 0.72), 25, [0, RING_Y, -1.7], BLUE, 0.5);
const dots = [
  sheet(blurredDots(), 9, [10.5, -3.5, 5], WHITE, 0.4),
  sheet(blurredDots(), 7, [-11, 4.5, 4], PALE, 0.25),
];
dots.forEach((d) => { d.renderOrder = 10; });

const ring = new THREE.Group();
ring.position.set(0, RING_Y, -1.4);
stage.add(ring);
const SEGMENTS = 36, ARC = (Math.PI * 2) / SEGMENTS;
for (let i = 0; i < SEGMENTS; i++) {
  const width = 0.7 + Math.random() * 0.8; // uneven, like stacked blocks
  const color = i % 7 === 3 ? PALE : i % 3 === 1 ? DEEP : BLUE;
  ring.add(new THREE.Mesh(
    new THREE.RingGeometry(8.2 - width / 2, 8.2 + width / 2, 6, 1, i * ARC, ARC * 0.9),
    new THREE.MeshBasicMaterial({ color }),
  ));
  if (i % 4 === 1) ring.add(new THREE.Mesh(
    new THREE.RingGeometry(9.2, 9.26, 6, 1, i * ARC, ARC * 1.6),
    new THREE.MeshBasicMaterial({ color: WHITE }),
  ));
}

// ---------- tiles ----------
const POINT_UP = Math.PI / 6;
const hexShape = new THREE.Shape(Array.from({ length: 6 }, (_, i) =>
  new THREE.Vector2(Math.cos(POINT_UP + (i * Math.PI) / 3), Math.sin(POINT_UP + (i * Math.PI) / 3)).multiplyScalar(0.84)));
const DEPTH = 0.45, BEVEL = 0.07, TOP = DEPTH + BEVEL * 2;
const blockGeometry = new THREE.ExtrudeGeometry(hexShape, { depth: DEPTH, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 3 })
  .translate(0, 0, BEVEL);
const rimGeometry = new THREE.RingGeometry(0.79, 0.825, 6, 1, POINT_UP);
const labelGeometry = new THREE.PlaneGeometry(1.2, 1.2);
const haloGeometry = new THREE.PlaneGeometry(4.2, 4.2);
const hitGeometry = new THREE.CircleGeometry(1, 6, POINT_UP);
const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
const haloMap = softDisc();

const tiles = KEYS.map((key) => {
  const primary = key.id === 'space';
  const heat = [1, 0.75, 0.36, 0.08][key.ring]; // common letters burn brighter
  const color = primary ? new THREE.Color('#e8edf3') : NIGHT.clone().lerp(DEEP, heat);

  const group = new THREE.Group();
  const block = new THREE.Mesh(blockGeometry, new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  const rim = new THREE.Mesh(rimGeometry, new THREE.MeshBasicMaterial({ color: PALE, transparent: true, depthWrite: false }));
  rim.position.z = TOP + 0.01;
  const face = new THREE.Mesh(labelGeometry, new THREE.MeshBasicMaterial({ color: primary ? 0x06101f : 0xffffff, transparent: true, depthWrite: false }));
  face.position.z = TOP + 0.02;
  const halo = new THREE.Mesh(haloGeometry, glowMaterial(haloMap, BLUE, 0));
  halo.position.z = -0.1;
  group.add(halo, block, rim, face);

  const rest = (3 - key.ring) * 0.28; // shallow dome: the centre sits closest
  group.position.set(key.x, key.y, rest);

  // The hit area doesn't move with the tile, so lifting never makes the hover flicker.
  const hit = new THREE.Mesh(hitGeometry, hitMaterial);
  hit.position.set(key.x, key.y, rest + TOP);

  const tile = { key, group, block, rim, face, halo, rest, heat, color, lift: 0, flash: 0 };
  hit.userData.tile = tile;
  tile.hit = hit;
  stage.add(group, hit);
  return tile;
});
const hits = tiles.map((t) => t.hit);
const tileFor = new Map(tiles.map((t) => [t.key, t]));

// ---------- typing ----------
const output = document.getElementById('output'), text = document.getElementById('text');
let state = EMPTY, hovered = null, waves = [];

function apply(next) {
  state = next;
  text.textContent = state.text;
  output.scrollTop = output.scrollHeight;
  for (const { key, face } of tiles) {
    const name = key.id === 'layer' ? (state.symbols ? 'ABC' : '123')
      : !key.symbol ? key.id
        : state.symbols ? key.symbol : key.id.toUpperCase();
    face.material.map = label(name);
  }
}

function light(key) {
  const tile = tileFor.get(key);
  if (!tile) return;
  tile.flash = 1;
  if (!calm.matches) waves.push({ x: key.x, y: key.y, age: 0 });
}

function pressTile(tile) {
  light(tile.key);
  apply(press(state, tile.key));
}

// ---------- pointer: anything that can aim a ray can type ----------
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), lean = new THREE.Vector2();
const pick = () => raycaster.intersectObjects(hits, false)[0]?.object.userData.tile ?? null;

function aim(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  if (e.pointerType === 'mouse' && !calm.matches) lean.copy(ndc);
  raycaster.setFromCamera(ndc, camera);
  hovered = pick();
  canvas.style.cursor = hovered ? 'pointer' : '';
}
canvas.addEventListener('pointermove', aim);
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  aim(e);
  if (hovered) pressTile(hovered);
});
const release = () => { hovered = null; };
canvas.addEventListener('pointerleave', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') release(); });

// ---------- physical keyboard ----------
const NAMED = { ' ': 'space', Enter: 'enter', Backspace: 'delete' };
addEventListener('keydown', (e) => {
  const altGr = e.getModifierState('AltGraph'); // needed for @ and $ on Nordic keyboards
  if (e.isComposing || ((e.ctrlKey || e.metaKey || e.altKey) && !altGr)) return;
  if (NAMED[e.key]) pressTile(tiles.find((t) => t.key.id === NAMED[e.key]));
  else if ([...e.key].length === 1) { light(keyFor(e.key)); apply(insert(state, e.key)); }
  else return;
  e.preventDefault(); // space would scroll, / and ' open quick find in Firefox
});

// ---------- layout ----------
function resize() {
  const w = innerWidth, h = innerHeight, below = output.offsetHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // Fit the ring into the space above the text. On narrow screens only the keys fit, and the ring runs off the sides.
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const byHeight = (18.2 * h) / (h - below) / (2 * tan), byWidth = 13.8 / (2 * tan * camera.aspect);
  camera.position.z = Math.max(byHeight, byWidth);
  camera.setViewOffset(w, h, 0, below / 2, w, h); // also updates the projection
}
addEventListener('resize', resize);

// ---------- animation ----------
const timer = new THREE.Timer();
const tint = new THREE.Color();
function frame(now) {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  const damp = THREE.MathUtils.damp;

  if (!calm.matches) ring.rotation.z += dt * 0.05;
  stage.rotation.x = damp(stage.rotation.x, TILT - lean.y * 0.05, 5, dt);
  stage.rotation.y = damp(stage.rotation.y, lean.x * 0.07, 5, dt);

  for (const w of waves) w.age += dt;
  waves = waves.filter((w) => w.age < 1);

  for (const t of tiles) {
    const active = t === hovered || (t.key.id === 'shift' && state.shift) || (t.key.id === 'layer' && state.symbols);
    t.lift = damp(t.lift, active ? 1 : 0, 16, dt);
    t.flash = damp(t.flash, 0, 7, dt);
    let wave = 0;
    for (const w of waves) {
      const gap = Math.hypot(t.key.x - w.x, t.key.y - w.y) - w.age * 15;
      wave += Math.exp(-gap * gap * 0.5) * Math.exp(-w.age * 4);
    }
    wave = Math.min(wave, 1); // fast typing stacks waves
    t.group.position.z = t.rest + t.lift * 0.45 - t.flash * 0.55 + wave * 0.3;
    tint.copy(t.color);
    if (t.key.id !== 'space') tint.lerp(BLUE, Math.min(1, t.lift * 0.85 + wave * 0.5));
    t.block.material.color.copy(tint).lerp(WHITE, t.flash * 0.6);
    t.rim.material.opacity = Math.min(1, 0.3 + t.heat * 0.4 + t.lift + wave);
    t.halo.material.opacity = Math.min(0.8, t.heat * 0.25 + t.lift * 0.7 + t.flash * 0.6 + wave * 0.2);
  }
  renderer.render(scene, camera);
}

apply(EMPTY);
resize();
renderer.setAnimationLoop(frame);

// Lets a browser test find tiles on screen. Removed from production builds.
if (import.meta.env.DEV) window.tileAt = (id) => {
  const p = tiles.find((t) => t.key.id === id).hit.getWorldPosition(new THREE.Vector3()).project(camera);
  return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
};

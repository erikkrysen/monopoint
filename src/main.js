import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { KEYS, EMPTY, press, insert, keyFor } from './layout.js';
import { softDisc, label, frame } from './textures.js';
import { suggest, complete, currentWord } from './suggest.js';
import { createRouting } from './routing.js';

const ACCENT = new THREE.Color('#2f8bff'), WHITE = new THREE.Color('#fff');
const TILT = -0.5; // radians; steeper looks better but makes the far letters hard to read
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Labels are drawn to canvas, so the fonts have to be there first. Falls back after 2.5 s.
await Promise.race([
  Promise.all([document.fonts.load('112px Michroma', 'AÖ0'), document.fonts.load('34px "Share Tech Mono"', 'A')]).catch(() => {}),
  new Promise((r) => setTimeout(r, 2500)),
]);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
const canvas = renderer.domElement;
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Hexagonal on-screen keyboard. You can also type on your own keyboard.');
document.body.prepend(canvas);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030303');
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

const stage = new THREE.Group();
stage.rotation.x = TILT;
scene.add(stage);

const flat = (map, color, opacity = 1, additive = false) => new THREE.MeshBasicMaterial({
  map, color, opacity, transparent: true, depthWrite: false,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
});
function plane(w, h, material, [x, y, z]) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  stage.add(mesh);
  return mesh;
}

// ---------- background: fine grid, fading out from the centre ----------
plane(90, 90, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vP;
    float grid(float s) { vec2 g = abs(fract(vP / s - 0.5) - 0.5) / fwidth(vP / s); return 1.0 - min(min(g.x, g.y), 1.0); }
    void main() {
      float a = grid(1.0) * 0.03 + grid(5.0) * 0.07;
      gl_FragColor = vec4(vec3(1.0), a * (1.0 - smoothstep(6.0, 30.0, length(vP))));
    }`,
}), [0, 0, -1.6]);

// ---------- HUD frame ----------
const FRAME_W = 15.4, FRAME_H = 13.6, FRAME_Y = 1.9; // the camera centres a bit higher, for the suggestions
plane(FRAME_W, FRAME_H, flat(frame(FRAME_W, FRAME_H), WHITE, 0.75), [0, 0, -0.05]);

// ---------- dust: fine specks plus a few big out-of-focus ones near the camera ----------
const dust = new THREE.Group();
stage.add(dust);
for (const [n, size, opacity, zMin, zMax] of [[320, 0.07, 0.6, -1.5, 4], [16, 1.1, 0.07, 5, 9]]) {
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 26, zMin + Math.random() * (zMax - zMin)], i * 3);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
  dust.add(new THREE.Points(g, new THREE.PointsMaterial({
    size, map: softDisc(), opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
}

// ---------- tiles: flat stacked plates with a dot-matrix fill ----------
const POINT_UP = Math.PI / 6;
const hex = (r) => new THREE.Shape(Array.from({ length: 6 }, (_, i) =>
  new THREE.Vector2(Math.cos(POINT_UP + (i * Math.PI) / 3) * r, Math.sin(POINT_UP + (i * Math.PI) / 3) * r)));
const fillGeometry = new THREE.ShapeGeometry(hex(0.84));
const edgeGeometry = new THREE.RingGeometry(0.82, 0.86, 6, 1, POINT_UP);
const innerGeometry = new THREE.RingGeometry(0.72, 0.73, 6, 1, POINT_UP);
const labelGeometry = new THREE.PlaneGeometry(1.1, 1.1);
const hitGeometry = new THREE.CircleGeometry(1, 6, POINT_UP);
const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

const dotMatrix = /* glsl */ `
  uniform float uTime, uHover, uFlash, uWave, uHeat, uSeed, uMotion;
  uniform vec3 uBase, uHot;
  varying vec2 vP;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 g = vP / 0.07, cell = floor(g), f = fract(g) - 0.5;
    float px = step(max(abs(f.x), abs(f.y)), 0.3);
    float r = hash(cell + uSeed);
    float flicker = step(0.35, hash(cell + uSeed + floor(uTime * 8.0 + r * 20.0) * uMotion));
    float idle = step(0.55, r) * (0.03 + uHeat * 0.08);
    float lit = clamp(uHover + uWave * 0.6, 0.0, 1.0) * (0.25 + 0.75 * flicker);
    vec3 c = uBase + px * (vec3(idle) + uHot * lit * 1.4);
    gl_FragColor = vec4(mix(c, vec3(1.0), uFlash * 0.3), 0.94);
  }`;

const tiles = KEYS.map((key) => {
  const primary = key.id === 'space';
  const heat = [1, 0.75, 0.4, 0.12][key.ring]; // common letters sit brighter
  const fill = new THREE.Mesh(fillGeometry, new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 }, uHover: { value: 0 }, uFlash: { value: 0 }, uWave: { value: 0 }, uMotion: { value: 1 },
      uHeat: { value: heat }, uSeed: { value: Math.random() * 100 },
      uBase: { value: primary ? new THREE.Color(0.3, 0.3, 0.31) : new THREE.Color(0.012, 0.012, 0.016) },
      uHot: { value: ACCENT },
    },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: dotMatrix,
  }));
  const edge = new THREE.Mesh(edgeGeometry, flat(null, WHITE));
  const inner = new THREE.Mesh(innerGeometry, flat(null, WHITE, 0.25));
  const face = new THREE.Mesh(labelGeometry, flat(null, primary ? new THREE.Color(0.02, 0.02, 0.02) : key.id === 'delete' ? ACCENT : WHITE));
  edge.position.z = inner.position.z = 0.01;
  face.position.z = 0.02;

  const plate = new THREE.Group(); // lifts off its base when active
  plate.add(fill, edge, inner, face);
  const base = new THREE.Mesh(edgeGeometry, flat(null, WHITE, 0.12)); // stays behind: the stacked-layer look
  const root = new THREE.Group();
  root.position.set(key.x, key.y, 0);
  root.add(base, plate);

  // The hit area doesn't move with the plate, so lifting never makes the hover flicker.
  const hit = new THREE.Mesh(hitGeometry, hitMaterial);
  hit.position.set(key.x, key.y, 0);

  const tile = { key, plate, fill, edge, face, heat, primary, lift: 0, flash: 0, wave: 0 };
  hit.userData.tile = tile;
  tile.hit = hit;
  stage.add(root, hit);
  return tile;
});
const routing = createRouting(stage, { accent: ACCENT, flat, hitMaterial });
const hits = [...tiles.map((t) => t.hit), ...routing.hits];
const tileFor = new Map(tiles.map((t) => [t.key, t]));

// ---------- post-processing: bloom, then grain, colour fringing and vignette ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.0, 0.6, 0.55);
composer.addPass(bloom);
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5, off = d * length(d) * 0.008;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      c *= 1.0 - smoothstep(0.35, 0.95, length(d * vec2(uRes.x / uRes.y, 1.0)) * 0.9);
      c += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * (0.012 + dot(c, vec3(0.08))); // grain, stronger in the light
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(finish);
composer.addPass(new OutputPass());

// ---------- typing ----------
const output = document.getElementById('output'), text = document.getElementById('text');
const hints = document.getElementById('hints');
let state = EMPTY, hovered = null, waves = [], words = [];

function apply(next) {
  state = next;
  text.textContent = state.text;
  output.scrollTop = output.scrollHeight;
  words = suggest(state.text);
  routing.set(words, currentWord(state.text));
  hints.textContent = words.length ? `Suggestions: ${words.join(', ')}. Press Tab for the first.` : '';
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
  if (!tile.key) { routing.send(tile); apply(complete(state, tile.word)); return; } // a suggestion pill
  light(tile.key);
  apply(press(state, tile.key));
}

// ---------- pointer: anything that can aim a ray can type ----------
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), lean = new THREE.Vector2();
// Empty suggestion pills can't be picked.
const pick = () => raycaster.intersectObjects(hits, false).find((i) => i.object.userData.tile.word !== '')?.object.userData.tile ?? null;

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
  if (e.key === 'Tab') { if (!words.length) return; pressTile(routing.hits[0].userData.tile); }
  else if (NAMED[e.key]) pressTile(tiles.find((t) => t.key.id === NAMED[e.key]));
  else if ([...e.key].length === 1) { light(keyFor(e.key)); apply(insert(state, e.key)); }
  else return;
  e.preventDefault(); // space would scroll, / and ' open quick find in Firefox
});

// ---------- layout ----------
function resize() {
  const w = innerWidth, h = innerHeight, below = output.offsetHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  finish.uniforms.uRes.value.set(w * ratio, h * ratio);
  camera.aspect = w / h;
  // Fit the frame into the space above the text. On narrow screens only the keys fit.
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const byHeight = (17.8 * h) / (h - below) / (2 * tan), byWidth = 13.4 / (2 * tan * camera.aspect);
  camera.position.set(0, FRAME_Y, Math.max(byHeight, byWidth));
  camera.setViewOffset(w, h, 0, below / 2, w, h); // also updates the projection
}
addEventListener('resize', resize);

// ---------- animation ----------
const timer = new THREE.Timer();
function frameLoop(now) {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05), time = timer.getElapsed();
  const damp = THREE.MathUtils.damp, motion = calm.matches ? 0 : 1;

  stage.rotation.x = damp(stage.rotation.x, TILT - lean.y * 0.05, 5, dt);
  stage.rotation.y = damp(stage.rotation.y, lean.x * 0.07, 5, dt);
  dust.position.y = ((time * 0.15 * motion) % 4) - 2;
  finish.uniforms.uTime.value = time;

  for (const w of waves) w.age += dt;
  waves = waves.filter((w) => w.age < 1);

  routing.animate(dt, hovered, motion);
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
    t.plate.position.z = t.lift * 0.4 + wave * 0.15 - t.flash * 0.1;
    const glow = Math.min(1, t.lift + t.flash * 0.6 + wave * 0.5);
    const u = t.fill.material.uniforms;
    u.uTime.value = time;
    u.uMotion.value = motion;
    u.uHover.value = t.lift;
    u.uFlash.value = t.flash;
    u.uWave.value = wave;
    t.edge.material.color.setScalar(0.22 + t.heat * 0.3).lerp(ACCENT, glow).multiplyScalar(1 + glow * 0.8);
    if (!t.primary && t.key.id !== 'delete') t.face.material.color.setScalar(0.5 + t.heat * 0.4 + t.lift * 0.8);
  }
  composer.render();
}

apply(EMPTY);
resize();
renderer.setAnimationLoop(frameLoop);

// Lets a browser test find tiles on screen. Removed from production builds.
if (import.meta.env.DEV) window.tileAt = (id) => {
  const p = (typeof id === 'number' ? routing.hits[id] : tiles.find((t) => t.key.id === id).hit).getWorldPosition(new THREE.Vector3()).project(camera);
  return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
};

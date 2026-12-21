// Word suggestions drawn as a routing diagram: the word being typed sits in a
// buffer, and bundles of wires cross through a patch rack to the suggestion pills.
import * as THREE from 'three';
import { buffer, pill, rack } from './textures.js';

const BUFFER_Y = 7.35, RACK_Y = 8.4, PILL_Y = 9.65;
const HINGE_Y = 6.9, STAND = 0.42; // the diagram stands up along the keyboard's back edge
const PILL_W = 3.9, PILL_H = 0.78, PILL_X = [-4.15, 0, 4.15];
const WIRES = 5, SLOTS = PILL_X.length * WIRES, RACK_W = 11.2;

const wireShader = {
  vertexShader: 'attribute float aT; varying float vT; void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform vec3 uColor; uniform float uBase, uGlow, uPulse; varying float vT;
    void main() {
      float pulse = exp(-pow((vT - uPulse) * 9.0, 2.0));
      gl_FragColor = vec4(uColor * (uBase + uGlow * (0.6 + pulse * 2.0)), 1.0);
    }`,
};

function curve(points, [x0, y0], [x1, y1], steps) {
  const c = new THREE.CubicBezierCurve(
    new THREE.Vector2(x0, y0), new THREE.Vector2(x0, y0 + 0.45),
    new THREE.Vector2(x1, y1 - 0.4), new THREE.Vector2(x1, y1));
  points.push(...c.getPoints(steps).slice(points.length ? 1 : 0));
}

export function createRouting(stage, { accent, flat, hitMaterial }) {
  const hinge = new THREE.Group();
  hinge.position.y = HINGE_Y;
  hinge.rotation.x = STAND;
  stage.add(hinge);
  const group = new THREE.Group();
  group.position.y = -HINGE_Y;
  hinge.add(group);
  const plane = (w, h, material, y, z = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(0, y, z);
    group.add(m);
    return m;
  };

  const slotX = (s) => -RACK_W / 2 + 0.3 + (s / (SLOTS - 1)) * (RACK_W - 0.6);
  plane(RACK_W, 0.8, flat(rack(RACK_W, SLOTS), null, 0.8), RACK_Y, 0.01);

  const bufferTexture = buffer();
  plane(3.2, 0.62, flat(bufferTexture, null), BUFFER_Y, 0.02);

  const pills = PILL_X.map((x, i) => {
    const texture = pill();
    const plate = new THREE.Group();
    plate.position.set(x, PILL_Y, 0);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(PILL_W - 0.06, PILL_H - 0.06), new THREE.MeshBasicMaterial({ color: 0x050608 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(PILL_W, PILL_H), flat(texture, null));
    face.position.z = 0.01;
    plate.add(back, face);
    group.add(plate);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(PILL_W, PILL_H + 0.2), hitMaterial);
    hit.position.set(x, PILL_Y, 0);
    group.add(hit);

    const wires = [];
    for (let j = 0; j < WIRES; j++) {
      const n = i * WIRES + j;
      const slot = (n * 4 + 2) % SLOTS; // scrambled, so the bundles cross in the rack
      const points = [];
      curve(points, [-1.3 + (n / (SLOTS - 1)) * 2.6, BUFFER_Y + 0.31], [slotX(slot), RACK_Y], 24);
      curve(points, [slotX(slot), RACK_Y], [x - 1.4 + (j / (WIRES - 1)) * 2.8, PILL_Y - PILL_H / 2], 24);
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
        .setAttribute('aT', new THREE.BufferAttribute(Float32Array.from(points, (_, k) => k / (points.length - 1)), 1));
      const material = new THREE.ShaderMaterial({
        ...wireShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color() }, uBase: { value: 0 }, uGlow: { value: 0 }, uPulse: { value: -1 } },
      });
      group.add(new THREE.Line(geometry, material));
      wires.push(material);
    }

    const target = { word: '', plate, face, texture, wires, hit, lift: 0, pulse: 2, strength: 0 };
    hit.userData.tile = target;
    return target;
  });

  return {
    hits: pills.map((p) => p.hit),

    set(words, typed) {
      bufferTexture.redraw(typed);
      pills.forEach((p, i) => {
        const word = words[i] ?? '';
        if (word === p.word) return;
        p.word = word;
        p.texture.redraw(word);
        if (word && p.strength < 0.6) { p.pulse = 0; p.strength = 0.6; } // new suggestion: a quick pulse up the wires
      });
    },

    send(p) { p.pulse = 0; p.strength = 1.4; },

    animate(dt, hovered, motion) {
      for (const p of pills) {
        const on = p === hovered && !!p.word;
        p.lift = THREE.MathUtils.damp(p.lift, on ? 1 : 0, 16, dt);
        if (on && p.pulse > 1.3) { p.pulse = 0; p.strength = Math.max(p.strength, 0.8); } // keep pulsing while aimed at
        p.pulse = motion ? p.pulse + dt * 1.6 : 2;
        if (p.pulse > 1.3) p.strength = 0;
        p.plate.position.z = p.lift * 0.35;
        p.face.material.color.copy(accent).lerp(new THREE.Color(1, 1, 1), 1 - p.lift).multiplyScalar(1 + p.lift * 0.7);
        for (const w of p.wires) {
          w.uniforms.uColor.value.setScalar(1).lerp(accent, Math.min(1, p.lift + p.strength));
          w.uniforms.uBase.value = p.word ? 0.22 : 0.08;
          w.uniforms.uGlow.value = Math.max(p.lift * 0.5, p.strength);
          w.uniforms.uPulse.value = p.pulse;
        }
      }
    },
  };
}

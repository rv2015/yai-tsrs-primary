import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { rng } from '../../shared/market.js';
import { asphalt, canvasTexture, makeCar, makeTrees, mergeQuads, noiseField, normalFrom, Stage, surface } from './stage.js';

const LANE = 3.6; const HALF = 6.4; const GAP = 170; const FIRST = 190;

// The road is a gentle coastal curve, described by distance d.
const cx = (d) => 42 * Math.sin(d / 270) + 24 * Math.sin(d / 145 + 1);
const cy = (d) => 10 + 2.2 * Math.sin(d / 210);
function frame(d) {
  const e = 0.5;
  const f = new THREE.Vector3(cx(d + e) - cx(d - e), cy(d + e) - cy(d - e), -2 * e).normalize();
  const side = new THREE.Vector3(-f.z, 0, f.x).normalize(); // points right, to the sea
  return { p: new THREE.Vector3(cx(d), cy(d), -d), f, side };
}
const at = (d, lateral, up = 0) => { const { p, side } = frame(d); return p.addScaledVector(side, lateral).setY(p.y + up); };

const hillField = noiseField(256, 5, 6, 77);
const hill = (x, z) => {
  const u = (((x / 420) % 1) + 1) % 1 * 256; const v = (((z / 420) % 1) + 1) % 1 * 256;
  const x0 = u | 0; const y0 = v | 0; const a = u - x0; const b = v - y0; const g = (i, j) => hillField[(j % 256) * 256 + (i % 256)];
  return (g(x0, y0) * (1 - a) + g(x0 + 1, y0) * a) * (1 - b) + (g(x0, y0 + 1) * (1 - a) + g(x0 + 1, y0 + 1) * a) * b;
};
// Ground height for a sideways distance from the road. Left rises into hills, right falls to the sea.
function ground(d, l) {
  const p = at(d, l); const n = hill(p.x, p.z);
  if (Math.abs(l) <= HALF + 1.6) return p.y - 0.06;
  if (l < 0) { const t = -l - HALF - 1.6; const k = Math.min(1, t / 26); const big = hill(p.x * 0.3, p.z * 0.3); return p.y - 0.06 + k * (n - 0.38) * 9 + Math.max(0, t - 12) ** 1.08 * (0.12 + Math.max(0, big - 0.3) * 0.95); }
  const t = l - HALF - 1.6;
  return p.y - 0.06 - Math.min(18, t ** 1.25 * 0.42) + Math.min(1, t / 8) * (n - 0.5) * 7;
}

function strip(from, to, step, laterals, height, uvScale) {
  const pos = []; const uv = []; const idx = []; const w = laterals.length;
  let row = 0;
  for (let d = from; d <= to; d += step, row++) laterals.forEach((l, i) => {
    const p = at(d, l); pos.push(p.x, height(d, l), p.z); uv.push(l / uvScale, d / uvScale);
    if (row && i) { const a = row * w + i; idx.push(a - w - 1, a - w, a, a - w - 1, a, a - 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const wrapText = (c, text, width) => {
  const lines = ['']; 
  for (const w of text.split(' ')) { const t = `${lines.at(-1)} ${w}`.trim(); if (c.measureText(t).width > width && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; }
  return lines;
};

export class DriveGame {
  constructor(canvas, decisions, { onGate, onProgress, onEnd }) {
    Object.assign(this, { decisions, onGate, onProgress, onEnd });
    const s = (this.stage = new Stage(canvas, { fov: 55, far: 5000, elevation: 16, azimuth: 58, shadow: 75, fog: 0.0007 }));
    const { scene } = s; const r = rng(5);
    s.renderer.toneMappingExposure = 0.42; s.scene.fog.color.set(0xa9bcc6);
    // Lift the picture so the car stays visible above the question panel.
    s.onResize = (w, h) => s.camera.setViewOffset(w, h, 0, h * (w > 820 ? 0.15 : 0.2), w, h);
    s.resize();
    this.length = FIRST + GAP * decisions.length + 60;
    const end = this.length + 420; const start = -60;
    const mesh = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = Boolean(cast); scene.add(o); return o; };

    mesh(strip(start, end, 4, [-HALF, -LANE / 2, LANE / 2, HALF], (d) => cy(d), 7), asphalt());

    const gf = noiseField(512, 8, 6, 31); const ff = noiseField(512, 48, 3, 12);
    const land = new THREE.MeshStandardMaterial({ map: surface(512, gf, [74, 78, 40], [142, 128, 78], 34), normalMap: normalFrom(ff, 512, 2), roughness: 1, vertexColors: true, envMapIntensity: 0.5 });
    const lat = [-300, -240, -190, -150, -120, -96, -78, -64, -53, -44, -37, -31, -26, -22, -18, -15, -12.5, -10.5, -9, -8, -HALF + 0.1];
    const right = [HALF - 0.1, 8, 9, 10.5, 12.5, 15, 18, 22, 27, 34, 45, 60];
    for (const l of [lat, right]) {
      const g = strip(start, end, 5, l, ground, 9);
      const n = g.attributes.normal; const p = g.attributes.position; const col = []; const c = new THREE.Color();
      const rock = new THREE.Color(1.15, 1.05, 0.98); const green = new THREE.Color(0.82, 1.0, 0.72); const sand = new THREE.Color(1.75, 1.6, 1.5);
      for (let i = 0; i < n.count; i++) {
        c.copy(green).lerp(rock, THREE.MathUtils.smoothstep(1 - n.getY(i), 0.12, 0.45)).lerp(sand, 1 - THREE.MathUtils.smoothstep(p.getY(i), 0.4, 2.4));
        col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      mesh(g, land, true);
    }

    // Painted lines
    const paint = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.75 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a21a, roughness: 0.75 });
    const flat = (d0, d1, l, w) => { const q = []; for (const d of [d0, (d0 + d1) / 2, d1]) for (const e of [-w, w]) { const v = at(d, l + e, 0.025); q.push(v.x, v.y, v.z); } return q; };
    const lines = (segs, mat) => { const pos = []; const idx = []; segs.forEach((q, i) => { pos.push(...q); const k = i * 6; idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 5, k + 2, k + 5, k + 4); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, mat); };
    const dash = []; const edge = []; const edgeL = [];
    for (let d = start; d < end - 10; d += 9) { dash.push(flat(d, d + 3.4, -LANE / 2, 0.07), flat(d, d + 3.4, LANE / 2, 0.07)); edge.push(flat(d, d + 9, HALF - 0.6, 0.07)); edgeL.push(flat(d, d + 9, -HALF + 0.6, 0.07)); }
    lines([...dash, ...edge], paint); lines(edgeL, yellow);

    // Guard rail on the sea side
    const steel = new THREE.MeshStandardMaterial({ color: 0xb4babd, metalness: 0.85, roughness: 0.38 });
    const rail = []; const ri = []; const prof = [[0, 0.5], [0.07, 0.57], [0, 0.65], [0.07, 0.73], [0, 0.8]]; let n = 0;
    for (let d = start; d < end; d += 4, n++) prof.forEach(([o, h], i) => { const v = at(d, HALF + 0.55 - o, h); rail.push(v.x, v.y, v.z); if (n && i) { const a = n * 5 + i; ri.push(a - 6, a - 5, a, a - 6, a, a - 1); } });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rail, 3)); rg.setIndex(ri); rg.computeVertexNormals();
    const rm = steel.clone(); rm.side = THREE.DoubleSide; mesh(rg, rm, true);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.95, 0.14), steel, Math.floor((end - start) / 4)); const m4 = new THREE.Matrix4();
    for (let i = 0; i < posts.count; i++) { const v = at(start + i * 4, HALF + 0.65, 0.33); posts.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z)); }
    posts.castShadow = true; scene.add(posts);

    // Trees, rocks and roadside grass
    const trees = [];
    for (let i = 0; i < 620; i++) { const d = start + r() * (end - start); const l = -(13 + r() ** 1.6 * 150); const p = at(d, l); if (hill(p.x * 2.3, p.z * 2.3) < 0.47 && l > -90) continue; trees.push({ x: p.x, y: ground(d, l), z: p.z, s: 1.7 + r() * 2 }); }
    scene.add(makeTrees(trees, 9));
    const rockG = new THREE.IcosahedronGeometry(1, 2); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + hill(p.getX(i) * 90, p.getY(i) * 90 + p.getZ(i) * 60) * 0.55; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } rockG.computeVertexNormals(); }
    const rocks = new THREE.InstancedMesh(rockG, new THREE.MeshStandardMaterial({ color: 0x8c8376, roughness: 1, normalMap: land.normalMap }), 260); const e = new THREE.Euler(); const qt = new THREE.Quaternion();
    for (let i = 0; i < 260; i++) { const d = start + r() * (end - start); const l = r() < 0.6 ? 14 + r() * 24 : -(10 + r() * 40); const p = at(d, l); const k = 0.4 + r() ** 3 * 3; qt.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)); m4.compose(p.setY(ground(d, l)), qt, new THREE.Vector3(k, k, k)); rocks.setMatrixAt(i, m4); }
    rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

    const blade = canvasTexture(128, 128, (c) => { for (let i = 0; i < 70; i++) { const x = 8 + r() * 112; const g = 95 + r() * 70; c.strokeStyle = `rgb(${g * 0.95},${g},${g * 0.45})`; c.lineWidth = 1.5 + r() * 2; c.beginPath(); c.moveTo(x, 128); c.quadraticCurveTo(x, 70, x + (r() - 0.5) * 44, 14 + r() * 60); c.stroke(); } }, { repeat: false });
    const up = new THREE.Vector3(0, 1, 0);
    const tuft = mergeQuads([0, 1, 2].map((i) => ({ c: new THREE.Vector3(0, 0.42, 0), u: new THREE.Vector3(Math.cos(i * 1.05), 0, Math.sin(i * 1.05)).multiplyScalar(0.55), v: new THREE.Vector3(0, 0.45, 0), n: up })));
    const grass = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ map: blade, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.5 }), 16000);
    for (let i = 0; i < 16000; i++) { const d = start + r() * (end - start); const l = r() < 0.72 ? -(7.4 + r() ** 1.5 * 24) : 7.6 + r() * 6; const p = at(d, l); const k = 0.32 + r() * 0.5; m4.compose(p.setY(ground(d, l) - 0.05), qt.setFromAxisAngle(up, r() * 6), new THREE.Vector3(k, k, k)); grass.setMatrixAt(i, m4); }
    grass.receiveShadow = true; scene.add(grass);

    // Sea
    const wf = noiseField(256, 6, 5, 3);
    const waterNormals = normalFrom(wf, 256, 5);
    this.water = new Water(new THREE.PlaneGeometry(9000, 9000), { textureWidth: 512, textureHeight: 512, waterNormals, sunDirection: s.sunDir.clone(), sunColor: 0xffd9a0, waterColor: 0x04242e, distortionScale: 2.6, fog: true });
    this.water.rotation.x = -Math.PI / 2; this.water.material.uniforms.size.value = 1.2;
    scene.add(this.water);
    const mirror = this.water.onBeforeRender; let skip = 0;
    this.water.onBeforeRender = (...a) => { if (!(skip++ % (s.low ? 12 : 2))) mirror.apply(this.water, a); };

    decisions.forEach((q, i) => this.gate(FIRST + i * GAP, q.options, steel, mesh));

    this.car = makeCar(0xf3af00); scene.add(this.car);
    this.d = 0; this.lane = 1; this.lat = 0; this.speed = 0; this.next = 0; this.phase = 'ready'; this.camPos = null;
    s.start((dt, t) => this.update(dt, t));
  }

  gate(d, options, steel, mesh) {
    const { p, side, f } = frame(d); const turn = Math.atan2(-f.x, -f.z);
    for (const s of [-1, 1]) { const v = p.clone().addScaledVector(side, s * (HALF + 1.1)); const o = mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.6, 14), steel, true); o.position.set(v.x, v.y + 4.1, v.z); }
    for (const y of [7.1, 8]) { const bar = mesh(new THREE.CylinderGeometry(0.08, 0.08, HALF * 2 + 2.2, 10).rotateZ(Math.PI / 2), steel, true); bar.position.set(p.x, p.y + y, p.z); bar.rotation.y = turn; }
    options.forEach((o, i) => {
      const tex = canvasTexture(768, 512, (c, w, h) => {
        c.fillStyle = '#f4f7f8'; c.beginPath(); c.roundRect(0, 0, w, h, 36); c.fill();
        c.fillStyle = '#14607c'; c.beginPath(); c.roundRect(12, 12, w - 24, h - 24, 28); c.fill();
        c.fillStyle = '#f3af00'; c.beginPath(); c.arc(w / 2, 92, 54, 0, 7); c.fill();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#201600'; c.font = '800 70px "Mulish Variable", sans-serif'; c.fillText(String(i + 1), w / 2, 97);
        c.fillStyle = '#fff'; c.font = '800 84px "Mulish Variable", sans-serif';
        const lines = wrapText(c, o.label, w - 90);
        lines.forEach((l, k) => c.fillText(l, w / 2, 306 + (k - (lines.length - 1) / 2) * 94, w - 60));
      }, { repeat: false });
      const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 });
      const v = p.clone().addScaledVector(side, (i - 1) * LANE);
      const b = mesh(new THREE.BoxGeometry(3.35, 2.25, 0.1), [steel, steel, steel, steel, face, steel], true);
      b.position.set(v.x, p.y + 6.7, v.z); b.rotation.y = turn; b.translateZ(0.16);
    });
  }

  go() { this.phase = 'drive'; }
  steer(lane) { if (this.phase === 'drive') this.lane = Math.max(0, Math.min(2, lane)); }

  update(dt, t) {
    const gateAt = FIRST + this.next * GAP; const left = gateAt - this.d;
    const goal = this.paused ? 0 : { ready: 0, drive: left < 75 && this.next < this.decisions.length ? 8.5 : 22, explain: 2.5, end: 0 }[this.phase];
    this.speed += (goal - this.speed) * Math.min(1, dt * (goal < this.speed ? 1.7 : 1.1));
    // Never coast into the next question while the player is still reading.
    const cap = this.phase === 'explain' ? FIRST + (this.next - 1) * GAP + 70 : Infinity;
    const move = Math.min(this.speed * dt, Math.max(0, cap - this.d));
    this.d += move;
    const before = this.lat;
    this.lat += ((this.lane - 1) * LANE - this.lat) * Math.min(1, dt * 3.4);
    const slide = dt ? (this.lat - before) / dt : 0;

    const { p, f, side } = frame(this.d);
    p.addScaledVector(side, this.lat); p.y += 0.03;
    this.car.position.copy(p);
    this.car.rotation.set(Math.asin(f.y), Math.atan2(-f.x, -f.z) - slide * 0.022, slide * 0.007, 'YXZ');
    for (const w of this.car.wheels) w.rotation.x -= move / 0.36;

    const narrow = this.stage.camera.aspect < 0.8;
    const back = (narrow ? 10.5 : 7.6) + this.speed * 0.05;
    const want = at(this.d - back, this.lat * 0.75, narrow ? 3.6 : 2.7);
    if (!this.camPos) this.camPos = want.clone();
    this.camPos.lerp(want, 1 - Math.exp(-dt * 9)); 
    // Stay a fixed distance behind even when frames are slow.
    this.camPos.z = want.z;
    this.stage.camera.position.copy(this.camPos);
    this.stage.camera.lookAt(at(this.d + 16, this.lat * 0.5, narrow ? 2.2 : 2.5));
    this.stage.aimSun(at(this.d + 30, 0));
    this.water.material.uniforms.time.value = t * 0.55;
    this.water.position.x = p.x; this.water.position.z = p.z;

    if (this.phase === 'drive' && this.next < this.decisions.length) {
      this.onProgress?.(Math.max(0, left));
      if (left <= 0) { const i = this.next++; this.phase = 'explain'; this.onGate(i, this.lane); }
    }
    if (this.phase === 'drive' && this.next >= this.decisions.length && this.d > this.length) { this.phase = 'end'; this.onEnd?.(); }
  }
  dispose() { this.stage.dispose(); }
}

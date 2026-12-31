import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SLOTS } from '../../shared/exchange.js';
import { rng } from '../../shared/market.js';
import { asphalt, canvasTexture, makeTrees, noiseField, normalFrom, Stage, surface } from './stage.js';

const P = 58; // block + road
const B = 44; // block
const centre = (i) => (i - 0.5) * P;

export function facade(kind, seed) {
  const N = 8; const S = 512; const c = S / N;
  const r = rng(seed);
  const cells = Array.from({ length: N * N }, () => [r(), r()]);
  const paint = (fn) => (g) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(g, x * c, y * c, cells[y * N + x]); };
  const st = {
    glass: { wall: '#5d6a70', win: (v) => `hsl(${198 + v * 12},24%,${17 + v * 10}%)`, m: [2, 3], metal: 0.5 },
    stone: { wall: '#b9ac98', win: (v) => `hsl(205,16%,${12 + v * 12}%)`, m: [15, 13], metal: 0 },
    brick: { wall: '#8b5a45', win: (v) => `hsl(205,14%,${12 + v * 14}%)`, m: [17, 14], metal: 0 },
    concrete: { wall: '#8f9294', win: (v) => `hsl(203,18%,${13 + v * 12}%)`, m: [5, 17], metal: 0 },
  }[kind];
  const [mx, my] = st.m;
  const map = canvasTexture(S, S, (g) => {
    g.fillStyle = st.wall; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.07})`; g.fillRect(r() * S, r() * S, 2 + r() * 5, 1 + r() * 2); }
    if (kind === 'brick') { g.fillStyle = 'rgba(210,190,175,.28)'; for (let y = 0; y < S; y += 5) g.fillRect(0, y, S, 1); }
    paint((q, x, y, [a, b]) => {
      q.fillStyle = 'rgba(0,0,0,.4)'; q.fillRect(x + mx - 2, y + my - 2, c - 2 * mx + 4, c - 2 * my + 4);
      q.fillStyle = st.win(a); q.fillRect(x + mx, y + my, c - 2 * mx, c - 2 * my);
      if (b > 0.55) { q.fillStyle = 'rgba(226,220,205,.35)'; q.fillRect(x + mx, y + my, c - 2 * mx, (c - 2 * my) * (b - 0.4)); }
    })(g);
  });
  // green = roughness, blue = metalness
  const orm = canvasTexture(S, S, (g) => {
    g.fillStyle = `rgb(0,215,${st.metal * 255})`; g.fillRect(0, 0, S, S);
    paint((q, x, y, [a]) => { q.fillStyle = `rgb(0,${16 + a * 22},${kind === 'glass' ? 190 : 110})`; q.fillRect(x + mx, y + my, c - 2 * mx, c - 2 * my); })(g);
  }, { srgb: false });
  const glow = canvasTexture(S, S, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    paint((q, x, y, [a, b]) => { if (b < 0.14) { q.fillStyle = `hsl(${34 + a * 10},80%,${45 + a * 20}%)`; q.fillRect(x + mx, y + my, c - 2 * mx, c - 2 * my); } })(g);
  });
  return new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.55 });
}

export function boxWithFacade(w, h, d, x, z, u0) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z);
  const uv = g.attributes.uv; const n = g.attributes.normal;
  const floors = Math.max(1, Math.round(h / 3.3)) / 8;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.001, 0.001);
    else uv.setXY(i, uv.getX(i) * (Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / 3.2) / 8) + u0, uv.getY(i) * floors);
  }
  return g;
}

// Towers for each asset, built floor by floor so their height can follow its value.
const TOWERS = {
  a: [{ x: 0, z: 0, w: 24, d: 20, k: 0.95, style: 'stone' }],
  b: [{ x: -9, z: 0, w: 14, d: 24, k: 0.9, style: 'brick' }, { x: 9, z: 0, w: 14, d: 24, k: 0.72, style: 'brick' }],
  index: [
    { x: -11, z: -11, w: 13, d: 13, k: 1, style: 'glass' }, { x: 11, z: -10, w: 13, d: 13, k: 0.8, style: 'white' },
    { x: -10, z: 11, w: 13, d: 13, k: 0.62, style: 'white' }, { x: 11, z: 11, w: 13, d: 13, k: 0.9, style: 'glass' }],
  c: [{ x: 0, z: 0, w: 17, d: 17, k: 1.15, style: 'glass', twist: 0.035 }],
};
const SITES = { a: [0, 1], b: [1, 1], index: [0, 0], c: [1, 0] };
const MAX = 72; const FH = 3.1;

class Tower {
  constructor(t, x, z, scene, mats) {
    this.t = t; this.x = x + t.x; this.z = z + t.z; this.floors = 0; this.goal = 0; this.shown = -1;
    const glass = new THREE.BoxGeometry(t.w - 0.7, FH - 0.5, t.d - 0.7);
    const slab = new THREE.BoxGeometry(t.w, 0.5, t.d);
    const bars = [];
    const gap = t.style === 'glass' ? 1.7 : 2.6; const bw = t.style === 'glass' ? 0.12 : 0.85;
    for (const [len, off, turn] of [[t.w, t.d / 2, 0], [t.d, t.w / 2, 1]]) {
      const n = Math.round(len / gap);
      for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
        const p = -len / 2 + (i * len) / n; const inset = off - 0.22;
        const g = new THREE.BoxGeometry(turn ? 0.34 : bw, FH, turn ? bw : 0.34);
        bars.push(turn ? g.translate(s * inset, 0, p) : g.translate(p, 0, s * inset));
      }
    }
    const solid = mats[t.style];
    this.parts = [[glass, mats.window, FH / 2 + 0.2], [slab, solid, 0.25], [mergeGeometries(bars), solid, FH / 2]].map(([g, m, y]) => {
      const mesh = new THREE.InstancedMesh(g, m, MAX);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.y = y;
      scene.add(mesh);
      return mesh;
    });
    const r = rng(t.w * 91 + this.x * 7 + 999);
    const c = new THREE.Color();
    for (let i = 0; i < MAX; i++) this.parts[0].setColorAt(i, c.setHSL(0.55, 0.12, 0.55 + r() * 0.4));
    this.roof = new THREE.Group();
    const unit = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.5, 2.2, t.d * 0.45), solid);
    unit.position.y = 1.4;
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18), mats.metal);
    fan.position.set(t.w * 0.33, 0.9, t.d * 0.28);
    unit.castShadow = fan.castShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(t.w, 0.7, t.d), mats.deck);
    deck.position.y = 0.2; deck.castShadow = deck.receiveShadow = true;
    this.roof.add(unit, fan, deck);
    if (t.style === 'glass') { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 11, 8), mats.metal); mast.position.y = 7.5; this.roof.add(mast); }
    scene.add(this.roof);
  }
  update(dt) {
    this.floors += (this.goal - this.floors) * Math.min(1, dt * 1.6);
    const f = this.floors;
    if (Math.abs(f - this.shown) < 0.01) return;
    this.shown = f;
    const n = Math.min(MAX, Math.ceil(f));
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const one = new THREE.Vector3(1, 1, 1);
    // The top floor rises out of the one below it as the tower grows.
    for (const mesh of this.parts) {
      for (let i = 0; i < n; i++) {
        q.setFromAxisAngle(up, (this.t.twist || 0) * i);
        const y = (i === n - 1 ? f - 1 : i) * FH;
        m.compose(new THREE.Vector3(this.x, 0.3 + y + mesh.userData.y, this.z), q, one);
        mesh.setMatrixAt(i, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.roof.position.set(this.x, 0.3 + f * FH, this.z);
    this.roof.rotation.y = (this.t.twist || 0) * f;
  }
}

export class CityGame {
  constructor(canvas, { onLabels, calm } = {}) {
    const s = (this.stage = new Stage(canvas, { fov: 42, elevation: 20, azimuth: 290, shadow: 190, fog: 0.0008 }));
    this.onLabels = onLabels;
    const { scene, camera } = s;
    const r = rng(42);

    const road = asphalt();
    for (const k of ['map', 'normalMap']) road[k].repeat.set(180, 180);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), road);
    ground.receiveShadow = true;
    scene.add(ground);

    const cf = noiseField(256, 8, 5, 21);
    const pave = new THREE.MeshStandardMaterial({ map: surface(256, cf, [142, 140, 134], [178, 175, 168], 16), normalMap: normalFrom(cf, 256, 1.5), roughness: 0.9 });
    const grass = new THREE.MeshStandardMaterial({ map: surface(256, cf, [52, 72, 34], [92, 112, 56], 30), roughness: 1 });
    pave.map.repeat.set(6, 6); grass.map.repeat.set(5, 5);

    const R = 9; const slabs = []; const lawns = []; const trees = []; const lines = [];
    const groups = { glass: [], stone: [], brick: [], concrete: [] };
    const kinds = Object.keys(groups);
    for (let i = -R; i <= R + 1; i++) for (let j = -R; j <= R + 1; j++) {
      const x = centre(i); const z = centre(j); const dist = Math.hypot(x, z);
      slabs.push(new THREE.BoxGeometry(B, 0.3, B).translate(x, 0.15, z));
      const hero = i >= 0 && i <= 1 && j >= 0 && j <= 1;
      const park = !hero && r() < 0.13;
      if (dist < 330) for (let k = 0; k < 4; k++) for (const [a, b] of [[-19.6, -14 + k * 9.4], [19.6, -14 + k * 9.4], [-14 + k * 9.4, -19.6], [-14 + k * 9.4, 19.6]])
        if (r() < 0.62) trees.push({ x: x + a, y: 0.3, z: z + b, s: 1.5 + r() * 0.7 });
      if (hero) continue;
      if (park) {
        lawns.push(new THREE.BoxGeometry(35, 0.14, 35).translate(x, 0.32, z));
        for (let k = 0; k < 14; k++) trees.push({ x: x + (r() - 0.5) * 30, y: 0.35, z: z + (r() - 0.5) * 30, s: 1.9 + r() * 1.3 });
        continue;
      }
      // Low buildings near the centre keep the player's towers in view. A taller skyline sits behind.
      const cap = dist < 130 ? 17 : dist < 260 ? 24 : 36 + Math.min(85, (dist - 260) * 0.28);
      for (const [ox, oz] of r() < 0.3 ? [[0, 0]] : [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
        const big = ox === 0; const kind = kinds[Math.floor(r() * 4)];
        const w = big ? 30 : 13 + r() * 4; const d = big ? 28 : 13 + r() * 4;
        const h = 8 + r() ** 1.7 * cap;
        const u0 = Math.floor(r() * 8) / 8;
        groups[kind].push(boxWithFacade(w, h, d, x + ox, z + oz, u0));
        if (h > 40) groups[kind].push(boxWithFacade(w * 0.65, h * 1.22, d * 0.65, x + ox, z + oz, u0));
        else groups.concrete.push(boxWithFacade(w * 0.3, h + 2.4, d * 0.28, x + ox + w * 0.18, z + oz, u0));
      }
    }
    const add = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; scene.add(o); return o; };
    add(mergeGeometries(slabs), pave); add(mergeGeometries(lawns), grass);
    kinds.forEach((k, i) => add(mergeGeometries(groups[k]), facade(k, 60 + i), true));
    scene.add(makeTrees(trees));

    for (let k = -5; k <= 5; k++) for (let t = -300; t < 300; t += 9) {
      if (Math.abs(((t + P * 20 + P / 2) % P) - P / 2) < 9) continue;
      lines.push(new THREE.PlaneGeometry(0.18, 3.4).rotateX(-Math.PI / 2).translate(k * P, 0.02, t), new THREE.PlaneGeometry(3.4, 0.18).rotateX(-Math.PI / 2).translate(t, 0.02, k * P));
    }
    add(mergeGeometries(lines), new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.8 }));

    this.traffic(scene, r);
    // Shift the picture so the towers sit beside the controls, not under them.
    s.onResize = (w, h) => { camera.fov = w / h < 0.8 ? 68 : 42; w > 820 ? camera.setViewOffset(w, h, w * 0.13, 0, w, h) : camera.setViewOffset(w, h, 0, h * 0.2, w, h); };
    s.resize();

    const mats = {
      window: new THREE.MeshPhysicalMaterial({ color: 0x5f7f8c, metalness: 0.85, roughness: 0.07, envMapIntensity: 1.5 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x59656b, metalness: 0.8, roughness: 0.35 }),
      white: new THREE.MeshStandardMaterial({ color: 0xd9d6cd, roughness: 0.65 }),
      stone: new THREE.MeshStandardMaterial({ color: 0xc4b394, roughness: 0.85, normalMap: pave.normalMap }),
      brick: new THREE.MeshStandardMaterial({ color: 0x96573d, roughness: 0.9, normalMap: pave.normalMap }),
      deck: new THREE.MeshStandardMaterial({ color: 0x8d8a83, roughness: 0.95 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9aa1a5, metalness: 0.9, roughness: 0.35 }),
    };
    this.towers = Object.fromEntries(SLOTS.map((a) => {
      const [i, j] = SITES[a];
      return [a, TOWERS[a].map((t) => new Tower(t, centre(i), centre(j), scene, mats))];
    }));

    camera.position.set(-178, 104, 196);
    const c = (this.controls = new OrbitControls(camera, canvas));
    c.target.set(0, 34, 0);
    c.enableDamping = true; c.enablePan = false; c.minDistance = 130; c.maxDistance = 330; c.minPolarAngle = 0.6; c.maxPolarAngle = 1.36;
    c.autoRotate = !calm; c.autoRotateSpeed = 0.35;

    this.mood = { exposure: 0.42, sun: 5, fog: new THREE.Color(0x9fb2bd), density: 0.0008 };
    this.setMood('good');
    s.aimSun(new THREE.Vector3());
    s.start((dt) => this.update(dt));
  }

  traffic(scene, r) {
    const n = 90;
    const paint = new THREE.MeshPhysicalMaterial({ metalness: 0.5, roughness: 0.35, clearcoat: 1 });
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.75, 4.3).translate(0, 0.65, 0), paint, n);
    const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(1.55, 0.6, 2.2).translate(0, 1.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x10181c, roughness: 0.08, metalness: 0.4 }), n);
    const tail = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.14, 0.06).translate(0, 0.8, 2.17), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 3 }), n);
    const cols = [0xe8e8e6, 0x24282b, 0x8d9498, 0x7a1f1a, 0x207796, 0xf3af00];
    this.cars = Array.from({ length: n }, (_, i) => {
      body.setColorAt(i, new THREE.Color(cols[Math.floor(r() * cols.length)]));
      return { road: (Math.floor(r() * 9) - 4) * P, dir: r() < 0.5 ? 1 : -1, across: r() < 0.5, p: (r() - 0.5) * 640, v: 8 + r() * 7 };
    });
    this.carMeshes = [body, cab, tail];
    for (const m of this.carMeshes) { m.castShadow = m === body; m.frustumCulled = false; scene.add(m); }
  }

  setMood(kind) {
    this.goalMood = {
      crash: { exposure: 0.24, sun: 0.5, fog: new THREE.Color(0x6f7a82), density: 0.0032 },
      bad: { exposure: 0.33, sun: 2.4, fog: new THREE.Color(0xa7b0b5), density: 0.0019 },
      flat: { exposure: 0.38, sun: 3.8, fog: new THREE.Color(0xc2cbd0), density: 0.0014 },
    }[kind] || { exposure: 0.42, sun: 5, fog: new THREE.Color(0x9fb2bd), density: 0.0008 };
    const u = this.stage.sky.material.uniforms;
    this.goalCloud = kind === 'crash' ? 0.95 : kind === 'bad' ? 0.7 : 0.38;
    u.cloudDensity.value = kind === 'crash' ? 0.8 : 0.45;
  }

  // holdings in dollars; scale is dollars per floor
  setHoldings(h, scale) {
    for (const a of SLOTS) for (const t of this.towers[a]) t.goal = Math.min(MAX - 1, 2 + ((h[a] || 0) / scale) * t.t.k);
  }

  update(dt) {
    const s = this.stage;
    for (const list of Object.values(this.towers)) for (const t of list) t.update(dt);
    const k = Math.min(1, dt * 1.4); const m = this.mood; const g = this.goalMood;
    m.exposure += (g.exposure - m.exposure) * k; m.sun += (g.sun - m.sun) * k; m.density += (g.density - m.density) * k; m.fog.lerp(g.fog, k);
    s.renderer.toneMappingExposure = m.exposure; s.sun.intensity = m.sun; s.scene.fog.color.copy(m.fog); s.scene.fog.density = m.density;
    const cc = s.sky.material.uniforms.cloudCoverage; cc.value += (this.goalCloud - cc.value) * k;

    const mat = new THREE.Matrix4(); const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const one = new THREE.Vector3(1, 1, 1);
    this.cars.forEach((c, i) => {
      c.p += c.v * c.dir * dt; if (Math.abs(c.p) > 330) c.p = -330 * c.dir;
      const side = 3.2;
      const pos = c.across ? new THREE.Vector3(c.p, 0, c.road + side * c.dir) : new THREE.Vector3(c.road - side * c.dir, 0, c.p);
      q.setFromAxisAngle(up, c.across ? (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : c.dir > 0 ? Math.PI : 0);
      mat.compose(pos, q, one);
      for (const mesh of this.carMeshes) mesh.setMatrixAt(i, mat);
    });
    for (const mesh of this.carMeshes) mesh.instanceMatrix.needsUpdate = true;
    this.controls.update(dt);

    const { clientWidth: w, clientHeight: h } = s.canvas;
    const labels = SLOTS.map((a) => {
      const [i, j] = SITES[a];
      const top = Math.max(...this.towers[a].map((t) => t.floors)) * FH + 13;
      const v = new THREE.Vector3(centre(i), top, centre(j)).project(s.camera);
      return { id: a, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: v.z < 1 };
    });
    // Nudge overlapping labels apart, keeping the lowest one in place.
    labels.sort((p, q) => q.y - p.y);
    labels.forEach((l, i) => { for (const o of labels.slice(0, i)) if (Math.abs(l.x - o.x) < 150 && o.y - l.y < 54) l.y = o.y - 54; });
    this.onLabels?.(labels);
  }
  dispose() { this.controls.dispose(); this.stage.dispose(); }
}

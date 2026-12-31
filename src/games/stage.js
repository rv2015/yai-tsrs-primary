import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { rng } from '../../shared/market.js';

// Shared renderer, sky, sun, reflections and quality control for both games.
export class Stage {
  constructor(canvas, { fov = 50, far = 4000, elevation = 14, azimuth = 210, shadow = 160, fog = 0.0009 } = {}) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.55;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xcfd8dc, fog);
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.5, far);

    this.sky = new Sky();
    this.sky.scale.setScalar(far * 0.9);
    const u = this.sky.material.uniforms;
    u.rayleigh.value = 1.6;
    u.mieCoefficient.value = 0.004;
    u.mieDirectionalG.value = 0.82;
    this.scene.add(this.sky);

    this.sun = new THREE.DirectionalLight(0xffe2b8, 5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    Object.assign(this.sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 900 });
    this.scene.add(this.sun, this.sun.target);
    this.sunDir = new THREE.Vector3();
    this.pmrem = new THREE.PMREMGenerator(r);
    this.setSun(elevation, azimuth);
    this.bakeEnvironment();

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.5, 1.6);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.low = false;
    this.frames = [];
    if (new URLSearchParams(location.search).get('quality') === 'low') this.lower(true);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.resize();
  }

  setSun(elevation, azimuth = this.azimuth) {
    this.azimuth = azimuth;
    this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDir);
  }

  bakeEnvironment() {
    const s = new THREE.Scene();
    const parent = this.sky.parent;
    // The drawn disc is too bright for half-float buffers, so glow comes from the sky itself.
    this.sky.material.uniforms.showSunDisc.value = 0;
    s.add(this.sky);
    const old = this.env;
    this.env = this.pmrem.fromScene(s, 0, 1, 10000);
    parent.add(this.sky);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.75;
    old?.dispose();
  }

  // Keep the sun's shadow box centred on what the player is looking at.
  aimSun(p) {
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.sunDir, 420);
  }

  lower(all) {
    if (this.ratio > 1) this.ratio = Math.max(1, this.ratio * 0.7);
    else {
      this.low = true;
      this.bloom.enabled = false;
      if (this.sun.shadow.mapSize.x > 1024) {
        this.sun.shadow.mapSize.set(1024, 1024);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
      this.onLow?.();
      if (this.ratio === 1) this.ratio = 0.75;
    }
    if (all && !this.low) this.lower(true);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.onResize?.(w, h);
  }

  start(update) {
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const real = (now - last) / 1000;
      last = now;
      const dt = Math.min(real, 0.1);
      this.time = (this.time || 0) + dt;
      this.sky.material.uniforms.time.value = this.time;
      update(dt, this.time);
      this.composer.render(dt);
      // Drop quality on slow devices instead of dropping frames.
      if (real < 1) this.frames.push(real);
      if (this.frames.length >= 60) {
        const mean = this.frames.slice(15).reduce((a, b) => a + b, 0) / 45;
        this.frames = [];
        if (mean > 0.036 && !this.low) { this.lower(); this.resize(); }
      }
    });
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat().filter(Boolean)) {
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
    this.env?.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

export function canvasTexture(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Tileable layered noise in 0..1.
export function noiseField(size, cells, octaves, seed) {
  const out = new Float32Array(size * size);
  let amp = 1; let sum = 0;
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const r = rng(seed + o * 101);
    const g = Float32Array.from({ length: cells * cells }, r);
    sum += amp;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells; const fy = (y / size) * cells;
      const x0 = fx | 0; const y0 = fy | 0;
      let tx = fx - x0; let ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const x1 = (x0 + 1) % cells; const y1 = (y0 + 1) % cells;
      const a = g[y0 * cells + x0]; const b = g[y0 * cells + x1]; const c = g[y1 * cells + x0]; const d = g[y1 * cells + x1];
      out[y * size + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

export function normalFrom(field, size, strength) {
  return canvasTexture(size, size, (c) => {
    const img = c.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const at = (a, b) => field[((b + size) % size) * size + ((a + size) % size)];
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = (dx / l) * 127 + 128; img.data[i + 1] = (dy / l) * 127 + 128; img.data[i + 2] = (1 / l) * 127 + 128; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, { srgb: false });
}

export function surface(size, field, lo, hi, grain = 0, seed = 1) {
  const r = rng(seed);
  return canvasTexture(size, size, (c) => {
    const img = c.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const n = Math.max(0, Math.min(1, (field[i] - 0.25) * 2)); const g = (r() - 0.5) * grain;
      for (let k = 0; k < 3; k++) img.data[i * 4 + k] = lo[k] + (hi[k] - lo[k]) * n + g;
      img.data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
}

export function asphalt() {
  const f = noiseField(512, 6, 6, 11);
  const fine = noiseField(512, 128, 2, 5);
  return new THREE.MeshStandardMaterial({ map: surface(512, f, [62, 62, 63], [84, 83, 82], 30, 3), normalMap: normalFrom(fine, 512, 0.55), roughness: 0.88, metalness: 0 });
}

export function mergeQuads(quads) {
  // quads: { c: Vector3 centre, u: Vector3 half width, v: Vector3 half height, n: Vector3 normal }
  const pos = []; const nor = []; const uv = []; const idx = [];
  quads.forEach(({ c, u, v, n }, i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c.x + u.x * a + v.x * b, c.y + u.y * a + v.y * b, c.z + u.z * a + v.z * b);
      nor.push(n.x, n.y, n.z);
      uv.push((a + 1) / 2, (b + 1) / 2);
    }
    const k = i * 4;
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Leafy trees: textured leaf clusters shaded as a rounded crown.
export function makeTrees(places, seed = 7) {
  const r = rng(seed);
  const leaf = canvasTexture(256, 256, (c) => {
    for (let i = 0; i < 420; i++) {
      const a = r() * 6.28; const d = Math.sqrt(r()) * 112;
      const g = 58 + r() * 70;
      c.fillStyle = `rgb(${g * 0.62},${g},${g * 0.32})`;
      c.save();
      c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(r() * 6.28);
      c.beginPath(); c.ellipse(0, 0, 8.5, 3.8, 0, 0, 6.28); c.fill();
      c.restore();
    }
  }, { repeat: false });
  const quads = [];
  // Several overlapping clumps give an uneven, natural outline.
  const clumps = [[0, 2.9, 0, 0.8], [0.6, 2.4, 0.25, 0.62], [-0.55, 2.55, 0.35, 0.6], [0.1, 2.3, -0.65, 0.58], [-0.25, 3.45, -0.1, 0.52], [0.4, 3.1, -0.35, 0.5], [-0.6, 2.05, -0.3, 0.42]];
  for (let i = 0; i < 126; i++) {
    const [bx, by, bz, br] = clumps[i % clumps.length];
    const d = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
    const c = d.clone().multiplyScalar(br * (0.6 + r() * 0.5)); c.x += bx; c.y = c.y * 0.8 + by; c.z += bz;
    const u = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize();
    const v = d.clone().cross(u).applyAxisAngle(u, (r() - 0.5) * 1.6);
    const s = 0.27 + r() * 0.17;
    quads.push({ c, u: u.multiplyScalar(s), v: v.multiplyScalar(s), n: d.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize() });
  }
  const crown = new THREE.InstancedMesh(mergeQuads(quads), new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.6 }), places.length);
  const trunkGeo = new THREE.CylinderGeometry(0.035, 0.085, 2.8, 7).translate(0, 1.4, 0);
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a5046, roughness: 1 }), places.length);
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0); const col = new THREE.Color();
  places.forEach(({ x, y, z, s }, i) => {
    q.setFromAxisAngle(up, r() * 6.28);
    m.compose(new THREE.Vector3(x, y - 0.1, z), q, new THREE.Vector3(s, s * (0.85 + r() * 0.4), s));
    crown.setMatrixAt(i, m); trunk.setMatrixAt(i, m);
    crown.setColorAt(i, col.setHSL(0.17 + r() * 0.1, 0.4, 0.6 + r() * 0.25));
  });
  crown.castShadow = trunk.castShadow = crown.receiveShadow = true;
  const g = new THREE.Group();
  g.add(crown, trunk);
  return g;
}

let carGeo;
// A detailed car. The front faces -z.
export function makeCar(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1216, metalness: 0, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111314, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc4c9cc, metalness: 1, roughness: 0.2 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
  const red = new THREE.MeshStandardMaterial({ color: 0x5a0505, emissive: 0xff1408, emissiveIntensity: 2.6, roughness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 2.4 });

  if (!carGeo) {
    const ex = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 20 })
      .translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
    const body = new THREE.Shape();
    body.moveTo(-2.12, 0.36);
    body.lineTo(-1.84, 0.3); body.absarc(-1.38, 0.34, 0.44, Math.PI, 0, true);
    body.lineTo(0.94, 0.28); body.absarc(1.4, 0.34, 0.44, Math.PI, 0, true);
    body.lineTo(2.1, 0.34);
    body.bezierCurveTo(2.24, 0.45, 2.2, 0.62, 2.1, 0.7);
    body.bezierCurveTo(1.7, 0.86, 1.2, 0.92, 0.85, 0.95);
    body.lineTo(-1.5, 1.0);
    body.bezierCurveTo(-1.9, 1.0, -2.14, 0.98, -2.18, 0.9);
    body.closePath();
    const cabin = new THREE.Shape();
    cabin.moveTo(0.95, 0.9);
    cabin.bezierCurveTo(0.5, 1.2, 0.2, 1.4, -0.2, 1.42);
    cabin.bezierCurveTo(-0.8, 1.44, -1.2, 1.3, -1.78, 0.96);
    cabin.closePath();
    const roof = new THREE.Shape();
    roof.moveTo(0.12, 1.375);
    roof.bezierCurveTo(-0.1, 1.455, -0.65, 1.47, -1.02, 1.345);
    roof.lineTo(-1.0, 1.31); roof.bezierCurveTo(-0.6, 1.42, -0.1, 1.4, 0.1, 1.33);
    roof.closePath();
    carGeo = { body: ex(body, 1.62, 0.09), cabin: ex(cabin, 1.3, 0.07), roof: ex(roof, 1.24, 0.06) };
  }
  // The profile's +x is the front. After the turn above it points to -z.
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; car.add(m); return m; };
  add(carGeo.body.clone(), paint);
  add(carGeo.cabin.clone(), glass);
  add(carGeo.roof.clone(), paint);
  add(new THREE.BoxGeometry(1.7, 0.2, 3.7), dark, 0, 0.32, 0);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.5, 0.075, 0.06), red, s * 0.58, 0.83, 2.25);
    add(new THREE.BoxGeometry(0.42, 0.09, 0.06), white, s * 0.6, 0.64, -2.2);
    add(new THREE.SphereGeometry(0.12, 14, 10).scale(1, 0.7, 0.8), paint, s * 1.0, 1.0, -0.62);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 14).rotateX(Math.PI / 2), chrome, s * 0.55, 0.35, 2.27);
  }
  add(new THREE.BoxGeometry(0.72, 0.02, 0.04), red, 0, 0.83, 2.26);
  add(new THREE.BoxGeometry(1.5, 0.17, 0.08), dark, 0, 0.42, 2.24);
  add(new THREE.BoxGeometry(0.46, 0.13, 0.03), new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: 0.5 }), 0, 0.65, 2.28);
  car.wheels = [];
  for (const x of [-0.89, 0.89]) for (const z of [-1.4, 1.38]) {
    const w = new THREE.Group();
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.095, 12, 32).rotateY(Math.PI / 2).scale(1.35, 1, 1), tyre);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.17, 24).rotateZ(Math.PI / 2), dark);
    w.add(t, d);
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.45, 0.05), chrome);
      sp.rotation.x = (i / 5) * Math.PI; w.add(sp);
    }
    w.traverse((o) => { o.castShadow = true; });
    w.position.set(x, 0.345, z);
    car.add(w); car.wheels.push(w);
  }
  return car;
}

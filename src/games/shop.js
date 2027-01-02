import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../../shared/market.js';
import { asphalt, canvasTexture, makeCar, makeTrees, noiseField, normalFrom, Stage, surface } from './stage.js';

const W = 9.6; const STYLES = {
  cafe: { trim: 0x2f3b34, awn: ['#20584a', '#efe8d8'], sign: '#20352c', goods: [0xb98a56, 0xe9dcc3, 0x6b4327] },
  restaurant: { trim: 0x3a2620, awn: ['#a6402b', '#f1e6d2'], sign: '#3b1d16', goods: [0xc0452d, 0xe2b04a, 0x587a3a] },
  clothing: { trim: 0x24272b, awn: ['#207796', '#eef4f6'], sign: '#15323e', goods: [0x34506b, 0xc9b79c, 0x8e3a45] },
  grocery: { trim: 0x2c4028, awn: ['#3f7a35', '#f2efe0'], sign: '#1f3a1a', goods: [0xd4702a, 0x6a9a35, 0xc7302b] },
};
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function person(r, coat) {
  const g = new THREE.Group(); const pick = (a) => a[Math.floor(r() * a.length)];
  const cloth = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 });
  const skin = new THREE.MeshStandardMaterial({ color: pick([0xf0c8a4, 0xd9a47a, 0xa8744c, 0x7a4d30, 0x523322]), roughness: 0.6 });
  const top = cloth(pick([0x2d4a63, 0x8c3b33, 0xd8d2c4, 0x3c4a3a, 0x6b5a7a, 0xc89a3a, 0x33363a, 0x5c7f8f])); if (coat) top.color.set(coat); const legs = cloth(pick([0x2a3444, 0x3c3a38, 0x6d6353, 0x1f2226]));
  const hair = cloth(pick([0x1c1410, 0x3b2616, 0x6e4b27, 0x9a8c7c, 0x111111])); const shoe = cloth(0x1b1a19);
  const add = (geo, m, x, y, z, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
  add(new THREE.CapsuleGeometry(0.165, 0.36, 6, 14).scale(1.12, 1, 0.72), top, 0, 1.18, 0);
  add(new THREE.CapsuleGeometry(0.145, 0.08, 5, 12).scale(1.05, 1, 0.78), legs, 0, 0.9, 0);
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), skin, 0, 1.48, 0);
  add(new THREE.SphereGeometry(0.108, 18, 14).scale(0.9, 1.15, 1), skin, 0, 1.63, 0);
  add(new THREE.SphereGeometry(0.118, 18, 12, 0, 6.3, 0, r() < 0.45 ? 2 : 1.45).scale(0.95, 1.12, 1.05), hair, 0, 1.655, -0.018);
  const limb = (x, y, len, rad, m, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); add(new THREE.CapsuleGeometry(rad, len, 4, 10), m, 0, -len / 2, 0, p); if (foot) add(new THREE.BoxGeometry(0.095, 0.07, 0.25), shoe, 0, -len - 0.06, 0.05, p); else add(new THREE.SphereGeometry(0.045, 8, 8), skin, 0, -len - 0.05, 0, p); return p; };
  g.legs = [limb(-0.085, 0.86, 0.72, 0.072, legs, true), limb(0.085, 0.86, 0.72, 0.072, legs, true)];
  g.arms = [limb(-0.235, 1.38, 0.5, 0.05, top), limb(0.235, 1.38, 0.5, 0.05, top)];
  g.scale.setScalar(0.94 + r() * 0.12);
  return g;
}

// Real brick courses with mortar, about one metre per tile
function brickWall(color, seed) {
  const S = 512; const r = rng(seed); const rows = 14; const cols = 4; const bh = S / rows; const bw = S / cols; const height = new Float32Array(S * S); const tint = Array.from({ length: rows * (cols + 1) }, () => r());
  const fine = noiseField(S, 64, 3, seed); const base = new THREE.Color(color).getStyle().match(/\d+/g).map(Number);
  const map = canvasTexture(S, S, (c) => { const img = c.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const row = (y / bh) | 0; const sx = (x + (row % 2) * bw * 0.5) % S; const col = (sx / bw) | 0; const fx = sx % bw; const fy = y % bh; const joint = fx < 4 || fy < 4; const n = fine[y * S + x]; height[y * S + x] = joint ? n * 0.15 : 0.7 + n * 0.3; const k = joint ? 0 : 0.72 + tint[row * cols + col] * 0.34 + (n - 0.5) * 0.35; const o = (y * S + x) * 4;
      for (let q = 0; q < 3; q++) img.data[o + q] = joint ? [172, 165, 152][q] * (0.8 + n * 0.25) : base[q] * k; img.data[o + 3] = 255; }
    c.putImageData(img, 0, 0); });
  return new THREE.MeshStandardMaterial({ map, normalMap: normalFrom(height, S, 1.6), roughness: 0.92 });
}

export class ShopGame {
  constructor(canvas, { type, name, calm }) {
    const s = (this.stage = new Stage(canvas, { fov: 38, far: 1500, elevation: 34, azimuth: 38, shadow: 24, fog: 0.004 }));
    const { scene, camera } = s; const r = (this.r = rng(12)); this.calm = calm;
    s.renderer.toneMappingExposure = 0.36; s.bloom.strength = 0.05; s.scene.environmentIntensity = 0.6; scene.fog.color.set(0xa9bcc6);
    const st = STYLES[type];
    const std = (color, roughness = 0.8, metalness = 0, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };

    // Street
    const road = asphalt(); road.map.repeat.set(20, 3); road.normalMap.repeat.set(20, 3);
    const rd = mesh(new THREE.PlaneGeometry(140, 26).rotateX(-Math.PI / 2), road, false); rd.position.set(0, -0.14, 18.2);
    const pf = noiseField(256, 10, 5, 4);
    const paveMap = canvasTexture(512, 512, (c) => { c.drawImage(surface(256, pf, [150, 146, 138], [184, 180, 171], 18).image, 0, 0, 512, 512); c.strokeStyle = 'rgba(60,56,50,.55)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.strokeRect(i * 128 + (j % 2) * 64, j * 128, 128, 128); });
    paveMap.repeat.set(26, 1.1);
    mesh(new THREE.BoxGeometry(140, 0.14, 5.2).translate(0, -0.07, 2.6), std(0xffffff, 0.9, 0, { map: paveMap }), false);
    mesh(box(140, 0.18, 0.22, 0, -0.07, 5.25), std(0xa7a49c, 0.9), false);
    mesh(mergeGeometries(Array.from({ length: 24 }, (_, i) => new THREE.PlaneGeometry(2.6, 0.13).rotateX(-Math.PI / 2).translate(-60 + i * 5.2, -0.125, 12))), std(0xe2dfd4), false);

    // Buildings with modelled windows, since the camera is close
    this.building(-W / 2, W, 4.1, 3, brickWall('#8f4e3a', 7), std(0xd8cfbd, 0.8), mesh); this.building(W / 2, W, 4.1, 3, brickWall('#b9ab94', 8), std(0xf0ece2, 0.75), mesh);
    this.building(-W - 7, 14, 0, 5, brickWall('#7d7a74', 9), std(0x3a3f42, 0.6), mesh); this.building(W + 7.5, 15, 0, 4, brickWall('#6f3f33', 10), std(0xcfc6b4, 0.8), mesh);
    this.building(-W - 22, 16, 0, 6, brickWall('#a89a82', 11), std(0xe8e3d6, 0.8), mesh); this.building(W + 23, 16, 0, 5, brickWall('#8c8a86', 12), std(0x33383b, 0.6), mesh);
    mesh(box(W * 2, 0.22, 0.34, 0, 4.18, 0.08), std(0xcfc6b4, 0.85));

    this.shops = [this.shop(-W / 2, st, name, mesh, std, r), this.shop(W / 2, st, name, mesh, std, r)];
    this.shutter = mesh(new THREE.BoxGeometry(W - 1, 3.1, 0.08), std(0x8c9297, 0.5, 0.6, { normalMap: normalFrom(Float32Array.from({ length: 4096 }, (_, i) => Math.abs(((i >> 6) % 8) - 4) / 4), 64, 2) }));
    this.shutter.material.normalMap.repeat.set(1, 4); this.shutter.position.set(W / 2, 1.6, 0.2);
    this.shops[1].name.visible = false;
    const rent = canvasTexture(512, 256, (c) => { c.fillStyle = '#f3af00'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#201600'; c.font = '800 96px "Mulish Variable",sans-serif'; c.textAlign = 'center'; c.fillText('For rent', 256, 160); }, { repeat: false });
    this.rent = mesh(new THREE.PlaneGeometry(2.4, 1.2), std(0xffffff, 0.6, 0, { map: rent })); this.rent.position.set(W / 2, 1.9, 0.3);

    // Street life
    scene.add(makeTrees([{ x: -10.6, y: 0, z: 4.5, s: 1.25 }, { x: 10.4, y: 0, z: 4.5, s: 1.3 }, { x: 21, y: 0, z: 4.5, s: 1.4 }, { x: -21, y: 0, z: 4.5, s: 1.35 }], 3));
    [[-15, 0x7a1f1a, 1], [13.5, 0xe2e2df, 1], [19.4, 0x207796, -1]].forEach(([x, c, d]) => { const car = makeCar(c); car.position.set(x, -0.14, 6.6); car.rotation.y = (d * Math.PI) / 2; scene.add(car); });
    this.passing = makeCar(0x30363a); this.passing.rotation.y = -Math.PI / 2; scene.add(this.passing); this.passX = -60;

    this.people = Array.from({ length: 16 }, (_, i) => { const p = person(r, i === 0 && 0xf3af00); scene.add(p); return { p, i, state: 'walk', x: (r() - 0.5) * 44, z: 2.2 + r() * 2, dir: r() < 0.5 ? 1 : -1, v: 1.15 + r() * 0.5, t: r() * 9, wait: 0 }; });
    this.busy = 0.4; this.open = 1;

    this.view = new THREE.Vector3(-W / 2, 2.35, 0); this.cam = new THREE.Vector3(-W / 2 - 4.5, 3.1, 17); this.viewGoal = this.view.clone(); this.camGoal = this.cam.clone();
    s.onResize = (w, h) => { this.narrow = w / h < 0.8; camera.fov = this.narrow ? 52 : 38; if (w > 820) camera.setViewOffset(w, h, w * 0.14, 0, w, h); else camera.setViewOffset(w, h, 0, h * 0.24, w, h); };
    s.resize(); s.aimSun(new THREE.Vector3(0, 0, 2));
    s.start((dt, t) => this.update(dt, t));
  }

  building(cx, w, y0, floors, wall, trim, mesh) {
    const F = 3.3; const h = floors * F; const g = box(w, h, 9, cx, y0 + h / 2, -4.6); const p = g.attributes.position; const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 0.95, p.getY(i) / 1.05);
    mesh(g, wall);
    const n = Math.floor((w - 1) / 2.7); const parts = []; const panes = []; const blinds = []; const z = -0.1;
    for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
      const x = cx + (k - (n - 1) / 2) * (w / n); const y = y0 + f * F + 1.75;
      panes.push(new THREE.PlaneGeometry(1.15, 1.8).translate(x, y, z + 0.015));
      if (this.r() < 0.45) { const d = 0.35 + this.r() * 0.8; blinds.push(new THREE.PlaneGeometry(1.13, d).translate(x, y + 0.9 - d / 2, z + 0.022)); }
      for (const s of [-1, 1]) { parts.push(box(0.09, 1.95, 0.13, x + s * 0.6, y, z + 0.05), box(1.28, 0.09, 0.13, x, y + s * 0.93, z + 0.05)); }
      parts.push(box(0.05, 1.8, 0.07, x, y, z + 0.04), box(1.15, 0.05, 0.07, x, y + 0.1, z + 0.04), box(1.55, 0.1, 0.3, x, y - 1.02, z + 0.12), box(1.5, 0.2, 0.16, x, y + 1.08, z + 0.05));
    }
    parts.push(box(w + 0.1, 0.3, 0.45, cx, y0 + h - 0.1, z + 0.08));
    mesh(mergeGeometries(parts), trim);
    mesh(mergeGeometries(panes), this.pane ||= new THREE.MeshPhysicalMaterial({ color: 0x1c2a31, metalness: 0.25, roughness: 0.05, envMapIntensity: 1.3 }), false);
    if (blinds.length) mesh(mergeGeometries(blinds), this.blind ||= new THREE.MeshStandardMaterial({ color: 0xcfc7b6, roughness: 0.6 }), false);
  }

  shop(cx, st, name, mesh, std, r) {
    const trim = std(st.trim, 0.45, 0.3); const wood = std(0x7c5636, 0.6); const z = -7.6;
    const inner = std(0xb9ad99, 0.95, 0, { side: THREE.DoubleSide });
    // Frame, with an open door on the right
    const fr = [box(0.45, 4, 0.5, cx - W / 2 + 0.25, 2, 0), box(0.45, 4, 0.5, cx + W / 2 - 0.25, 2, 0), box(W, 0.95, 0.5, cx, 3.62, 0), box(5.9, 0.55, 0.36, cx - 1.35, 0.27, 0), box(0.1, 2.7, 0.14, cx + 1.6, 1.8, 0), box(0.1, 2.7, 0.14, cx + 3.3, 1.8, 0), box(1.7, 0.1, 0.14, cx + 2.45, 2.5, 0)];
    for (const x of [-4.2, -2.3, -0.4]) fr.push(box(0.08, 2.7, 0.12, cx + x, 1.8, 0)); fr.push(box(5.9, 0.07, 0.12, cx - 1.35, 2.5, 0));
    mesh(mergeGeometries(fr), trim);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe4ea, transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0.1, envMapIntensity: 1.6, depthWrite: false });
    mesh(mergeGeometries([new THREE.PlaneGeometry(5.8, 2.7).translate(cx - 1.35, 1.8, 0), new THREE.PlaneGeometry(1, 3.1).translate(cx + 3.85, 1.6, 0)]), glass, false);
    // Room
    mesh(box(W, 0.06, 7.9, cx, 0.01, z / 2), wood, false);
    mesh(mergeGeometries([new THREE.PlaneGeometry(W, 4).translate(cx, 2, z), new THREE.PlaneGeometry(8, 4).rotateY(Math.PI / 2).translate(cx - W / 2 + 0.05, 2, z / 2), new THREE.PlaneGeometry(8, 4).rotateY(Math.PI / 2).translate(cx + W / 2 - 0.05, 2, z / 2), new THREE.PlaneGeometry(W, 8).rotateX(Math.PI / 2).translate(cx, 3.6, z / 2)]), inner);
    mesh(box(4.6, 1.05, 0.8, cx - 1.6, 0.55, -4.3), wood); mesh(box(4.8, 0.07, 0.95, cx - 1.6, 1.1, -4.3), std(0xddd8cd, 0.25));
    const sh = []; for (const y of [0.9, 1.6, 2.3]) sh.push(box(W - 2, 0.06, 0.5, cx, y, z + 0.35)); for (const y of [0.55, 1.0]) sh.push(box(4.6, 0.05, 0.7, cx - 1.7, y, -0.8)); mesh(mergeGeometries(sh), wood);
    // Products on the shelves and in the window
    const n = 150; const goods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.065, 0.22, 12), std(0xffffff, 0.55), n); const m = new THREE.Matrix4(); const c = new THREE.Color();
    for (let i = 0; i < n; i++) { const w = i < 105; const y = w ? [0.9, 1.6, 2.3][i % 3] + 0.15 : [0.55, 1][i % 2] + 0.14; const k = 0.85 + r() * 0.5;
      m.compose(new THREE.Vector3(w ? cx - (W - 2.4) / 2 + ((i / 3) | 0) * ((W - 2.4) / 35) : cx - 3.8 + (((i - 105) / 2) | 0) * 0.19, y, w ? z + 0.4 : -0.8 + (r() - 0.5) * 0.3), new THREE.Quaternion(), new THREE.Vector3(1, k, 1)); goods.setMatrixAt(i, m); goods.setColorAt(i, c.set(st.goods[Math.floor(r() * 3)])); }
    goods.castShadow = true; this.stage.scene.add(goods);
    const lamps = []; const cords = []; for (const x of [-3, -1, 1, 3]) for (const q of [-2, -5]) { lamps.push(new THREE.SphereGeometry(0.14, 14, 10).translate(cx + x, 2.6, q)); cords.push(box(0.015, 1, 0.015, cx + x, 3.15, q)); }
    const glow = std(0xfff0d0, 0.5, 0, { emissive: 0xffc070, emissiveIntensity: 2.6 }); const lamp = mesh(mergeGeometries(lamps), glow, false); mesh(mergeGeometries(cords), trim, false);
    const light = new THREE.PointLight(0xffd2a0, 11, 11, 1.7); light.position.set(cx, 2.7, -3.2); this.stage.scene.add(light);
    // Awning and sign
    const aw = canvasTexture(256, 32, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = st.awn[i % 2]; g.fillRect(i * 32, 0, 32, 32); } }); aw.repeat.set(2, 1);
    const a = mesh(new THREE.PlaneGeometry(W - 0.5, 1.45), std(0xffffff, 0.9, 0, { map: aw, side: THREE.DoubleSide })); a.position.set(cx, 2.98, 0.85); a.rotation.x = -1.05;
    const sign = canvasTexture(1024, 128, (g, w, h) => { g.fillStyle = st.sign; g.fillRect(0, 0, w, h); g.fillStyle = '#f7efdc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 82px "Mulish Variable",sans-serif'; g.fillText(name, w / 2, h / 2 + 5, w - 60); }, { repeat: false });
    const face = mesh(new THREE.PlaneGeometry(W - 1, 0.74), std(0xffffff, 0.5, 0, { map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.12 })); face.position.set(cx, 3.66, 0.27);
    return { cx, name: face, lamp, light };
  }

  // 0 is empty, 1 is packed
  setBusy(v) { this.busy = Math.max(0.05, Math.min(1, v)); }
  openSecond() { this.open = 2; this.rent.visible = false; this.shops[1].name.visible = true; this.viewGoal.set(0, 2.6, 0); this.camGoal.set(-5, 3.6, 23); }

  update(dt, t) {
    if (this.open === 2 && this.shutter.position.y < 5) { this.shutter.position.y += dt * 1.1; this.shutter.scale.y = Math.max(0.02, this.shutter.scale.y - dt * 0.36); if (this.shutter.scale.y < 0.05) this.shutter.visible = false; }
    const k = 1 - Math.exp(-dt * 1.3); this.view.lerp(this.viewGoal, k); this.cam.lerp(this.camGoal, k);
    const sway = this.calm ? 0 : Math.sin(t * 0.13) * 1.6; const c = this.stage.camera;
    c.position.set(this.cam.x + sway, this.cam.y, this.cam.z + (this.narrow && this.open === 2 ? 7 : 0)); c.lookAt(this.view);
    this.passX += dt * 9; if (this.passX > 75) this.passX = -75; this.passing.position.set(this.passX, -0.14, 10); for (const w of this.passing.wheels) w.rotation.x -= (dt * 9) / 0.36;

    for (const a of this.people) {
      a.t += dt; let walk = true; const door = this.shops[a.i % this.open].cx + 2.45; let to = null;
      if (a.state === 'walk') {
        a.x += a.dir * a.v * dt; a.p.rotation.y = (a.dir * Math.PI) / 2;
        if (Math.abs(a.x) > 24) { a.dir *= -1; a.z = 2.2 + this.r() * 2; a.asked = null; }
        if (Math.abs(a.x - door) < 0.25 && a.asked !== a.dir) { a.asked = a.dir; if (a.i === 0 || this.r() < this.busy) { a.state = 'in'; a.goal = [door - 1.2 - this.r() * 5, -2.4 - this.r() * 1.2]; a.step = 0; a.door = door; } }
      } else if (a.state === 'in' || a.state === 'out') {
        const path = [[a.door, 0.7], [a.door, -0.9], a.goal]; if (a.state === 'out') path.reverse().push([a.door, a.exit = a.exit || 2.2 + this.r() * 2]);
        to = path[a.step]; if (!to) { if (a.state === 'in') { a.state = 'wait'; a.wait = 3 + this.r() * 7; } else { a.state = 'walk'; a.exit = 0; a.dir = this.r() < 0.5 ? 1 : -1; a.asked = a.dir; } }
      } else { walk = false; a.p.rotation.y = Math.PI; a.wait -= dt; if (a.wait < 0) { a.state = 'out'; a.step = 0; } }
      if (to) { const dx = to[0] - a.x; const dz = to[1] - a.z; const d = Math.hypot(dx, dz); if (d < a.v * dt + 0.03) { [a.x, a.z] = to; a.step++; } else { a.x += (dx / d) * a.v * dt; a.z += (dz / d) * a.v * dt; a.p.rotation.y = Math.atan2(dx, dz); } }
      const sw = walk ? Math.sin(a.t * a.v * 4.6) : 0;
      a.p.position.set(a.x, 0.01 + Math.abs(sw) * 0.02, a.z);
      a.p.legs[0].rotation.x = sw * 0.5; a.p.legs[1].rotation.x = -sw * 0.5; a.p.arms[0].rotation.x = -sw * 0.42; a.p.arms[1].rotation.x = sw * 0.42;
    }
  }
  dispose() { this.stage.dispose(); }
}

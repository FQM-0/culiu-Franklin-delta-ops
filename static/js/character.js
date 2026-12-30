import * as THREE from './vendor/three.module.js';

const D2R = Math.PI / 180;
const RAD2D = 180 / Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ease = smooth;
const easeIn = (t) => { t = clamp(t, 0, 1); return t * t; };
const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Keyframe helper: keys = [[time, value], ...] */
function key(t, keys, easing = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return lerp(a[1], b[1], easing(u));
    }
  }
  return last[1];
}

function keyArr(t, keys, easing = smooth) {
  const n = keys[0][1].length;
  const out = new Array(n);
  for (let c = 0; c < n; c++) {
    out[c] = key(t, keys.map((k) => [k[0], k[1][c]]), easing);
  }
  return out;
}

/* ══════════════ Procedural textures ══════════════ */
function makeCamoTexture(seed = 7, style = 'woodland') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rnd = mulberry32(seed);

  const cfg = style === 'night'
    ? {
      base: '#16191d',
      palette: ['#0a0c0f', '#111419', '#1a1e24', '#22272e', '#090b0d', '#151a1f', '#2b3139'],
      dark: '#06080a',
      light: '#3d454f',
      speckle: 0.45,
    }
    : {
      base: '#5a6745',
      palette: ['#2c3929', '#3a4a31', '#6d5d3f', '#7c7c55', '#202b22', '#4a5a3b', '#8b855e'],
      dark: '#1c271d',
      light: '#939066',
      speckle: 0.6,
    };
  const palette = cfg.palette;

  g.fillStyle = cfg.base;
  g.fillRect(0, 0, size, size);
  // soft under-layer
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size, y = rnd() * size;
    const rx = 34 + rnd() * 72, ry = 16 + rnd() * 38, rot = rnd() * Math.PI;
    g.fillStyle = palette[Math.floor(rnd() * palette.length)];
    g.globalAlpha = 0.55;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      g.beginPath();
      g.ellipse(x + dx, y + dy, rx, ry, rot, 0, Math.PI * 2);
      g.fill();
    }
  }
  // crisp organic blobs
  g.globalAlpha = 0.92;
  for (let i = 0; i < 84; i++) {
    const x = rnd() * size, y = rnd() * size;
    const r = 10 + rnd() * 34;
    const col = palette[Math.floor(rnd() * palette.length)];
    g.fillStyle = col;
    const lobes = 4 + Math.floor(rnd() * 4);
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      g.beginPath();
      for (let k = 0; k <= lobes; k++) {
        const a = (k / lobes) * Math.PI * 2;
        const rr = r * (0.55 + rnd() * 0.65);
        const px = x + dx + Math.cos(a) * rr * 1.35;
        const py = y + dy + Math.sin(a) * rr * 0.72;
        if (k === 0) g.moveTo(px, py); else g.quadraticCurveTo(
          x + dx + Math.cos(a - 0.35) * rr * 1.7, y + dy + Math.sin(a - 0.35) * rr,
          px, py
        );
      }
      g.closePath();
      g.fill();
    }
  }
  // twig / speckle layer
  g.globalAlpha = cfg.speckle;
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size, y = rnd() * size;
    g.fillStyle = rnd() > 0.5 ? cfg.dark : cfg.light;
    g.fillRect(x, y, 1 + rnd() * 2.4, 1 + rnd() * 1.6);
  }
  // fabric weave / ripstop hints
  if (style === 'night') {
    g.globalAlpha = 0.16;
    g.strokeStyle = '#05070a';
    g.lineWidth = 1;
    for (let i = 0; i < size; i += 16) {
      g.beginPath(); g.moveTo(i + 0.5, 0); g.lineTo(i + 0.5, size); g.stroke();
      g.beginPath(); g.moveTo(0, i + 0.5); g.lineTo(size, i + 0.5); g.stroke();
    }
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#0e1210'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#ffb648';
  for (let x = -64; x < 300; x += 48) {
    g.beginPath();
    g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 56, 0); g.lineTo(x + 32, 0);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 2048, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 210px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(200,255,61,0.34)';
  g.strokeText('SKELETON LAB', 1024, 215);
  g.font = '600 34px "SF Mono", Menlo, monospace';
  g.fillStyle = 'rgba(150,200,160,0.35)';
  g.fillText('T A C T I C A L   M O T I O N   R I G   ·   B A Y   0 7', 1024, 392);
  g.strokeStyle = 'rgba(200,255,61,0.25)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(240, 340); g.lineTo(760, 340); g.moveTo(1288, 340); g.lineTo(1808, 340); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ══════════════ Renderer / scene / camera ══════════════ */
const camoTex = makeCamoTexture(11);
camoTex.repeat.set(1.55, 1.55);
const camoTexHelmet = camoTex.clone();
camoTexHelmet.repeat.set(1.1, 0.8);
camoTexHelmet.needsUpdate = true;

const MAT = {
  camo: new THREE.MeshStandardMaterial({ map: camoTex, color: 0xd6d4c3, roughness: 0.93, metalness: 0.02 }),
  camoShade: new THREE.MeshStandardMaterial({ map: camoTex, color: 0xa9ad9c, roughness: 0.94, metalness: 0.02 }),
  helmet: new THREE.MeshStandardMaterial({ map: camoTexHelmet, color: 0xd6d4bd, roughness: 0.88, metalness: 0.04 }),
  gear: new THREE.MeshStandardMaterial({ color: 0x232a23, roughness: 0.84, metalness: 0.08 }),
  gearLight: new THREE.MeshStandardMaterial({ color: 0x3b4639, roughness: 0.86, metalness: 0.05 }),
  vest: new THREE.MeshStandardMaterial({ map: camoTex, color: 0x8f9380, roughness: 0.9, metalness: 0.04 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x191e1a, roughness: 0.95, metalness: 0 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0e1110, roughness: 0.88, metalness: 0.02 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 0.82, metalness: 0.04 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x1c201c, roughness: 0.86, metalness: 0.03 }),
  holster: new THREE.MeshStandardMaterial({ color: 0x1b201c, roughness: 0.78, metalness: 0.1 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xb18766, roughness: 0.8, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x363d40, roughness: 0.38, metalness: 0.82 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x171b1d, roughness: 0.46, metalness: 0.75 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0x222724, roughness: 0.68, metalness: 0.12 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x0d1b18, roughness: 0.12, metalness: 0.55, emissive: 0x1f6459, emissiveIntensity: 0.45 }),
  opticLens: new THREE.MeshBasicMaterial({ color: 0xff8a3d }),
  accent: new THREE.MeshBasicMaterial({ color: 0xc8ff3d }),
  patch: new THREE.MeshStandardMaterial({ color: 0x33402f, roughness: 0.9 }),
  // night-vision device lenses (only shown on the black night-ops helmet)
  nvgLens: new THREE.MeshBasicMaterial({ color: 0xa4ff55 }),
  nvgLensDim: new THREE.MeshStandardMaterial({ color: 0x0a1a0e, roughness: 0.12, metalness: 0.4, emissive: 0x46e04f, emissiveIntensity: 1.1 }),
};

/* ══════════════ Black night-ops outfit materials ══════════════ */
const nightTex = makeCamoTexture(23, 'night');
nightTex.repeat.set(1.55, 1.55);
const nightTexHelmet = nightTex.clone();
nightTexHelmet.repeat.set(1.1, 0.8);
nightTexHelmet.needsUpdate = true;

const MAT_NIGHT = {
  camo: new THREE.MeshStandardMaterial({ map: nightTex, color: 0xe4e6ea, roughness: 0.9, metalness: 0.06 }),
  camoShade: new THREE.MeshStandardMaterial({ map: nightTex, color: 0xa2a8b0, roughness: 0.92, metalness: 0.06 }),
  helmet: new THREE.MeshStandardMaterial({ map: nightTexHelmet, color: 0x878d96, roughness: 0.54, metalness: 0.3 }),
  gear: new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.78, metalness: 0.16 }),
  gearLight: new THREE.MeshStandardMaterial({ color: 0x252a31, roughness: 0.8, metalness: 0.12 }),
  vest: new THREE.MeshStandardMaterial({ map: nightTex, color: 0x989ea7, roughness: 0.85, metalness: 0.1 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.96, metalness: 0 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x060708, roughness: 0.9, metalness: 0.02 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.74, metalness: 0.08 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.84, metalness: 0.05 }),
  holster: new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.72, metalness: 0.14 }),
  skin: MAT.skin,
  metal: new THREE.MeshStandardMaterial({ color: 0x24292f, roughness: 0.36, metalness: 0.86 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.44, metalness: 0.78 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.64, metalness: 0.16 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x08140f, roughness: 0.14, metalness: 0.5, emissive: 0x4dff9a, emissiveIntensity: 0.85 }),
  opticLens: new THREE.MeshBasicMaterial({ color: 0x9dff5a }),
  accent: MAT.accent,
  patch: new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.88, metalness: 0.08 }),
};

const NIGHT_MAP = new Map(Object.keys(MAT).filter((k) => MAT_NIGHT[k]).map((k) => [MAT[k], MAT_NIGHT[k]]));
const HIP_Y = 0.98;

/* ══════════════ Geometry helpers ══════════════ */
function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function addCable(parent, pts, radius, mat) {
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(pts[i][0], pts[i][1], pts[i][2]);
    const b = new THREE.Vector3(pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = addMesh(parent, cyl(radius, radius, len, 6), mat, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
  }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
const cap = (r, len, rs = 5, cs = 12) => new THREE.CapsuleGeometry(r, Math.max(0.004, len - r * 1.4), rs, cs);
const torus = (r, t, rs = 8, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);

function joint(name, parent, pos) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.order = 'YXZ';
  parent.add(g);
  return g;
}

/* ══════════════ Character build ══════════════ */
function buildCharacter() {
  const root = new THREE.Group();
  root.name = 'soldier';
  root.rotation.order = 'YXZ';

  const J = {};

  /* — pelvis / hips — */
  const hips = joint('hips', root, [0, HIP_Y, 0]);
  J.hips = hips;
  addMesh(hips, box(0.30, 0.185, 0.20), MAT.camo, [0, 0.0, 0]);
  addMesh(hips, sph(0.155), MAT.camo, [0, 0.04, 0], [0, 0, 0], [1.0, 0.55, 0.72]);
  addMesh(hips, box(0.332, 0.07, 0.228), MAT.gear, [0, 0.075, 0]);           // duty belt
  addMesh(hips, box(0.048, 0.05, 0.02), MAT.metal, [0, 0.075, 0.122]);       // buckle
  addMesh(hips, box(0.06, 0.085, 0.048), MAT.gearLight, [-0.135, 0.05, 0.112]);
  addMesh(hips, box(0.06, 0.085, 0.048), MAT.gearLight, [0.135, 0.05, 0.112]);
  addMesh(hips, box(0.115, 0.08, 0.055), MAT.gear, [0, 0.045, -0.13]);       // rear pouch
  addMesh(hips, cyl(0.038, 0.038, 0.11, 10), MAT.gearLight, [0.168, 0.03, -0.065]); // canteen
  addMesh(hips, box(0.03, 0.04, 0.02), MAT.accent, [0.0, 0.11, 0.115]);      // belt marker

  /* — lower torso — */
  const spine = joint('spine', hips, [0, 0.09, 0]);
  J.spine = spine;
  addMesh(spine, cyl(0.172, 0.155, 0.19, 10), MAT.camo, [0, 0.075, 0], [0, 0, 0], [1, 1, 0.68]);

  /* — chest / vest — */
  const chest = joint('chest', spine, [0, 0.19, 0]);
  J.chest = chest;
  addMesh(chest, cyl(0.218, 0.17, 0.32, 10), MAT.camo, [0, 0.075, 0], [0, 0, 0], [1, 1, 0.64]);
  addMesh(chest, cyl(0.072, 0.072, 0.40, 10), MAT.camo, [0, 0.192, 0], [0, 0, Math.PI / 2], [1, 1, 0.85]); // shoulder yoke
  addMesh(chest, box(0.335, 0.285, 0.045), MAT.vest, [0, 0.08, 0.125]);       // front plate carrier
  addMesh(chest, box(0.35, 0.30, 0.05), MAT.vest, [0, 0.075, -0.122]);        // back plate
  addMesh(chest, box(0.046, 0.19, 0.25), MAT.gearLight, [-0.17, 0.035, 0]);   // cummerbund
  addMesh(chest, box(0.046, 0.19, 0.25), MAT.gearLight, [0.17, 0.035, 0]);
  // shoulder straps
  for (const s of [-1, 1]) {
    addMesh(chest, box(0.062, 0.036, 0.30), MAT.vest, [s * 0.118, 0.236, 0.0]);
    addMesh(chest, box(0.066, 0.115, 0.03), MAT.vest, [s * 0.118, 0.185, 0.118]);
    addMesh(chest, box(0.066, 0.12, 0.03), MAT.vest, [s * 0.118, 0.185, -0.118]);
  }
  // mag pouches
  for (const x of [-0.102, 0, 0.102]) {
    addMesh(chest, box(0.072, 0.128, 0.056), MAT.gearLight, [x, -0.05, 0.175]);
    addMesh(chest, box(0.076, 0.036, 0.062), MAT.gear, [x, 0.004, 0.178]);
    addMesh(chest, box(0.012, 0.07, 0.008), MAT.gear, [x, -0.05, 0.205]);
  }
  // admin pouch + patch
  addMesh(chest, box(0.152, 0.095, 0.036), MAT.gearLight, [0, 0.112, 0.168]);
  addMesh(chest, box(0.062, 0.03, 0.01), MAT.patch, [-0.028, 0.122, 0.19]);
  addMesh(chest, box(0.02, 0.02, 0.01), MAT.accent, [0.042, 0.122, 0.19]);
  // radio + antenna
  addMesh(chest, box(0.058, 0.122, 0.04), MAT.gear, [0.148, 0.165, 0.135], [0, 0, -0.06]);
  addMesh(chest, cyl(0.006, 0.007, 0.2, 6), MAT.gear, [0.167, 0.295, 0.132], [0, 0, -0.1]);
  addMesh(chest, box(0.016, 0.014, 0.008), MAT.accent, [0.146, 0.204, 0.158]);
  // weapon sling across torso
  addMesh(chest, box(0.032, 0.46, 0.012), MAT.gear, [0, 0.055, 0.152], [0, 0, -0.62]);
  addMesh(chest, box(0.032, 0.46, 0.012), MAT.gear, [0, 0.055, -0.152], [0, 0, 0.62]);
  // small tourniquet / chemlight
  addMesh(chest, cyl(0.014, 0.014, 0.1, 8), MAT.accent, [-0.158, 0.15, 0.05], [0.5, 0, 0.08]);

  /* — neck & head — */
  // trapezius slopes + stand collar blend the neck into the shoulders
  for (const s of [-1, 1]) {
    addMesh(chest, sph(0.066, 18, 12), MAT.camo, [s * 0.098, 0.22, -0.018], [0.05, 0, -s * 0.3], [1.48, 0.62, 1.02]);
  }
  addMesh(chest, cyl(0.062, 0.08, 0.05, 18), MAT.camo, [0, 0.252, -0.004], [0.06, 0, 0], [1, 1, 0.92]);
  addMesh(chest, torus(0.058, 0.007, 6, 26), MAT.camoShade, [0, 0.272, -0.006], [Math.PI / 2 + 0.06, 0.02, 0.02], [1, 0.94, 1]);

  const neck = joint('neck', chest, [0, 0.262, 0]);
  J.neck = neck;
  // balaclava-covered neck, tapered and slightly oval with a natural forward set
  addMesh(neck, cyl(0.052, 0.067, 0.104, 18), MAT.fabric, [0, 0.034, -0.004], [0.08, 0, 0], [1.0, 1.0, 0.94]);
  addMesh(neck, sph(0.062, 16, 12), MAT.fabric, [0, -0.008, 0.0], [0, 0, 0], [1.1, 0.72, 1.02]);
  // neck gaiter folds (woodland camo / black depending on loadout)
  addMesh(neck, torus(0.06, 0.013, 8, 26), MAT.camoShade, [0, 0.016, -0.005], [Math.PI / 2 + 0.07, 0.03, 0.035], [1, 0.94, 1]);
  addMesh(neck, torus(0.057, 0.012, 8, 26), MAT.camoShade, [0, 0.038, -0.007], [Math.PI / 2 - 0.05, -0.04, -0.03], [1, 0.94, 1]);
  addMesh(neck, torus(0.058, 0.011, 7, 24), MAT.camo, [0.004, 0.027, -0.003], [Math.PI / 2 + 0.02, 0.06, 0.16], [1, 0.93, 1]);
  addMesh(neck, box(0.022, 0.014, 0.012), MAT.gear, [0.008, 0.022, 0.062]);

  const head = joint('head', neck, [0, 0.07, 0]);
  J.head = head;
  addMesh(head, sph(0.103, 20, 16), MAT.fabric, [0, 0.085, 0], [0, 0, 0], [0.94, 1.06, 1.0]); // balaclava
  addMesh(head, sph(0.072, 14, 10), MAT.gear, [0, 0.038, 0.052], [0, 0, 0], [1.05, 0.62, 0.8]); // face mask
  // day goggles (worn with the woodland helmet)
  const gogglesDay = new THREE.Group();
  gogglesDay.name = 'dayGoggles';
  head.add(gogglesDay);
  addMesh(gogglesDay, box(0.158, 0.06, 0.036), MAT.gear, [0, 0.108, 0.079]);
  for (const s of [-1, 1]) {
    addMesh(gogglesDay, cyl(0.030, 0.030, 0.016, 16), MAT.gear, [s * 0.042, 0.108, 0.096], [Math.PI / 2, 0, 0]);
    addMesh(gogglesDay, cyl(0.0235, 0.0235, 0.018, 16), MAT.lens, [s * 0.042, 0.108, 0.099], [Math.PI / 2, 0, 0]);
    addMesh(gogglesDay, box(0.02, 0.036, 0.085), MAT.gear, [s * 0.099, 0.108, 0.012]);
  }
  // helmet shell (material swaps between woodland and black)
  addMesh(head, new THREE.SphereGeometry(0.136, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.60), MAT.helmet, [0, 0.152, 0], [0, 0, 0], [1.0, 1.0, 1.05]);
  addMesh(head, torus(0.129, 0.010, 6, 28), MAT.gear, [0, 0.133, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1]);
  for (const s of [-1, 1]) addMesh(head, box(0.02, 0.036, 0.125), MAT.gear, [s * 0.127, 0.172, 0.0]);
  addMesh(head, box(0.06, 0.052, 0.045), MAT.gearLight, [0, 0.208, 0.112]);  // NVG shroud
  addMesh(head, box(0.036, 0.028, 0.035), MAT.gear, [0, 0.21, 0.132]);
  addMesh(head, box(0.09, 0.075, 0.045), MAT.gearLight, [0, 0.172, -0.128]); // counterweight
  addMesh(head, box(0.05, 0.024, 0.012), MAT.patch, [0.103, 0.185, 0.02], [0, 0, -0.35]);
  // headset + boom mic
  for (const s of [-1, 1]) addMesh(head, cyl(0.043, 0.043, 0.034, 14), MAT.gear, [s * 0.121, 0.078, 0.0], [0, 0, Math.PI / 2]);
  addMesh(head, box(0.011, 0.011, 0.105), MAT.gear, [0.083, 0.045, 0.065], [0.25, 0.35, 0]);
  addMesh(head, sph(0.017, 8, 6), MAT.rubber, [0.058, 0.027, 0.112]);

  /* — night-vision helmet rig (shown on the black outfit) — */
  const nvg = new THREE.Group();
  nvg.name = 'nvgHelmet';
  nvg.visible = false;
  head.add(nvg);
  // rear battery pack + retention straps + side strobe
  addMesh(nvg, box(0.092, 0.062, 0.05), MAT.gearLight, [0, 0.224, -0.088]);
  addMesh(nvg, box(0.032, 0.022, 0.012), MAT.accent, [0.026, 0.238, -0.062]);
  for (const s of [-1, 1]) addMesh(nvg, box(0.018, 0.09, 0.014), MAT.gear, [s * 0.034, 0.206, -0.106], [0.28, 0, 0]);
  addMesh(nvg, box(0.02, 0.034, 0.026), MAT.gear, [-0.132, 0.19, 0.02]);
  addMesh(nvg, box(0.008, 0.012, 0.012), MAT.accent, [-0.144, 0.2, 0.028]);
  // power cable from battery to the front mount
  addCable(nvg, [
    [0.046, 0.228, -0.075], [0.099, 0.24, -0.036], [0.109, 0.24, 0.025],
    [0.086, 0.23, 0.084], [0.046, 0.216, 0.122], [0.026, 0.206, 0.142],
  ], 0.0055, MAT.rubber);
  // mount arm from the shroud down to the bridge
  addMesh(nvg, box(0.044, 0.024, 0.08), MAT.darkMetal, [0, 0.204, 0.136], [-0.3, 0, 0]);
  addMesh(nvg, box(0.03, 0.07, 0.03), MAT.gearLight, [0, 0.172, 0.162], [-0.34, 0, 0]);
  addMesh(nvg, cyl(0.021, 0.021, 0.092, 12), MAT.metal, [0, 0.148, 0.172], [0, 0, Math.PI / 2]);
  addMesh(nvg, box(0.19, 0.03, 0.052), MAT.gear, [0, 0.138, 0.193]);
  addMesh(nvg, box(0.062, 0.038, 0.04), MAT.darkMetal, [0, 0.15, 0.16]);
  // quad panoramic image-intensifier tubes
  const tubeX = [-0.085, -0.029, 0.029, 0.085];
  for (let i = 0; i < tubeX.length; i++) {
    const tx = tubeX[i];
    addMesh(nvg, cyl(0.022, 0.019, 0.032, 12), MAT.darkMetal, [tx, 0.117, 0.176], [Math.PI / 2, 0, 0]);
    addMesh(nvg, cyl(0.027, 0.025, 0.082, 16), MAT.gear, [tx, 0.117, 0.226], [Math.PI / 2, 0, 0]);
    addMesh(nvg, cyl(0.031, 0.031, 0.024, 16), MAT.darkMetal, [tx, 0.117, 0.263], [Math.PI / 2, 0, 0]);
    addMesh(nvg, torus(0.028, 0.0045, 6, 20), MAT.metal, [tx, 0.117, 0.276]);
    addMesh(nvg, cyl(0.0235, 0.0235, 0.008, 16), MAT.nvgLens, [tx, 0.117, 0.274], [Math.PI / 2, 0, 0]);
    addMesh(nvg, cyl(0.0115, 0.0115, 0.008, 14), MAT.nvgLensDim, [tx, 0.117, 0.278], [Math.PI / 2, 0, 0]);
    addMesh(nvg, torus(0.024, 0.004, 6, 16), MAT.metal, [tx, 0.117, 0.183]);
    if (i === 0 || i === tubeX.length - 1) {
      // outer tube bridge + adjustment knob
      const sx = i === 0 ? -1 : 1;
      addMesh(nvg, box(0.03, 0.038, 0.034), MAT.gearLight, [tx + sx * 0.034, 0.117, 0.212]);
      addMesh(nvg, cyl(0.012, 0.012, 0.018, 10), MAT.metal, [tx + sx * 0.052, 0.128, 0.216], [0, 0, Math.PI / 2]);
    }
  }
  // retention bungee across the bridge
  addCable(nvg, [[-0.075, 0.155, 0.2], [0, 0.16, 0.206], [0.075, 0.155, 0.2]], 0.0035, MAT.rubber);

  /* — arms — */
  function buildArm(side, tag) {
    const shoulder = joint('shoulder' + tag, chest, [side * 0.232, 0.196, 0]);
    addMesh(shoulder, sph(0.08, 16, 12), MAT.camo, [0, 0, 0], [0, 0, 0], [1.05, 0.95, 1.05]);
    addMesh(shoulder, sph(0.084, 16, 12), MAT.gear, [0, 0.008, 0], [0, 0, 0], [1.02, 0.62, 1.04]); // shoulder pad
    addMesh(shoulder, cap(0.06, 0.30), MAT.camo, [0, -0.15, 0]);
    // unit patch on outer sleeve
    addMesh(shoulder, box(0.012, 0.07, 0.062), MAT.patch, [side * 0.062, -0.085, 0]);
    addMesh(shoulder, box(0.008, 0.022, 0.026), MAT.accent, [side * 0.069, -0.085, 0]);

    const elbow = joint('elbow' + tag, shoulder, [0, -0.30, 0]);
    addMesh(elbow, sph(0.06, 14, 10), MAT.camo, [0, 0, 0]);
    addMesh(elbow, sph(0.064, 14, 10), MAT.gear, [0, -0.004, 0.012], [0, 0, 0], [0.98, 0.98, 0.78]);
    addMesh(elbow, box(0.072, 0.07, 0.028), MAT.rubber, [0, -0.004, 0.062]);
    addMesh(elbow, cap(0.05, 0.27), MAT.camo, [0, -0.135, 0]);
    addMesh(elbow, cyl(0.054, 0.048, 0.06, 12), MAT.camoShade, [0, -0.252, 0]);
    if (side > 0) {
      addMesh(elbow, box(0.022, 0.038, 0.055), MAT.gear, [0.052, -0.2, 0.0]);   // wrist compass
      addMesh(elbow, box(0.006, 0.02, 0.026), MAT.accent, [0.064, -0.196, 0.0]);
    }

    const wrist = joint('wrist' + tag, elbow, [0, -0.27, 0]);
    addMesh(wrist, cyl(0.057, 0.052, 0.058, 12), MAT.glove, [0, 0.004, 0]);
    addMesh(wrist, box(0.073, 0.095, 0.084), MAT.glove, [0, -0.052, 0]);
    addMesh(wrist, box(0.076, 0.048, 0.08), MAT.gear, [0, -0.102, 0.004]);
    addMesh(wrist, box(0.02, 0.036, 0.06), MAT.gearLight, [-side * 0.034, -0.058, 0.018], [0, 0, side * 0.25]);
    const tip = new THREE.Object3D();
    tip.position.set(0, -0.132, 0);
    wrist.add(tip);
    return { shoulder, elbow, wrist, tip };
  }
  const armL = buildArm(1, 'L');
  const armR = buildArm(-1, 'R');
  Object.assign(J, {
    shoulderL: armL.shoulder, elbowL: armL.elbow, wristL: armL.wrist,
    shoulderR: armR.shoulder, elbowR: armR.elbow, wristR: armR.wrist,
  });

  /* — legs — */
  function buildLeg(side, tag) {
    const thigh = joint('hip' + tag, hips, [side * 0.105, -0.03, 0]);
    addMesh(thigh, sph(0.09, 16, 12), MAT.camo, [0, 0, 0]);
    addMesh(thigh, cap(0.088, 0.44), MAT.camo, [0, -0.22, 0]);
    addMesh(thigh, box(0.036, 0.135, 0.108), MAT.camoShade, [side * 0.078, -0.185, 0.006]);
    addMesh(thigh, box(0.042, 0.036, 0.114), MAT.gear, [side * 0.079, -0.12, 0.006]);

    if (side < 0) {
      // drop-leg holster with holstered sidearm (visible in every pose)
      addMesh(thigh, box(0.03, 0.115, 0.022), MAT.gear, [-0.094, -0.075, 0.004]);
      addMesh(thigh, box(0.115, 0.026, 0.118), MAT.gear, [-0.01, -0.09, 0.004]);
      addMesh(thigh, box(0.12, 0.026, 0.12), MAT.gear, [-0.01, -0.225, 0.004]);
      addMesh(thigh, box(0.052, 0.175, 0.082), MAT.holster, [-0.108, -0.165, 0.012], [0, 0, 0.05]);
      addMesh(thigh, box(0.038, 0.09, 0.046), MAT.polymer, [-0.112, -0.068, -0.024], [0.22, 0, 0.05]);
      addMesh(thigh, box(0.042, 0.034, 0.105), MAT.metal, [-0.113, -0.022, 0.006], [0, 0, 0.05]);
      addMesh(thigh, box(0.012, 0.032, 0.02), MAT.accent, [-0.135, -0.145, 0.018]);
    }

    const knee = joint('knee' + tag, thigh, [0, -0.44, 0]);
    addMesh(knee, sph(0.074, 14, 10), MAT.camo, [0, 0, 0]);
    addMesh(knee, box(0.088, 0.104, 0.05), MAT.gear, [0, 0.0, 0.05]);
    addMesh(knee, box(0.072, 0.074, 0.022), MAT.rubber, [0, 0.0, 0.086]);

    // the shin meshes belong to the knee joint so rotating the knee swings them
    const shin = knee;
    addMesh(shin, cap(0.065, 0.43), MAT.camo, [0, -0.215, 0]);
    addMesh(shin, cyl(0.07, 0.073, 0.09, 12), MAT.camoShade, [0, -0.38, 0]);

    const ankle = joint('ankle' + tag, knee, [0, -0.43, 0]);
    addMesh(ankle, cyl(0.066, 0.07, 0.09, 12), MAT.boot, [0, 0.035, 0.0]);
    addMesh(ankle, box(0.094, 0.1, 0.17), MAT.boot, [0, -0.02, 0.035]);
    addMesh(ankle, box(0.102, 0.078, 0.115), MAT.boot, [0, -0.035, 0.146]);
    addMesh(ankle, box(0.108, 0.03, 0.278), MAT.rubber, [0, -0.072, 0.072]);
    addMesh(ankle, box(0.1, 0.028, 0.06), MAT.rubber, [0, -0.052, -0.045]);
    for (let i = 0; i < 3; i++) {
      addMesh(ankle, box(0.056, 0.009, 0.014), MAT.gearLight, [0, 0.021 - i * 0.016, 0.078 + i * 0.026], [0.45, 0, 0]);
    }
    const toe = new THREE.Object3D();
    toe.position.set(0, -0.045, 0.17);
    ankle.add(toe);
    return { thigh, knee, shin, ankle, toe };
  }
  const legL = buildLeg(1, 'L');
  const legR = buildLeg(-1, 'R');
  Object.assign(J, {
    hipL: legL.thigh, kneeL: legL.knee, ankleL: legL.ankle,
    hipR: legR.thigh, kneeR: legR.knee, ankleR: legR.ankle,
  });

  /* — markers — */
  const M = {
    head: new THREE.Object3D(),
    chest: new THREE.Object3D(),
    handTipL: armL.tip,
    handTipR: armR.tip,
    toeL: legL.toe,
    toeR: legR.toe,
  };
  M.head.position.set(0, 0.14, 0); head.add(M.head);
  M.chest.position.set(0, 0.16, 0); chest.add(M.chest);

  return { root, J, M, arms: { L: armL, R: armR }, legs: { L: legL, R: legR }, nvg, gogglesDay };
}
function buildRifleMagazine() {
  const mag = new THREE.Group();
  mag.name = 'magazine';
  addMesh(mag, box(0.04, 0.142, 0.072), MAT.darkMetal, [0, -0.078, 0.0], [-0.12, 0, 0]);
  addMesh(mag, box(0.042, 0.03, 0.074), MAT.polymer, [0, -0.155, 0.012], [-0.2, 0, 0]);
  addMesh(mag, box(0.044, 0.012, 0.078), MAT.gear, [0, -0.171, 0.014], [-0.2, 0, 0]);
  addMesh(mag, box(0.043, 0.016, 0.05), MAT.metal, [0, -0.035, 0.004], [-0.12, 0, 0]);
  return mag;
}

function buildRifle() {
  const g = new THREE.Group();
  g.name = 'rifle';

  // receiver group
  addMesh(g, box(0.058, 0.098, 0.34), MAT.metal, [0, 0.052, 0.03]);
  addMesh(g, box(0.062, 0.036, 0.17), MAT.darkMetal, [0, 0.006, 0.015]);
  addMesh(g, box(0.046, 0.026, 0.37), MAT.darkMetal, [0, 0.113, 0.035]);
  for (let i = 0; i < 12; i++) addMesh(g, box(0.05, 0.011, 0.017), MAT.metal, [0, 0.131, -0.155 + i * 0.034]);
  addMesh(g, box(0.008, 0.03, 0.072), MAT.polymer, [0.031, 0.07, 0.064]);   // ejection port
  addMesh(g, box(0.012, 0.012, 0.046), MAT.accent, [0.034, 0.036, -0.03], [0.35, 0, 0]); // selector
  addMesh(g, box(0.064, 0.016, 0.038), MAT.darkMetal, [0, 0.102, -0.09]);     // charging handle
  addMesh(g, box(0.022, 0.03, 0.024), MAT.metal, [-0.036, 0.07, -0.01]);     // bolt catch

  // compact stock (butt pad rear face sits at z = -0.304)
  addMesh(g, cyl(0.021, 0.021, 0.15, 10), MAT.metal, [0, 0.058, -0.185], [Math.PI / 2, 0, 0]);
  addMesh(g, box(0.052, 0.052, 0.055), MAT.darkMetal, [0, 0.062, -0.165]);
  addMesh(g, box(0.05, 0.108, 0.118), MAT.polymer, [0, 0.036, -0.224]);
  addMesh(g, box(0.044, 0.026, 0.088), MAT.polymer, [0, 0.1, -0.214]);
  addMesh(g, box(0.058, 0.13, 0.024), MAT.rubber, [0, 0.03, -0.292]);

  // grip + trigger guard
  addMesh(g, box(0.04, 0.118, 0.056), MAT.polymer, [0, -0.045, -0.05], [0.28, 0, 0]);
  addMesh(g, box(0.044, 0.016, 0.062), MAT.darkMetal, [0, -0.106, -0.066], [0.28, 0, 0]);
  addMesh(g, box(0.016, 0.01, 0.09), MAT.darkMetal, [0, -0.03, 0.032]);
  addMesh(g, box(0.011, 0.034, 0.014), MAT.metal, [0, -0.014, 0.028], [-0.2, 0, 0]);

  // magazine (removable)
  const mag = buildRifleMagazine();
  mag.position.set(0, -0.005, 0.092);
  g.add(mag);
  g.userData.mag = mag;
  addMesh(g, box(0.07, 0.035, 0.085), MAT.darkMetal, [0, -0.026, 0.092]);      // mag well lip

  // handguard
  addMesh(g, box(0.058, 0.082, 0.3), MAT.polymer, [0, 0.052, 0.34]);
  addMesh(g, box(0.044, 0.016, 0.29), MAT.darkMetal, [0, 0.1, 0.34]);
  for (let i = 0; i < 8; i++) addMesh(g, box(0.048, 0.01, 0.016), MAT.metal, [0, 0.112, 0.215 + i * 0.036]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) addMesh(g, box(0.006, 0.022, 0.064), MAT.darkMetal, [s * 0.03, 0.055, 0.255 + i * 0.078]);
  }
  addMesh(g, box(0.03, 0.014, 0.25), MAT.darkMetal, [0, 0.007, 0.34]);
  // angled foregrip
  addMesh(g, box(0.04, 0.092, 0.046), MAT.polymer, [0, -0.025, 0.245], [-0.14, 0, 0]);
  addMesh(g, box(0.044, 0.018, 0.05), MAT.darkMetal, [0, -0.07, 0.252], [-0.14, 0, 0]);

  // barrel + muzzle
  addMesh(g, cyl(0.011, 0.011, 0.24, 10), MAT.darkMetal, [0, 0.058, 0.56], [Math.PI / 2, 0, 0]);
  addMesh(g, box(0.032, 0.036, 0.055), MAT.metal, [0, 0.074, 0.485]);
  addMesh(g, cyl(0.02, 0.022, 0.078, 12), MAT.metal, [0, 0.058, 0.7], [Math.PI / 2, 0, 0]);
  addMesh(g, cyl(0.014, 0.014, 0.01, 12), MAT.rubber, [0, 0.058, 0.743], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) addMesh(g, box(0.044, 0.007, 0.012), MAT.rubber, [0, 0.058, 0.685 + i * 0.018]);

  // optic
  addMesh(g, box(0.044, 0.026, 0.085), MAT.darkMetal, [0, 0.143, 0.045]);
  addMesh(g, box(0.036, 0.036, 0.026), MAT.darkMetal, [0, 0.165, 0.014]);
  addMesh(g, box(0.036, 0.036, 0.026), MAT.darkMetal, [0, 0.165, 0.076]);
  addMesh(g, cyl(0.029, 0.029, 0.095, 16), MAT.metal, [0, 0.178, 0.045], [Math.PI / 2, 0, 0]);
  addMesh(g, torus(0.03, 0.006, 6, 20), MAT.darkMetal, [0, 0.178, 0.094]);
  addMesh(g, torus(0.03, 0.006, 6, 20), MAT.darkMetal, [0, 0.178, -0.004]);
  addMesh(g, cyl(0.023, 0.023, 0.005, 16), MAT.opticLens, [0, 0.178, -0.006], [Math.PI / 2, 0, 0]);
  addMesh(g, cyl(0.023, 0.023, 0.005, 16), MAT.lens, [0, 0.178, 0.095], [Math.PI / 2, 0, 0]);
  addMesh(g, cyl(0.011, 0.011, 0.022, 10), MAT.metal, [0, 0.211, 0.045]);
  addMesh(g, box(0.026, 0.036, 0.028), MAT.darkMetal, [0, 0.134, 0.452]);    // folded front sight
  addMesh(g, box(0.02, 0.052, 0.02), MAT.darkMetal, [0, 0.145, 0.452]);
  // laser / illuminator
  addMesh(g, box(0.036, 0.042, 0.088), MAT.polymer, [-0.044, 0.052, 0.4]);
  addMesh(g, cyl(0.012, 0.012, 0.008, 10), MAT.accent, [-0.044, 0.052, 0.446], [Math.PI / 2, 0, 0]);
  // suppressor-style brake ring accent
  addMesh(g, cyl(0.024, 0.024, 0.008, 12), MAT.darkMetal, [0, 0.058, 0.666], [Math.PI / 2, 0, 0]);

  return g;
}
/* ══════════════ Pose math helpers ══════════════ */
const TAU = Math.PI * 2;
const G_RELEASE = 0.60;

const RIFLE_GRIPS = {
  R: { pos: [0, 0.02, -0.032], rot: [-68, 0, 0] },
  L: { pos: [0, 0.008, 0.215], rot: [-80, 0, 0] },
};
// rear face of the compact butt pad, in rifle-local space
const RIFLE_BUTT = [0, 0.03, -0.304];
const PISTOL_GRIPS = {
  R: { pos: [0, 0.018, -0.032], rot: [-72, 0, 0] },
  L: { pos: [-0.006, -0.012, -0.05], rot: [-58, -16, -20] },
};

const _qTmp = new THREE.Quaternion();
const _eTmp = new THREE.Euler();
const _vTmp = new THREE.Vector3();

function weaponPoint(pos, rot, local) {
  _eTmp.set(rot[0] * D2R, rot[1] * D2R, rot[2] * D2R, 'YXZ');
  _qTmp.setFromEuler(_eTmp);
  _vTmp.set(local[0], local[1], local[2]).applyQuaternion(_qTmp);
  return [pos[0] + _vTmp.x, pos[1] + _vTmp.y, pos[2] + _vTmp.z];
}

function mix3(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

function bez3(a, b, c, u) {
  const v = 1 - u;
  const w0 = v * v, w1 = 2 * v * u, w2 = u * u;
  return [a[0] * w0 + b[0] * w1 + c[0] * w2, a[1] * w0 + b[1] * w1 + c[1] * w2, a[2] * w0 + b[2] * w1 + c[2] * w2];
}

function poseQuat(arr) {
  _eTmp.set(arr[0] * D2R, arr[1] * D2R, arr[2] * D2R, 'YXZ');
  return new THREE.Quaternion().setFromEuler(_eTmp);
}

/**
 * Places the rifle so its butt pad sits against the right shoulder pocket.
 * The butt contact point is derived from the current torso pose, so the stock
 * stays shouldered (and never sinks into the chest) in every animation phase.
 */
function rifleShouldered(out, wr, opts = {}) {
  const diff = opts.diff || [0.03, -0.05, 0.035];
  const fore = opts.fore || RIFLE_GRIPS.L.pos;
  const qH = poseQuat(out.hips);
  const qS = poseQuat(out.spine);
  const qC = poseQuat(out.chest);
  const qHS = qH.clone().multiply(qS);
  const qHSC = qHS.clone().multiply(qC);

  const chestPos = new THREE.Vector3(0, out.hipsY, 0)
    .add(new THREE.Vector3(0, 0.09, 0).applyQuaternion(qH))
    .add(new THREE.Vector3(0, 0.19, 0).applyQuaternion(qHS));
  const shoulderR = new THREE.Vector3(-0.232, 0.196, 0).applyQuaternion(qHSC).add(chestPos);
  const butt = shoulderR.add(new THREE.Vector3(diff[0], diff[1], diff[2]));

  const qW = poseQuat(wr);
  const buttLocal = new THREE.Vector3(RIFLE_BUTT[0], RIFLE_BUTT[1], RIFLE_BUTT[2]).applyQuaternion(qW);
  const wp = butt.sub(buttLocal);

  out.weaponPos = [wp.x, wp.y, wp.z];
  out.weaponRot = [wr[0], wr[1], wr[2]];
  out.handR = weaponPoint(out.weaponPos, out.weaponRot, RIFLE_GRIPS.R.pos);
  out.handL = weaponPoint(out.weaponPos, out.weaponRot, fore);
  out.followR = 1;
  out.followL = 1;
  out.weaponVisible = true;
  return out;
}

function holdWeapon(out, weapon, wp, wr) {
  const grips = weapon === 'pistol' ? PISTOL_GRIPS : RIFLE_GRIPS;
  out.weaponPos = [wp[0], wp[1], wp[2]];
  out.weaponRot = [wr[0], wr[1], wr[2]];
  out.handR = weaponPoint(wp, wr, grips.R.pos);
  out.handL = weaponPoint(wp, wr, grips.L.pos);
  out.followR = 1;
  out.followL = 1;
  return out;
}

function makePose(weapon) {
  const out = {
    root: [0, 0, 0, 0, 8, 0],
    hipsY: 0.968,
    hips: [2, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0], head: [-3, 0, 0],
    thighL: [-12, -4, 4], kneeL: [18], ankleL: [-6, 0],
    thighR: [8, 5, -4], kneeR: [12], ankleR: [-20, 0],
    weaponPos: [-0.055, 1.335, 0.135], weaponRot: [-1, 0, 0],
    handL: [-0.05, 1.34, 0.42], handR: [-0.05, 1.35, 0.13],
    poleL: [0.95, -0.55, -0.05], poleR: [-0.9, -0.35, -0.5],
    followL: 1, followR: 1,
    weaponVisible: true,
    ammo: weapon === 'pistol' ? 15 : 30,
    phaseTag: 0,
  };
  if (weapon === 'pistol') {
    holdWeapon(out, 'pistol', [-0.025, 1.365, 0.41], [-1, 0, 0]);
    out.poleR = [-0.8, -0.6, -0.35];
    out.poleL = [0.85, -0.6, -0.2];
  } else {
    holdWeapon(out, 'rifle', [-0.055, 1.335, 0.135], [-1, 0, 0]);
  }
  return out;
}

/* ══════════════ 01 · 站姿据枪 ══════════════ */
function evalStand(weapon, t, dur) {
  const out = makePose(weapon);
  const w = (t / dur) * TAU;
  const b = Math.sin(w);
  const s2 = Math.sin(w + 0.7);
  out.root = [0, 0, 0, 0, 4, 0];
  out.hipsY = 0.968 + 0.002 * b;
  out.thighL = [-13, -4, 4]; out.kneeL = [20]; out.ankleL = [-7, 0];
  out.thighR = [8, 5, -4]; out.kneeR = [12]; out.ankleR = [-20, 0];

  if (weapon === 'pistol') {
    out.hips = [2, -4, 0];
    out.spine = [3 + 0.5 * b, -2, 0];
    out.chest = [2 + 0.6 * b, -3, 0];
    out.neck = [-1, 3, 0];
    out.head = [-3.5, 5, 0];
    holdWeapon(out, weapon, [-0.03, 1.365 + 0.004 * b, 0.54 + 0.003 * s2], [-1 + 0.4 * b, 4, 0]);
    out.poleR = [-0.8, -0.5, -0.45];
    out.poleL = [0.9, -0.5, 0.05];
    out.ammo = 15;
  } else {
    // bladed stance: chest turns right while the stock stays seated in the shoulder pocket
    out.hips = [2, -10, 0];
    out.spine = [3 + 0.5 * b, -6, 0];
    out.chest = [2 + 0.6 * b, -10, 0];
    out.neck = [-1, 12, 0];
    out.head = [-3.5, 22, 0];
    rifleShouldered(out, [-1 + 0.6 * b, 12, 0]);
    out.ammo = 30;
  }
  return out;
}
/* ══════════════ 04 · 行走 ══════════════ */
function evalWalk(weapon, t, dur) {
  const out = makePose(weapon);
  const p = (t / dur) * TAU;
  const s = Math.sin(p), c = Math.cos(p);
  out.root = [0, 0, 0, 0, 6, 0];
  out.hipsY = 0.965 + 0.02 * Math.cos(2 * p);

  const A = 26, K = 44, bias = -3;
  const tL = bias - A * s, kL = 6 + K * Math.pow(Math.max(0, c), 1.25);
  const tR = bias + A * s, kR = 6 + K * Math.pow(Math.max(0, -c), 1.25);
  out.thighL = [tL, -4 * s, 4]; out.kneeL = [kL]; out.ankleL = [-(tL + kL) * 0.55 - 2, 0];
  out.thighR = [tR, 4 * s, -4]; out.kneeR = [kR]; out.ankleR = [-(tR + kR) * 0.55 - 2, 0];

  const bob = 0.018 * Math.cos(2 * p);
  if (weapon === 'pistol') {
    out.hips = [3, -3, 0];
    out.spine = [3, 1.5 * s, 0];
    out.chest = [2, 4 * s, 0];
    out.neck = [-2, -1.5 * s, 0];
    out.head = [-5, -3 * s, 0];
    holdWeapon(out, weapon, [-0.04 + 0.008 * s, 1.28 + bob, 0.40 + 0.012 * s], [14 + 1.5 * Math.sin(2 * p), 3, 2 * s]);
    out.poleR = [-0.9, -0.5, -0.3]; out.poleL = [0.9, -0.5, 0.05];
    out.ammo = 15;
  } else {
    out.hips = [3, -10 - 4 * s, 0];
    out.spine = [3, -5 + 1.5 * s, 0];
    out.chest = [2, -6 + 5 * s, 0];
    out.neck = [-2, 8 - 2 * s, 0];
    out.head = [-5, 14 - 4 * s, 0];
    // butt stays in the shoulder while the muzzle sweeps low across the body
    rifleShouldered(out, [36 + 2 * Math.sin(2 * p), 26 + 2 * s, 3 * s]);
    out.poleR = [-0.9, -0.5, -0.35]; out.poleL = [0.92, -0.55, 0.0];
    out.ammo = 30;
  }
  return out;
}
/* ══════════════ 07 · 奔跑 ══════════════ */
function evalRun(weapon, t, dur) {
  const out = makePose(weapon);
  const p = (t / dur) * TAU;
  const s = Math.sin(p), c = Math.cos(p);
  out.root = [0, 0, 0, 0, 5, 0];
  out.hipsY = 1.0 - 0.03 * Math.cos(2 * p);

  const tL = -40 * s - 6, kL = 14 + 92 * Math.pow(Math.max(0, c), 1.2);
  const tR = 40 * s - 6, kR = 14 + 92 * Math.pow(Math.max(0, -c), 1.2);
  out.thighL = [tL, -5 * s, 4]; out.kneeL = [kL]; out.ankleL = [-(tL + kL) * 0.55 + 10, 0];
  out.thighR = [tR, 5 * s, -4]; out.kneeR = [kR]; out.ankleR = [-(tR + kR) * 0.55 + 10, 0];

  const bob = 0.03 * Math.cos(2 * p + 0.6);
  if (weapon === 'pistol') {
    out.hips = [10, -3 - 2 * s, 0];
    out.spine = [8, 1.5 * s, 0];
    out.chest = [5, 4 * s, 0];
    out.neck = [-6, -1.5 * s, 0];
    out.head = [-11, -3 * s, 0];
    holdWeapon(out, weapon, [-0.03 + 0.008 * s, 1.30 + bob * 0.7, 0.43 + 0.03 * s], [10 + 2 * Math.sin(2 * p), 4, 3 * s]);
    out.poleR = [-0.9, -0.45, -0.45]; out.poleL = [0.9, -0.5, 0.0];
    out.ammo = 15;
  } else {
    out.hips = [10, -10 - 5 * s, 0];
    out.spine = [8, -5 + 2 * s, 0];
    out.chest = [5, -6 + 6 * s, 0];
    out.neck = [-6, 8 - 2.5 * s, 0];
    out.head = [-11, 14 - 5 * s, 0];
    rifleShouldered(out, [34 + 4 * Math.sin(2 * p + 0.4), 28 + 3 * s, 5 * s]);
    out.poleR = [-0.9, -0.5, -0.4]; out.poleL = [0.95, -0.5, 0.0];
    out.ammo = 30;
  }
  return out;
}

/* ══════════════ Soldier runtime ══════════════ */
const ARR_KEYS = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR', 'handL', 'handR', 'poleL', 'poleR', 'weaponPos', 'weaponRot'];
const SCALAR_KEYS = ['hipsY', 'followL', 'followR'];

function clonePose(p) {
  const out = {};
  for (const k of ARR_KEYS) out[k] = p[k].slice();
  for (const k of SCALAR_KEYS) out[k] = p[k];
  return out;
}

function blendPose(cur, tgt, k) {
  for (const key of ARR_KEYS) {
    const a = cur[key], b = tgt[key];
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
  }
  for (const key of SCALAR_KEYS) cur[key] += (tgt[key] - cur[key]) * k;
}

const IK_L1 = 0.30, IK_L2 = 0.27;
const _vS = new THREE.Vector3(), _vT = new THREE.Vector3(), _vDir = new THREE.Vector3(), _vE = new THREE.Vector3();
const _vPole = new THREE.Vector3(), _vUp = new THREE.Vector3(), _vFore = new THREE.Vector3();
const _DOWN = new THREE.Vector3(0, -1, 0);
const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
const _qWeaponWorld = new THREE.Quaternion(), _qRootWorld = new THREE.Quaternion();

function qDeg(rot) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * D2R, rot[1] * D2R, rot[2] * D2R, 'YXZ'));
}

function setRot(jointObj, arr, order = 'YXZ') {
  jointObj.rotation.set(arr[0] * D2R, arr[1] * D2R, arr[2] * D2R, order);
}

export class Soldier {
  constructor(opts = {}) {
    this.rig = buildCharacter();
    this.root = this.rig.root;
    this.rifle = buildRifle();
    this.root.add(this.rifle);
    const night = !!opts.night;
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.skinDay) {
        o.userData.skinDay = o.material;
        o.userData.skinNight = NIGHT_MAP.get(o.material) || o.material;
      }
      if (night) o.material = o.userData.skinNight;
      o.castShadow = false;
      o.receiveShadow = false;
    });
    this.pose = clonePose(evalStand('rifle', 0, 1));
    this.phase = 0;
    this.yaw = 0;
    this.x = 0; this.y = 0; this.z = 0;
    this.dead = false;
    this.deadT = 0;
    this.fireKick = 0;
    this.aimPitch = 0;
    this.applyPose(this.pose);
  }

  setTransform(x, y, z, yaw) {
    this.x = x; this.y = y; this.z = z; this.yaw = yaw;
  }

  triggerFire() {
    this.fireKick = 1;
  }

  muzzleWorld(out) {
    this.root.updateMatrixWorld(true);
    return out.set(-0.055, 1.44, 0.9).applyMatrix4(this.root.matrixWorld);
  }

  update(dt, moveSpeed = 0) {
    if (this.dead) {
      this.deadT = Math.min(1, this.deadT + dt * 2.6);
    } else {
      this.deadT = Math.max(0, this.deadT - dt * 4);
      const moving = moveSpeed > 0.25;
      if (moving) this.phase = (this.phase + dt * (moveSpeed > 5.2 ? 1.5 : 1.05)) % 1;
      const target = moveSpeed > 5.2
        ? evalRun('rifle', this.phase, 1)
        : moving ? evalWalk('rifle', this.phase, 1) : evalStand('rifle', this.phase, 1);
      const k = 1 - Math.exp(-dt * 9);
      blendPose(this.pose, target, k);
    }
    this.fireKick = Math.max(0, this.fireKick - dt * 9);
    this.applyPose(this.pose);
  }

  applyPose(p) {
    const J = this.rig.J;
    // 倒地动画：向后倒下并略微下沉
    const fall = this.deadT * this.deadT * (3 - 2 * this.deadT);
    this.root.position.set(this.x, this.y - fall * 0.35, this.z);
    this.root.rotation.set(-fall * 1.45, this.yaw + fall * 0.5, fall * 0.12, 'YXZ');
    J.hips.position.set(0, p.hipsY, 0);
    setRot(J.hips, p.hips);
    setRot(J.spine, p.spine);
    setRot(J.chest, p.chest);
    setRot(J.neck, p.neck);
    setRot(J.head, p.head);
    setRot(J.hipL, p.thighL);
    setRot(J.hipR, p.thighR);
    J.kneeL.rotation.set(p.kneeL[0] * D2R, 0, 0, 'YXZ');
    J.kneeR.rotation.set(p.kneeR[0] * D2R, 0, 0, 'YXZ');
    J.ankleL.rotation.set(p.ankleL[0] * D2R, 0, p.ankleL[1] * D2R, 'YXZ');
    J.ankleR.rotation.set(p.ankleR[0] * D2R, 0, p.ankleR[1] * D2R, 'YXZ');

    this.root.updateMatrixWorld(true);
    this.root.getWorldQuaternion(_qRootWorld);

    const wg = this.rifle;
    wg.visible = !this.dead || this.deadT < 0.6;
    wg.position.set(p.weaponPos[0], p.weaponPos[1], p.weaponPos[2] - this.fireKick * 0.05);
    wg.rotation.set(p.weaponRot[0] * D2R + this.fireKick * 0.12, p.weaponRot[1] * D2R, p.weaponRot[2] * D2R, 'YXZ');
    wg.updateMatrixWorld(true);
    _qWeaponWorld.copy(_qRootWorld).multiply(wg.quaternion);

    this.solveArm('R', p.handR, p.poleR, p.followR);
    this.solveArm('L', p.handL, p.poleL, p.followL);
    this.root.updateMatrixWorld(true);
  }

  solveArm(side, handLocal, poleLocal, follow) {
    const J = this.rig.J;
    const shoulder = side === 'L' ? J.shoulderL : J.shoulderR;
    const elbow = side === 'L' ? J.elbowL : J.elbowR;
    const wrist = side === 'L' ? J.wristL : J.wristR;
    const grips = RIFLE_GRIPS;

    _vT.set(handLocal[0], handLocal[1], handLocal[2]);
    this.root.localToWorld(_vT);
    shoulder.getWorldPosition(_vS);

    _vDir.subVectors(_vT, _vS);
    let d = _vDir.length();
    if (d < 1e-4) { _vDir.set(0, 0, 1); d = 1e-4; }
    d = clamp(d, 0.07, IK_L1 + IK_L2 - 0.006);
    _vDir.multiplyScalar(1 / _vDir.length());
    _vT.copy(_vS).addScaledVector(_vDir, d);

    const a = (IK_L1 * IK_L1 - IK_L2 * IK_L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, IK_L1 * IK_L1 - a * a));

    _vPole.set(poleLocal[0], poleLocal[1], poleLocal[2]).applyQuaternion(_qRootWorld);
    _vPole.addScaledVector(_vDir, -_vPole.dot(_vDir));
    if (_vPole.lengthSq() < 1e-5) {
      _vPole.set(side === 'L' ? 0.6 : -0.6, -0.5, 0).applyQuaternion(_qRootWorld);
      _vPole.addScaledVector(_vDir, -_vPole.dot(_vDir));
    }
    _vPole.normalize();
    _vE.copy(_vS).addScaledVector(_vDir, a).addScaledVector(_vPole, h);

    shoulder.parent.getWorldQuaternion(_qA);
    _qA.invert();
    _vUp.copy(_vE).sub(_vS).normalize().applyQuaternion(_qA);
    shoulder.quaternion.setFromUnitVectors(_DOWN, _vUp);
    shoulder.updateMatrixWorld(true);

    elbow.getWorldPosition(_vS);
    _vFore.copy(_vT).sub(_vS).normalize();
    shoulder.getWorldQuaternion(_qA).invert();
    _vFore.applyQuaternion(_qA);
    elbow.quaternion.setFromUnitVectors(_DOWN, _vFore);
    elbow.updateMatrixWorld(true);

    elbow.getWorldQuaternion(_qA);
    _qB.copy(_qA);
    _qC.copy(_qWeaponWorld).multiply(qDeg(grips[side].rot));
    _qB.slerp(_qC, clamp(follow, 0, 1));
    _qA.invert();
    wrist.quaternion.copy(_qA).multiply(_qB);
    wrist.updateMatrixWorld(true);
  }
}

export function disposeSoldier(soldier) {
  soldier.root.parent && soldier.root.parent.remove(soldier.root);
  soldier.root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

import * as THREE from './vendor/three.module.js';

/* ════════════════════════════════════════════════════════════
   DELTA OPS — 地图定义与场景构建
   ════════════════════════════════════════════════════════════ */

export const MAP_DEFS = {
  harbor: {
    id: 'harbor',
    name: '锈港',
    en: 'RUST HARBOR',
    tag: '88m × 88m · 港口货场 · 中远距离',
    desc: '原创大型港口货场地图：四座仓库、成排集装箱与纵横的板道构成多层交火线，拐角密集、路线多变。',
    half: 44,
    ground: '#1e2320',
    groundLine: '#2c3832',
    sky: '#0e1519',
    skyTop: '#0b1114',
    fog: '#131b1e',
    sun: '#ffe9c4',
    sunPos: [22, 34, 14],
    boxes: [
      /* 仓库建筑 */
      [-28, -26, 18, 12, 7, 'concrete'],
      [28, -26, 16, 12, 7, 'concrete'],
      [-30, 22, 12, 10, 5, 'concrete'],
      [30, 24, 14, 10, 5.5, 'concrete'],
      [4, -36, 10, 6, 5, 'concrete'],
      [-4, 36, 10, 6, 5, 'concrete'],
      /* 中央集装箱阵列 */
      [-14, -12, 10, 3, 3, 'contA'],
      [-14, -8, 10, 3, 3, 'contB'],
      [-14, 4, 10, 3, 3, 'contB'],
      [-14, 8, 10, 3, 3, 'contA'],
      [14, -4, 10, 3, 3, 'contA'],
      [14, 0, 10, 3, 3, 'contB'],
      [14, 12, 10, 3, 3, 'contA'],
      [14, 16, 10, 3, 3, 'contB'],
      [0, -8, 3, 10, 3, 'contA'],
      [0, 12, 3, 10, 3, 'contB'],
      /* 外围集装箱与掩体 */
      [-22, 0, 3, 8, 2.6, 'contB'],
      [22, -12, 3, 8, 2.6, 'contA'],
      [22, 30, 3, 7, 2.6, 'contB'],
      [-36, 8, 8, 3, 3, 'contA'],
      [36, 8, 8, 3, 3, 'contB'],
      /* 木箱堆 */
      [-6, -20, 3, 3, 2.2, 'crate'],
      [-2.5, -20, 3, 3, 2.2, 'crate'],
      [-4.3, -23.8, 3, 3, 2.2, 'crate'],
      [8, 26, 3, 3, 2.2, 'crate'],
      [11.5, 26, 3, 3, 2.2, 'crate'],
      [-20, 13, 2.6, 2.6, 1.6, 'crate'],
      [-16.5, 14.5, 2.6, 2.6, 1.6, 'crate'],
      [27, 2, 2.6, 2.6, 1.6, 'crate'],
      [30, 4.5, 2.6, 2.6, 1.6, 'crate'],
      [-8, 16, 2.6, 2.6, 1.6, 'crate'],
      /* 沙袋 */
      [-8, 22, 8, 1.2, 1.3, 'sand'],
      [8, -26, 8, 1.2, 1.3, 'sand'],
      [0, 30, 7, 1.2, 1.3, 'sand'],
      [0, -30, 7, 1.2, 1.3, 'sand'],
      [-20, -14, 7, 1.2, 1.3, 'sand'],
      [20, 14, 7, 1.2, 1.3, 'sand'],
      /* 矮墙 */
      [-26, 6, 1, 10, 2.4, 'wall'],
      [26, 21, 1, 9, 2.4, 'wall'],
      [-8, 34, 10, 1, 2.2, 'wall'],
      [10, -18, 10, 1, 2.2, 'wall'],
      [-35, -8, 1, 8, 2.4, 'wall'],
      [35, -4, 1, 8, 2.4, 'wall'],
      [6, 6, 1, 6, 2.2, 'wall'],
      /* 油桶 */
      [-24, 32, 1.4, 1.4, 1.6, 'metal'],
      [24, -8, 1.4, 1.4, 1.6, 'metal'],
      [-10, -34, 1.4, 1.4, 1.6, 'metal'],
      [12, 34, 1.4, 1.4, 1.6, 'metal'],
      [34, -24, 1.4, 1.4, 1.6, 'metal'],
    ],
    spawns: [
      [-41, 41], [0, 41], [41, 41], [-41, 0], [41, -16],
      [-41, -41], [41, -41], [-42, 34], [20, 41], [-20, -41],
    ],
    botSpawns: [
      [-38, -8], [38, -32], [-30, 38], [30, 38], [-3, -15],
      [4, 18], [-22, -16], [20, 20], [-24, -6], [24, 2],
      [13, -34], [-12, 30], [36, -12], [-34, 14],
    ],
  },

  canyon: {
    id: 'canyon',
    name: '赤岩谷',
    en: 'REDSTONE CANYON',
    tag: '96m × 96m · 荒漠矿谷 · 中距离',
    desc: '原创大型荒漠矿谷地图：赤色岩体切出东西两条峡谷通道，中央矿场与掩体群提供绕后与对枪路线。',
    half: 48,
    ground: '#2a2118',
    groundLine: '#3f3122',
    sky: '#1c130d',
    skyTop: '#170f0a',
    fog: '#211710',
    sun: '#ffd49a',
    sunPos: [-24, 30, 12],
    boxes: [
      /* 峡谷岩体 */
      [-40, -20, 12, 26, 10, 'rock'],
      [-40, 26, 12, 22, 10, 'rock'],
      [40, -28, 12, 20, 10, 'rock'],
      [40, 22, 12, 24, 10, 'rock'],
      [0, -43, 28, 9, 8, 'rock'],
      [0, 45, 26, 8, 8, 'rock'],
      [-14, -12, 8, 8, 6, 'rock'],
      [14, 8, 9, 9, 7, 'rock'],
      [-16, 18, 7, 10, 5, 'rock'],
      [18, -18, 8, 10, 6, 'rock'],
      [0, 2, 6, 6, 4, 'rock'],
      [-2, -26, 10, 6, 5, 'rock'],
      [4, 28, 12, 6, 5, 'rock'],
      [-24, 4, 6, 5, 4, 'rock'],
      [26, 18, 6, 5, 4, 'rock'],
      /* 矿场工棚 */
      [-22, -30, 8, 6, 4, 'concrete'],
      [24, 30, 9, 7, 4.5, 'concrete'],
      [28, -36, 7, 5, 3.6, 'wall'],
      [-28, 34, 7, 6, 4, 'wall'],
      [0, 14, 6, 5, 3.6, 'wall'],
      /* 木箱 */
      [-6, 12, 3, 3, 2.2, 'crate'],
      [-2.5, 12, 3, 3, 2.2, 'crate'],
      [10, -8, 2.6, 2.6, 1.6, 'crate'],
      [-20, 10, 2.6, 2.6, 1.6, 'crate'],
      [22, 16, 2.6, 2.6, 1.6, 'crate'],
      [26, -14, 3, 3, 2.2, 'crate'],
      [-24, -12, 3, 3, 2.2, 'crate'],
      [10, 34, 2.6, 2.6, 1.6, 'crate'],
      /* 沙袋 */
      [-10, -2, 7, 1.2, 1.3, 'sand'],
      [10, 22, 7, 1.2, 1.3, 'sand'],
      [2, -14, 7, 1.2, 1.3, 'sand'],
      [-12, 34, 6, 1.2, 1.3, 'sand'],
      [16, -28, 6, 1.2, 1.3, 'sand'],
      [-34, 8, 5, 1.2, 1.3, 'sand'],
      [30, -6, 5, 1.2, 1.3, 'sand'],
      /* 集装箱 */
      [-28, 16, 8, 3, 3, 'contA'],
      [30, -12, 8, 3, 3, 'contB'],
      [12, 38, 7, 3, 3, 'contA'],
      [-16, -38, 7, 3, 3, 'contB'],
      [36, 34, 7, 3, 3, 'contA'],
      /* 矮墙 */
      [-6, 20, 1, 8, 2.2, 'wall'],
      [8, -20, 1, 8, 2.2, 'wall'],
      [-32, -6, 8, 1, 2.4, 'wall'],
      [32, 12, 8, 1, 2.4, 'wall'],
      [-8, 38, 8, 1, 2.2, 'wall'],
      [8, -34, 8, 1, 2.2, 'wall'],
    ],
    spawns: [
      [-45, 42], [0, 38], [45, 40], [-44, 4], [44, -4],
      [-45, -40], [45, -44], [16, 45], [-20, -45], [38, 42],
    ],
    botSpawns: [
      [-30, -4], [30, 0], [-14, -30], [16, 18], [-30, 24],
      [30, -20], [0, -34], [-22, 22], [24, -6], [-4, 8],
      [12, -30], [-6, 36], [36, 8], [-30, -16],
    ],
  },

  district: {
    id: 'district',
    name: '霓虹街区',
    en: 'NEON DISTRICT',
    tag: '84m × 84m · 城市街区 · 全距离',
    desc: '原创大型城市街区地图：十字主街与四个街区建筑群围出中央广场，巷道、集装箱与沙袋构成全距离交火环境。',
    half: 42,
    ground: '#1d1f24',
    groundLine: '#2d3140',
    sky: '#0e1018',
    skyTop: '#0b0d13',
    fog: '#12141d',
    sun: '#dfe8ff',
    sunPos: [16, 32, -18],
    boxes: [
      /* 四个街区建筑群 */
      [-27, -27, 14, 12, 8, 'concrete'],
      [-13, -32, 6, 7, 6, 'wall'],
      [-14, -14, 8, 8, 6, 'wall'],
      [27, -27, 14, 12, 7, 'concrete'],
      [13, -30, 6, 8, 6, 'wall'],
      [13, -13, 8, 7, 5.5, 'concrete'],
      [-27, 27, 14, 12, 8, 'concrete'],
      [-13, 31, 6, 7, 5, 'wall'],
      [-13, 13, 8, 8, 6, 'wall'],
      [27, 27, 14, 12, 8, 'concrete'],
      [13, 31, 6, 7, 5.5, 'wall'],
      [13, 13, 8, 7, 6, 'concrete'],
      /* 中央广场喷泉与花坛 */
      [0, 0, 5, 5, 1.6, 'concrete'],
      [-9, -9, 4, 4, 1.2, 'sand'],
      [9, -9, 4, 4, 1.2, 'sand'],
      [-9, 9, 4, 4, 1.2, 'sand'],
      [9, 9, 4, 4, 1.2, 'sand'],
      /* 主街集装箱 */
      [-24, -3, 8, 3, 3, 'contA'],
      [18, 3, 8, 3, 3, 'contB'],
      [-4, 22, 3, 8, 3, 'contB'],
      [4, -24, 3, 8, 3, 'contA'],
      /* 木箱 */
      [-7, -4, 2.4, 2.4, 1.6, 'crate'],
      [7, 4, 2.4, 2.4, 1.6, 'crate'],
      [6, -6, 2.4, 2.4, 1.6, 'crate'],
      [-6, 6, 2.4, 2.4, 1.6, 'crate'],
      [-36, -6, 3, 3, 2.2, 'crate'],
      [36, 6, 3, 3, 2.2, 'crate'],
      [6, 36, 3, 3, 2.2, 'crate'],
      [-6, -36, 3, 3, 2.2, 'crate'],
      [-36, 12, 2.6, 2.6, 1.6, 'crate'],
      [36, -12, 2.6, 2.6, 1.6, 'crate'],
      /* 沙袋 */
      [-16, 6, 6, 1.2, 1.3, 'sand'],
      [16, -6, 6, 1.2, 1.3, 'sand'],
      [0, -10, 6, 1.2, 1.3, 'sand'],
      [0, 10, 6, 1.2, 1.3, 'sand'],
      /* 矮墙 */
      [-32, 4, 1, 8, 2.4, 'wall'],
      [32, -4, 1, 8, 2.4, 'wall'],
      [-4, 34, 8, 1, 2.2, 'wall'],
      [4, -34, 8, 1, 2.2, 'wall'],
      /* 油桶 */
      [-20, 6, 1.4, 1.4, 1.6, 'metal'],
      [20, -6, 1.4, 1.4, 1.6, 'metal'],
      [-6, 20, 1.4, 1.4, 1.6, 'metal'],
      [6, -20, 1.4, 1.4, 1.6, 'metal'],
    ],
    spawns: [
      [-40, -40], [0, -40], [40, -40], [-40, 0], [40, 0],
      [-40, 40], [0, 40], [40, 40], [-20, -40], [20, 40],
    ],
    botSpawns: [
      [-20, 0], [20, 0], [0, 20], [0, -20], [-38, 2],
      [38, -2], [0, 31], [0, -31], [-20, 38], [20, -38],
      [38, 20], [-38, -20],
    ],
  },
};

const KIND_STYLE = {
  concrete: { color: 0x767d76, roughness: 0.92, metalness: 0.04 },
  wall: { color: 0x8a8168, roughness: 0.94, metalness: 0.02 },
  contA: { color: 0xb0521f, roughness: 0.62, metalness: 0.35 },
  contB: { color: 0x1f6a6e, roughness: 0.62, metalness: 0.35 },
  crate: { color: 0x7a5c3a, roughness: 0.86, metalness: 0.04 },
  sand: { color: 0x9c8a5e, roughness: 0.97, metalness: 0.0 },
  metal: { color: 0x3d4548, roughness: 0.5, metalness: 0.7 },
  rock: { color: 0x8a6f52, roughness: 0.97, metalness: 0.0 },
};

function makeGroundTexture(def) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = def.ground;
  g.fillRect(0, 0, 512, 512);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2400; i++) {
    const a = 0.05 + rnd() * 0.1;
    g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a * 0.5})` : `rgba(0,0,0,${a})`;
    const r = 1 + rnd() * 9;
    g.beginPath();
    g.arc(rnd() * 512, rnd() * 512, r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = def.groundLine;
  g.globalAlpha = 0.55;
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeCrateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#7a5c3a';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(30,20,10,0.55)';
  g.lineWidth = 5;
  g.strokeRect(4, 4, 120, 120);
  g.beginPath(); g.moveTo(4, 4); g.lineTo(124, 124); g.moveTo(124, 4); g.lineTo(4, 124); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class WorldMap {
  constructor(def) {
    this.def = def;
    this.half = def.half;
    this.colliders = [];
    this.group = new THREE.Group();
    this.group.name = 'map-' + def.id;
  }

  build(scene) {
    const def = this.def;
    const half = def.half;

    /* 地面 */
    const groundTex = makeGroundTexture(def);
    const span = half * 2;
    groundTex.repeat.set(span / 7, span / 7);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(span + 10, span + 10),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = false;
    this.group.add(ground);

    /* 地图标记线 */
    const borderMat = new THREE.MeshBasicMaterial({ color: 0xc8ff3d, transparent: true, opacity: 0.22 });
    for (const s of [-1, 1]) {
      const lineX = new THREE.Mesh(new THREE.PlaneGeometry(span, 0.09), borderMat);
      lineX.rotation.x = -Math.PI / 2;
      lineX.position.set(0, 0.02, s * half);
      this.group.add(lineX);
      const lineZ = new THREE.Mesh(new THREE.PlaneGeometry(0.09, span), borderMat);
      lineZ.rotation.x = -Math.PI / 2;
      lineZ.position.set(s * half, 0.02, 0);
      this.group.add(lineZ);
    }

    /* 边界空气墙（不可见碰撞） */
    const t = 1.2, H = 6;
    this.colliders.push(
      { minX: -half - t, maxX: half + t, minY: 0, maxY: H, minZ: -half - t, maxZ: -half, visible: false },
      { minX: -half - t, maxX: half + t, minY: 0, maxY: H, minZ: half, maxZ: half + t, visible: false },
      { minX: -half - t, maxX: -half, minY: 0, maxY: H, minZ: -half, maxZ: half, visible: false },
      { minX: half, maxX: half + t, minY: 0, maxY: H, minZ: -half, maxZ: half, visible: false }
    );

    /* 掩体 */
    const crateTex = makeCrateTexture();
    const mats = {};
    const getMat = (kind) => {
      if (!mats[kind]) {
        const st = KIND_STYLE[kind] || KIND_STYLE.concrete;
        const opts = { color: st.color, roughness: st.roughness, metalness: st.metalness };
        if (kind === 'crate') opts.map = crateTex;
        mats[kind] = new THREE.MeshStandardMaterial(opts);
      }
      return mats[kind];
    };

    for (const [cx, cz, w, d, h, kind] of def.boxes) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, getMat(kind));
      mesh.position.set(cx, h / 2, cz);
      this.group.add(mesh);

      // 集装箱加强筋 / 顶部描边等细节
      if (kind === 'contA' || kind === 'contB') {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08),
          new THREE.MeshStandardMaterial({ color: 0x1c2222, roughness: 0.6, metalness: 0.4 })
        );
        trim.position.set(cx, h - 0.06, cz);
        this.group.add(trim);
      } else if (kind === 'crate') {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.03, 0.16, d + 0.03),
          new THREE.MeshStandardMaterial({ color: 0x3a2c1a, roughness: 0.85 })
        );
        band.position.set(cx, h * 0.5, cz);
        this.group.add(band);
      } else if (kind === 'concrete' || kind === 'wall') {
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.12),
          new THREE.MeshStandardMaterial({ color: kind === 'wall' ? 0x9b9278 : 0x8d948c, roughness: 0.92 })
        );
        cap.position.set(cx, h + 0.07, cz);
        this.group.add(cap);
      }

      this.colliders.push({
        minX: cx - w / 2, maxX: cx + w / 2,
        minY: 0, maxY: h,
        minZ: cz - d / 2, maxZ: cz + d / 2,
        visible: true,
      });
    }

    /* 场景装饰灯柱 */
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b3134, roughness: 0.5, metalness: 0.7 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xd9ffe0 });
    for (const [lx, lz] of [[-half + 3, -half + 3], [half - 3, -half + 3], [-half + 3, half - 3], [half - 3, half - 3], [0, -half + 2]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.5, 8), poleMat);
      pole.position.set(lx, 3.25, lz);
      this.group.add(pole);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), lampMat);
      lamp.position.set(lx, 6.45, lz);
      this.group.add(lamp);
    }

    scene.add(this.group);
    return this;
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const arr = Array.isArray(o.material) ? o.material : [o.material];
        arr.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
  }

  /* 射线 vs 所有 AABB，返回最近命中距离（无命中返回 maxDist） */
  raycast(origin, dir, maxDist = 300) {
    let best = maxDist;
    for (const b of this.colliders) {
      const t = rayAabb(origin, dir, b, best);
      if (t !== null && t < best) best = t;
    }
    return best;
  }

  /* 视线检测：两点之间是否无遮挡 */
  hasLineOfSight(a, b) {
    const dir = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    const dist = dir.length();
    if (dist < 0.001) return true;
    dir.multiplyScalar(1 / dist);
    const hit = this.raycast(a, dir, dist - 0.2);
    return hit >= dist - 0.2;
  }

  /* 圆形碰撞体推出（XZ 平面），返回修正后的 {x,z} */
  resolveCircle(x, z, radius) {
    for (let iter = 0; iter < 3; iter++) {
      for (const b of this.colliders) {
        const closestX = Math.max(b.minX, Math.min(x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
        let dx = x - closestX;
        let dz = z - closestZ;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          x += (dx / d) * push;
          z += (dz / d) * push;
        } else {
          // 圆心在盒内：沿最小穿透方向推出
          const pl = x - b.minX, pr = b.maxX - x, pt = z - b.minZ, pb = b.maxZ - z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) x = b.minX - radius;
          else if (m === pr) x = b.maxX + radius;
          else if (m === pt) z = b.minZ - radius;
          else z = b.maxZ + radius;
        }
      }
    }
    const lim = this.half - radius - 0.2;
    x = Math.max(-lim, Math.min(lim, x));
    z = Math.max(-lim, Math.min(lim, z));
    return { x, z };
  }

  /* 某点是否被掩体占据 */
  isBlocked(x, z, radius = 0.5) {
    for (const b of this.colliders) {
      if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) return true;
    }
    return Math.abs(x) > this.half - radius || Math.abs(z) > this.half - radius;
  }
}

/* 射线-AABB（slab 法），返回进入距离或 null */
export function rayAabb(o, d, b, maxDist) {
  let tmin = 0;
  let tmax = maxDist;
  for (const axis of ['x', 'y', 'z']) {
    const origin = axis === 'x' ? o.x : axis === 'y' ? o.y : o.z;
    const dir = axis === 'x' ? d.x : axis === 'y' ? d.y : d.z;
    const lo = axis === 'x' ? b.minX : axis === 'y' ? b.minY : b.minZ;
    const hi = axis === 'x' ? b.maxX : axis === 'y' ? b.maxY : b.maxZ;
    if (Math.abs(dir) < 1e-8) {
      if (origin < lo || origin > hi) return null;
      continue;
    }
    let t1 = (lo - origin) / dir;
    let t2 = (hi - origin) / dir;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

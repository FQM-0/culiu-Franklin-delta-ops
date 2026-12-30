import * as THREE from './vendor/three.module.js';
import {
  CATS, CAT_BY_ID, GUNS, GUN_BY_ID, SLOT_META, slotsFor, attsFor, lookupAtt,
  computeStats, defaultLoadout, buildGun, clamp,
} from './weapons.js';
import { MAP_DEFS } from './maps.js';
import { Game } from './game.js';

/* ════════════════════════════════════════════════════════════
   DELTA OPS — 大厅 / 改枪台 / 房间
   ════════════════════════════════════════════════════════════ */

const $ = (id) => document.getElementById(id);
const STORE_KEY = 'deltaOps.v1';

const profile = {
  name: '',
  gunId: 'M4A1',
  loadouts: {},
};
try {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) {
    const p = JSON.parse(raw);
    if (p && typeof p === 'object') {
      if (typeof p.name === 'string') profile.name = p.name;
      if (p.gunId && GUN_BY_ID.has(p.gunId)) profile.gunId = p.gunId;
      if (p.loadouts && typeof p.loadouts === 'object') profile.loadouts = p.loadouts;
    }
  }
} catch (err) { /* ignore */ }
if (!profile.name) profile.name = '干员' + String(Math.floor(Math.random() * 90) + 10);

function saveProfile() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(profile));
  } catch (err) { /* ignore */ }
}

const state = {
  mode: 'online',
  mapId: 'harbor',
  gsGunId: profile.gunId,
  gsCat: 'all',
  gsQuery: '',
  gsSlot: null,
};

let game = null;
let roomsTimer = 0;

/* ══════════════ 存档工具 ══════════════ */

function getGun() {
  return GUN_BY_ID.get(profile.gunId) || GUNS[0];
}

function getLoadout(gun) {
  if (!profile.loadouts[gun.id]) profile.loadouts[gun.id] = defaultLoadout(gun);
  const lo = profile.loadouts[gun.id];
  for (const slot of Object.keys(lo)) {
    if (!slotsFor(gun).includes(slot) || !lo[slot] || !lookupAtt(gun, slot, lo[slot])) delete lo[slot];
  }
  return lo;
}

function playerName() {
  const v = $('playerNameInput').value.trim();
  return v ? v.slice(0, 12) : profile.name;
}

/* ══════════════ 地图卡片 ══════════════ */

const KIND_FILL = {
  concrete: '#8b938c', wall: '#a39a7f', contA: '#c96a2e', contB: '#2c8a8f',
  crate: '#a07a4e', sand: '#bda772', metal: '#5d686c', rock: '#96785a',
};

function drawMapPreview(canvas, def) {
  const W = canvas.width;
  const H = canvas.height;
  const g = canvas.getContext('2d');
  const pad = 14;
  const span = def.half * 2 + 3;
  const scale = Math.min((W - pad * 2) / span, (H - pad * 2) / span);
  const cx = W / 2;
  const cy = H / 2;
  const tx = (x) => cx + x * scale;
  const ty = (z) => cy + z * scale;

  g.clearRect(0, 0, W, H);
  g.fillStyle = def.ground;
  g.fillRect(0, 0, W, H);

  /* 网格 */
  g.strokeStyle = 'rgba(255,255,255,0.05)';
  g.lineWidth = 1;
  for (let i = -def.half; i <= def.half; i += 6) {
    g.beginPath(); g.moveTo(tx(i), ty(-def.half)); g.lineTo(tx(i), ty(def.half)); g.stroke();
    g.beginPath(); g.moveTo(tx(-def.half), ty(i)); g.lineTo(tx(def.half), ty(i)); g.stroke();
  }

  /* 边界 */
  g.strokeStyle = 'rgba(200,255,61,0.55)';
  g.lineWidth = 2;
  g.strokeRect(tx(-def.half), ty(-def.half), def.half * 2 * scale, def.half * 2 * scale);

  /* 掩体 */
  for (const [bx, bz, w, d, h, kind] of def.boxes) {
    const x = tx(bx - w / 2);
    const y = ty(bz - d / 2);
    const ww = w * scale;
    const hh = d * scale;
    g.fillStyle = KIND_FILL[kind] || '#8b938c';
    g.globalAlpha = 0.55 + Math.min(0.45, h / 9);
    g.fillRect(x, y, ww, hh);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 1;
    g.strokeRect(x, y, ww, hh);
  }

  /* 出生点 */
  g.fillStyle = '#c8ff3d';
  for (const [sx, sz] of def.spawns) {
    g.beginPath();
    g.arc(tx(sx), ty(sz), 2.6, 0, Math.PI * 2);
    g.fill();
  }
}

function renderMaps() {
  const list = $('mapList');
  list.innerHTML = '';
  for (const def of Object.values(MAP_DEFS)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'map-card' + (def.id === state.mapId ? ' selected' : '');
    card.dataset.map = def.id;

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 200;
    cv.className = 'map-canvas';
    drawMapPreview(cv, def);

    const info = document.createElement('div');
    info.className = 'map-info';
    const top = document.createElement('div');
    top.className = 'map-top';
    const nm = document.createElement('b');
    nm.textContent = def.name;
    const en = document.createElement('em');
    en.textContent = def.en;
    top.appendChild(nm);
    top.appendChild(en);
    const tag = document.createElement('span');
    tag.className = 'map-tag';
    tag.textContent = def.tag;
    const desc = document.createElement('p');
    desc.textContent = def.desc;
    info.appendChild(top);
    info.appendChild(tag);
    info.appendChild(desc);

    card.appendChild(cv);
    card.appendChild(info);
    card.addEventListener('click', () => {
      if (game) return;
      state.mapId = def.id;
      renderMaps();
    });
    list.appendChild(card);
  }
}

/* ══════════════ 属性条 ══════════════ */

const STAT_ROWS = [
  { key: 'dmg', label: '伤害', max: 170, fmt: (s) => Math.round(s.dmg) },
  { key: 'rpm', label: '射速', max: 1150, fmt: (s) => Math.round(s.rpm) + ' RPM' },
  { key: 'mag', label: '弹匣', max: 150, fmt: (s) => s.mag + ' 发' },
  { key: 'rng', label: '射程', max: 155, fmt: (s) => Math.round(s.rng) + 'm' },
  { key: 'acc', label: '精度', max: 100, fmt: (s) => Math.round(s.acc) },
  { key: 'st', label: '稳定', max: 100, fmt: (s) => Math.round(s.st) },
  { key: 'hd', label: '操控', max: 100, fmt: (s) => Math.round(s.hd) },
  { key: 'hip', label: '腰射', max: 100, fmt: (s) => Math.round(s.hip) },
];

function renderStats(container, stats, compact) {
  container.innerHTML = '';
  const rows = compact ? STAT_ROWS.slice(0, 6) : STAT_ROWS;
  for (const row of rows) {
    const val = stats[row.key];
    const pct = clamp((val / row.max) * 100, 4, 100);
    const el = document.createElement('div');
    el.className = 'stat-row';
    const lab = document.createElement('span');
    lab.textContent = row.label;
    const bar = document.createElement('div');
    bar.className = 'stat-bar';
    const fill = document.createElement('i');
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    const num = document.createElement('b');
    num.textContent = row.fmt(stats);
    el.appendChild(lab);
    el.appendChild(bar);
    el.appendChild(num);
    container.appendChild(el);
  }
}

/* ══════════════ 大厅作战配置 ══════════════ */

function renderLobbyLoadout() {
  const gun = getGun();
  const lo = getLoadout(gun);
  const st = computeStats(gun, lo);
  const cat = CAT_BY_ID.get(gun.cat);
  $('loCat').textContent = cat ? cat.en : '';
  $('loCal').textContent = gun.cal;
  $('loName').textContent = gun.name;
  $('loDesc').textContent = gun.desc;
  renderStats($('loStats'), st, false);

  const list = $('loAttachList');
  list.innerHTML = '';
  const slots = slotsFor(gun).filter((s) => lo[s]);
  $('loAttachCount').textContent = slots.length + ' 件';
  if (!slots.length) {
    const empty = document.createElement('span');
    empty.className = 'lo-empty';
    empty.textContent = '原厂配置 · 未安装配件';
    list.appendChild(empty);
  } else {
    for (const slot of slots) {
      const a = lookupAtt(gun, slot, lo[slot]);
      if (!a) continue;
      const chip = document.createElement('span');
      chip.className = 'lo-chip';
      const s = document.createElement('em');
      s.textContent = SLOT_META[slot]?.name || slot;
      const n = document.createElement('b');
      n.textContent = a.name;
      chip.appendChild(s);
      chip.appendChild(n);
      list.appendChild(chip);
    }
  }
}

/* ══════════════ 改枪台 ══════════════ */

let gsRenderer = null;
let gsScene = null;
let gsCamera = null;
let gsPivot = null;
let gsModel = null;
let gsRaf = 0;
let gsOpen = false;
let gsLast = 0;

function initGs3d() {
  if (gsRenderer) return;
  const canvas = $('gsCanvas');
  try {
    gsRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    gsRenderer = null;
    return;
  }
  gsRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  gsRenderer.outputColorSpace = THREE.SRGBColorSpace;
  gsRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  gsRenderer.toneMappingExposure = 1.28;

  gsScene = new THREE.Scene();
  gsCamera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
  gsCamera.position.set(0, 0.12, 2.55);
  gsCamera.lookAt(0, 0.02, 0);

  gsScene.add(new THREE.HemisphereLight(0xdfeef0, 0x141a16, 1.7));
  const key = new THREE.DirectionalLight(0xfff0da, 5.2);
  key.position.set(1.6, 2.6, 2.4);
  gsScene.add(key);
  const cyan = new THREE.DirectionalLight(0x5ad8ff, 2.8);
  cyan.position.set(-2.6, 1.4, -1.6);
  gsScene.add(cyan);
  const lime = new THREE.DirectionalLight(0xc8ff3d, 1.8);
  lime.position.set(2.2, 1.2, -2.2);
  gsScene.add(lime);
  const front = new THREE.PointLight(0xfff4e6, 14, 7, 1.4);
  front.position.set(0.3, 0.4, 2.2);
  gsScene.add(front);

  gsPivot = new THREE.Group();
  gsScene.add(gsPivot);

  /* 底座 */
  const plat = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.14, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x0c1210, roughness: 0.6, metalness: 0.35 })
  );
  plat.position.y = -0.52;
  gsScene.add(plat);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.735, 64),
    new THREE.MeshBasicMaterial({ color: 0xc8ff3d, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.485;
  gsScene.add(ring);
}

function refreshGsModel() {
  if (!gsPivot) return;
  if (gsModel) {
    gsPivot.remove(gsModel);
    gsModel.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  const gun = GUN_BY_ID.get(state.gsGunId) || GUNS[0];
  const lo = getLoadout(gun);
  gsModel = buildGun(gun, lo, {});
  /* 将模型居中并适配大小 */
  const box = new THREE.Box3().setFromObject(gsModel);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = clamp(1.7 / Math.max(0.3, size.z), 0.9, 4.0);
  gsPivot.scale.setScalar(k);
  gsModel.position.set(-center.x, -center.y, -center.z);
  gsPivot.add(gsModel);
}

function gsLoop(now) {
  if (!gsOpen) return;
  gsRaf = requestAnimationFrame(gsLoop);
  const dt = Math.min(0.05, (now - gsLast) / 1000) || 0.016;
  gsLast = now;
  if (!gsRenderer) return;
  const canvas = $('gsCanvas');
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w > 0 && h > 0) {
    const size = gsRenderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) {
      gsRenderer.setSize(w, h, false);
      gsCamera.aspect = w / h;
      gsCamera.updateProjectionMatrix();
    }
  }
  gsPivot.rotation.y = -0.95 + Math.sin(now / 1300) * 0.42;
  gsRenderer.render(gsScene, gsCamera);
}

function renderGsCats() {
  const nav = $('gsCats');
  nav.innerHTML = '';
  for (const cat of CATS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab' + (state.gsCat === cat.id ? ' active' : '');
    btn.textContent = cat.name;
    btn.addEventListener('click', () => {
      state.gsCat = cat.id;
      renderGsCats();
      renderGsGunList();
    });
    nav.appendChild(btn);
  }
}

function renderGsGunList() {
  const list = $('gsGunList');
  list.innerHTML = '';
  const q = state.gsQuery.trim().toLowerCase();
  const guns = GUNS.filter((gun) => {
    if (state.gsCat !== 'all' && gun.cat !== state.gsCat) return false;
    if (!q) return true;
    return gun.name.toLowerCase().includes(q) || gun.id.toLowerCase().includes(q) || gun.cal.toLowerCase().includes(q);
  });
  for (const gun of guns) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'gun-item' + (gun.id === state.gsGunId ? ' active' : '');
    const left = document.createElement('div');
    const nm = document.createElement('b');
    nm.textContent = gun.name;
    const cal = document.createElement('span');
    cal.textContent = gun.cal;
    left.appendChild(nm);
    left.appendChild(cal);
    const right = document.createElement('em');
    right.textContent = CAT_BY_ID.get(gun.cat)?.short || '';
    item.appendChild(left);
    item.appendChild(right);
    item.addEventListener('click', () => {
      state.gsGunId = gun.id;
      state.gsSlot = null;
      $('gsDrawer').classList.remove('open');
      renderGsGunList();
      renderGsDetail();
    });
    list.appendChild(item);
  }
  if (!guns.length) {
    const empty = document.createElement('div');
    empty.className = 'gun-empty';
    empty.textContent = '没有匹配的枪械';
    list.appendChild(empty);
  }
}

function renderGsDetail() {
  const gun = GUN_BY_ID.get(state.gsGunId) || GUNS[0];
  const lo = getLoadout(gun);
  const st = computeStats(gun, lo);
  const cat = CAT_BY_ID.get(gun.cat);
  $('gsCat').textContent = cat ? cat.en : '';
  $('gsCal').textContent = gun.cal;
  $('gsName').textContent = gun.name;
  $('gsDesc').textContent = gun.desc;
  $('gsStatCode').textContent = gun.id.toUpperCase();
  renderStats($('gsStats'), st, true);

  const slotList = $('gsSlots');
  slotList.innerHTML = '';
  const slots = slotsFor(gun);
  let installed = 0;
  for (const slot of slots) {
    const a = lookupAtt(gun, slot, lo[slot]);
    if (a) installed++;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'slot-row' + (a ? ' has' : '') + (state.gsSlot === slot ? ' active' : '');
    const label = document.createElement('span');
    label.textContent = SLOT_META[slot]?.name || slot;
    const val = document.createElement('b');
    val.textContent = a ? a.name : '未安装';
    const arrow = document.createElement('i');
    arrow.textContent = '›';
    row.appendChild(label);
    row.appendChild(val);
    row.appendChild(arrow);
    row.addEventListener('click', () => openDrawer(slot));
    slotList.appendChild(row);
  }
  $('gsSlotCount').textContent = installed + ' INSTALLED';
  if (gsOpen) refreshGsModel();
}

function openDrawer(slot) {
  const gun = GUN_BY_ID.get(state.gsGunId) || GUNS[0];
  const lo = getLoadout(gun);
  state.gsSlot = slot;
  $('gsDrawerTitle').textContent = SLOT_META[slot]?.name || slot;
  const list = $('gsAttachList');
  list.innerHTML = '';

  /* 卸下 */
  const none = document.createElement('button');
  none.type = 'button';
  none.className = 'att-item' + (!lo[slot] ? ' active' : '');
  const noneName = document.createElement('b');
  noneName.textContent = '不安装';
  const noneDesc = document.createElement('span');
  noneDesc.textContent = '保持该槽位为空';
  none.appendChild(noneName);
  none.appendChild(noneDesc);
  none.addEventListener('click', () => {
    delete lo[slot];
    saveProfile();
    closeDrawer();
    renderGsDetail();
    renderLobbyLoadout();
  });
  list.appendChild(none);

  const items = attsFor(gun, slot);
  for (const a of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'att-item' + (lo[slot] === a.id ? ' active' : '');
    const head = document.createElement('div');
    head.className = 'att-head';
    const nm = document.createElement('b');
    nm.textContent = a.name;
    head.appendChild(nm);
    /* 增减益标签 */
    const mods = document.createElement('div');
    mods.className = 'att-mods';
    for (const [k, v] of Object.entries(a.mods || {})) {
      if (k === 'magSet' || k === 'zoom' || k === 'suppress' || k === 'flash' || k === 'laser' || k === 'light') continue;
      if (typeof v !== 'number' || v === 0) continue;
      const tag = document.createElement('span');
      const up = v > 0;
      tag.className = 'mod-tag ' + (up ? 'up' : 'down');
      const label = { dmg: '伤害', rpm: '射速', rng: '射程', rc: '后坐', st: '稳定', hd: '操控', hip: '腰射', acc: '精度', reload: '换弹', ads: '开镜', mag: '弹匣' }[k] || k;
      tag.textContent = label + (up ? '+' : '') + v;
      mods.appendChild(tag);
    }
    if (a.mods && a.mods.magSet != null && slot === 'magazine') {
      const tag = document.createElement('span');
      tag.className = 'mod-tag ' + (a.mods.magSet > gun.mag ? 'up' : 'down');
      tag.textContent = '容量 ' + a.mods.magSet + ' 发';
      mods.appendChild(tag);
    }
    if (a.mods && typeof a.mods.zoom === 'number') {
      const tag = document.createElement('span');
      tag.className = 'mod-tag up';
      tag.textContent = a.mods.zoom + 'x 倍率';
      mods.appendChild(tag);
    }
    if (a.desc) {
      const desc = document.createElement('span');
      desc.className = 'att-desc';
      desc.textContent = a.desc;
      btn.appendChild(head);
      btn.appendChild(desc);
    } else {
      btn.appendChild(head);
    }
    btn.appendChild(mods);
    btn.addEventListener('click', () => {
      lo[slot] = a.id;
      saveProfile();
      closeDrawer();
      renderGsDetail();
      renderLobbyLoadout();
    });
    list.appendChild(btn);
  }
  $('gsDrawer').classList.add('open');
  renderGsDetail();
}

function closeDrawer() {
  state.gsSlot = null;
  $('gsDrawer').classList.remove('open');
  renderGsDetail();
}

function openGunsmith() {
  gsOpen = true;
  state.gsGunId = profile.gunId;
  state.gsCat = 'all';
  state.gsQuery = '';
  $('gsSearch').value = '';
  $('gsDrawer').classList.remove('open');
  $('gunsmith').classList.remove('hidden');
  $('gunsmith').setAttribute('aria-hidden', 'false');
  $('gsGunTotal').textContent = GUNS.length + ' 把枪械';
  initGs3d();
  renderGsCats();
  renderGsGunList();
  renderGsDetail();
  refreshGsModel();
  if (gsPivot) gsPivot.rotation.y = -0.95;
  gsLast = performance.now();
  cancelAnimationFrame(gsRaf);
  gsRaf = requestAnimationFrame(gsLoop);
}

function closeGunsmith() {
  gsOpen = false;
  cancelAnimationFrame(gsRaf);
  $('gunsmith').classList.add('hidden');
  $('gunsmith').setAttribute('aria-hidden', 'true');
  /* 把当前选中的枪带出大厅 */
  profile.gunId = state.gsGunId;
  saveProfile();
  renderLobbyLoadout();
}

function recommendLoadout() {
  const gun = GUN_BY_ID.get(state.gsGunId) || GUNS[0];
  const lo = {};
  for (const slot of slotsFor(gun)) {
    const atts = attsFor(gun, slot);
    if (!atts.length) continue;
    let best = null;
    let bestScore = -1e9;
    for (const a of atts) {
      let score = 0;
      for (const [k, v] of Object.entries(a.mods || {})) {
        if (typeof v !== 'number') continue;
        if (k === 'magSet') score += (v - gun.mag) * 0.6;
        else if (k === 'zoom') score += v * 2;
        else if (k === 'reload') score -= v * 8;
        else if (k === 'ads') score -= v * 30;
        else score += v;
      }
      if (score > bestScore) { bestScore = score; best = a; }
    }
    if (best) lo[slot] = best.id;
  }
  profile.loadouts[gun.id] = lo;
  saveProfile();
  renderGsDetail();
  renderLobbyLoadout();
}

function bindGunsmith() {
  $('btnGunsmith').addEventListener('click', openGunsmith);
  $('gsClose').addEventListener('click', closeGunsmith);
  $('gunsmith').addEventListener('click', (e) => {
    if (e.target === $('gunsmith')) closeGunsmith();
  });
  $('gsSearch').addEventListener('input', (e) => {
    state.gsQuery = e.target.value || '';
    renderGsGunList();
  });
  $('gsRecommend').addEventListener('click', recommendLoadout);
  $('gsClear').addEventListener('click', () => {
    const gun = GUN_BY_ID.get(state.gsGunId) || GUNS[0];
    profile.loadouts[gun.id] = {};
    saveProfile();
    renderGsDetail();
    renderLobbyLoadout();
  });
  $('gsDrawerClose').addEventListener('click', () => {
    state.gsSlot = null;
    $('gsDrawer').classList.remove('open');
    renderGsDetail();
  });
}

/* ══════════════ 房间 ══════════════ */

function setOnlineStatus(text) {
  $('onlineStatus').textContent = text;
}

async function refreshRooms() {
  try {
    const res = await fetch('/api/rooms');
    if (!res.ok) throw new Error('bad');
    const data = await res.json();
    renderRooms(data.rooms || []);
    setOnlineStatus('在线 · ' + (data.rooms ? data.rooms.length : 0) + ' 个房间');
  } catch (err) {
    setOnlineStatus('服务器不可用');
  }
}

function renderRooms(rooms) {
  const list = $('roomList');
  list.innerHTML = '';
  if (!rooms.length) {
    const empty = document.createElement('div');
    empty.className = 'room-empty';
    empty.textContent = '还没有房间，点击上方「创建房间」成为房主吧。';
    list.appendChild(empty);
    return;
  }
  for (const room of rooms) {
    const def = MAP_DEFS[room.map] || MAP_DEFS.harbor;
    const row = document.createElement('div');
    row.className = 'room-item';

    const info = document.createElement('div');
    info.className = 'room-info';
    const nm = document.createElement('b');
    nm.textContent = room.name;
    const rule = room.teamMode ? ('团队竞技 · 先取 ' + (room.target || 30) + ' 杀') : '自由混战';
    const meta = document.createElement('span');
    meta.textContent = def.name + ' · ' + rule + ' · 房主 ' + (room.hostName || '—') + ' · 房间号 ' + room.id;
    info.appendChild(nm);
    info.appendChild(meta);

    const right = document.createElement('div');
    right.className = 'room-right';
    const count = document.createElement('span');
    count.className = 'room-count';
    count.textContent = room.playerCount + ' / ' + room.maxPlayers;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'primary-btn primary-btn--sm';
    btn.textContent = room.playerCount >= room.maxPlayers ? '已满' : '加入';
    btn.disabled = room.playerCount >= room.maxPlayers;
    btn.addEventListener('click', () => joinRoom(room));
    right.appendChild(count);
    right.appendChild(btn);

    row.appendChild(info);
    row.appendChild(right);
    list.appendChild(row);
  }
}

async function createRoom() {
  const btn = $('btnCreateRoom');
  btn.disabled = true;
  try {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: $('roomNameInput').value.trim() || playerName() + ' 的房间',
        map: state.mapId,
        maxPlayers: Number($('roomMaxSelect').value) || 6,
        hostName: playerName(),
        weapon: profile.gunId,
        teamMode: $('roomRuleSelect').value === 'team',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || '创建房间失败');
      return;
    }
    startGame('online', { room: data.room, playerId: data.playerId, initialSeq: data.seq || 0 });
  } catch (err) {
    alert('无法连接服务器，请确认服务已启动。');
  } finally {
    btn.disabled = false;
  }
}

async function joinRoom(room) {
  try {
    const res = await fetch(`/api/rooms/${room.id}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: playerName(), weapon: profile.gunId }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || '加入房间失败');
      refreshRooms();
      return;
    }
    startGame('online', { room: data.room, playerId: data.playerId, initialSeq: data.seq || 0 });
  } catch (err) {
    alert('无法连接服务器，请确认服务已启动。');
  }
}

/* ══════════════ 模式切换与开始游戏 ══════════════ */

function setMode(mode) {
  state.mode = mode;
  $('tabOnline').classList.toggle('active', mode === 'online');
  $('tabSolo').classList.toggle('active', mode === 'solo');
  $('onlinePanel').classList.toggle('hidden', mode !== 'online');
  $('soloPanel').classList.toggle('hidden', mode !== 'solo');
  if (mode === 'online') refreshRooms();
}

function startGame(mode, extra = {}) {
  if (game && game.running) return;
  const gun = getGun();
  const lo = getLoadout(gun);
  const opts = {
    mode,
    mapId: mode === 'online' && extra.room ? extra.room.map : state.mapId,
    gunId: gun.id,
    loadout: Object.assign({}, lo),
    playerName: playerName(),
    ...extra,
  };
  if (mode === 'solo') {
    opts.botCount = Number($('botCountSelect').value) || 5;
    opts.difficulty = $('botDiffSelect').value || 'normal';
    opts.teamMode = $('soloRuleSelect').value === 'team';
  }
  profile.name = opts.playerName;
  saveProfile();
  $('playerNameInput').value = opts.playerName;

  $('screenLobby').classList.add('hidden');
  $('screenGame').classList.remove('hidden');
  clearInterval(roomsTimer);

  if (!game) game = new Game();
  game.start(opts, () => {
    $('screenGame').classList.add('hidden');
    $('screenLobby').classList.remove('hidden');
    if (state.mode === 'online') {
      refreshRooms();
      roomsTimer = setInterval(refreshRooms, 3000);
    }
  });
}

/* ══════════════ 初始化 ══════════════ */

export function initLobby() {
  $('playerNameInput').value = profile.name;
  $('playerNameInput').addEventListener('change', () => {
    profile.name = playerName();
    $('playerNameInput').value = profile.name;
    saveProfile();
  });

  renderMaps();
  renderLobbyLoadout();
  bindGunsmith();

  $('tabOnline').addEventListener('click', () => setMode('online'));
  $('tabSolo').addEventListener('click', () => setMode('solo'));
  $('btnCreateRoom').addEventListener('click', createRoom);
  $('btnRefreshRooms').addEventListener('click', refreshRooms);
  $('btnStartSolo').addEventListener('click', () => startGame('solo'));

  setMode('online');
}

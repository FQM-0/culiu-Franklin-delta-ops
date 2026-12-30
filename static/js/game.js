import * as THREE from './vendor/three.module.js';
import {
  GUN_BY_ID, SLOT_META, slotsFor, lookupAtt, computeStats, buildGun, clamp, lerp,
} from './weapons.js';
import { Soldier } from './character.js';
import { MAP_DEFS, WorldMap } from './maps.js';

/* ════════════════════════════════════════════════════════════
   DELTA OPS — 第一人称战斗引擎
   ════════════════════════════════════════════════════════════ */

const EYE = 1.62;
const RADIUS = 0.36;
const GRAVITY = 16;
const JUMP_V = 5.4;
const BASE_FOV = 80;
const SYNC_INTERVAL = 0.085;
const RESPAWN_SECONDS = 3;
const MAX_HP = 100;

const BOT_NAMES = ['蝰蛇', '猎鹰', '幽灵', '赤蝎', '铁砧', '夜枭', '灰狼', '毒蜂', '磐石', '狂风', '孤狼', '冷刃'];
const BOT_CONFIG = {
  easy: { speed: 2.5, interval: 1.15, damage: 7, accuracy: 0.36, spread: 0.055 },
  normal: { speed: 3.1, interval: 0.8, damage: 10, accuracy: 0.5, spread: 0.04 },
  hard: { speed: 3.6, interval: 0.52, damage: 13, accuracy: 0.66, spread: 0.028 },
};
const FIRE_MODE_NAME = { auto: '全自动', semi: '半自动', burst: '三连发', pump: '泵动' };

/* ══════════════ 音效合成（WebAudio，无外部资源） ══════════════ */
class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.45;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (err) { /* 音频不可用时静默 */ }
  }

  setMuted(v) {
    this.muted = v;
    if (this.master) this.master.gain.value = v ? 0 : 0.45;
  }

  noise(dur) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  shot(opts = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const suppressed = !!opts.suppressed;
    const heavy = opts.heavy || 1;
    /* 枪声主体：带通噪声 */
    const src = this.noise(0.16);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = suppressed ? 900 : 1700 / heavy;
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    const peak = (suppressed ? 0.16 : 0.5) * (opts.volume == null ? 1 : opts.volume);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (suppressed ? 0.1 : 0.16));
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);

    /* 低频冲击 */
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(suppressed ? 110 : 150 / heavy, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime((suppressed ? 0.12 : 0.42) * (opts.volume == null ? 1 : opts.volume), t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(og).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  beep(freq, dur, gain = 0.18, type = 'square', when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  hit(head) {
    this.beep(head ? 1320 : 980, 0.06, 0.16, 'square');
  }

  kill() {
    this.beep(880, 0.07, 0.16, 'square');
    this.beep(1320, 0.1, 0.16, 'square', 0.06);
  }

  reload() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.noise(0.06);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(hp).connect(g).connect(this.master);
    src.start(t);
    this.beep(520, 0.05, 0.08, 'triangle', 0.16);
  }

  empty() {
    this.beep(320, 0.05, 0.1, 'square');
  }

  hurt() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

/* ══════════════ 小工具 ══════════════ */
function makeFlashTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.25, 'rgba(255,220,130,0.9)');
  grd.addColorStop(0.55, 'rgba(255,150,40,0.45)');
  grd.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,240,200,0.85)';
  g.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 10, 64 + Math.sin(a) * 10);
    g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c2 = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c2;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : -1;
}

function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function makeNameTag(name, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 72;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.5, 0.42, 1);
  sprite.userData = { canvas, tex, name, accent, lastHp: -1, lastDead: null };
  return sprite;
}

function paintNameTag(sprite, hp, dead) {
  const u = sprite.userData;
  const hpRounded = Math.round(hp);
  if (u.lastHp === hpRounded && u.lastDead === dead) return;
  u.lastHp = hpRounded;
  u.lastDead = dead;
  const g = u.canvas.getContext('2d');
  g.clearRect(0, 0, 256, 72);
  g.font = '700 30px "Avenir Next", "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(5,9,8,0.55)';
  g.fillText(u.name, 128, 26);
  g.fillStyle = dead ? '#8a9490' : u.accent;
  g.fillText(u.name, 128, 24);
  g.fillStyle = 'rgba(5,9,8,0.6)';
  g.fillRect(38, 52, 180, 12);
  if (!dead) {
    g.fillStyle = u.accent;
    g.fillRect(40, 54, Math.max(0, Math.min(1, hp / MAX_HP)) * 176, 8);
  }
  u.tex.needsUpdate = true;
}

/* ════════════════════════════════════════════════════════════
   Game
   ════════════════════════════════════════════════════════════ */
export class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.hud = document.getElementById('hud');
    this.sfx = new Sfx();
    this.renderer = null;
    this.running = false;
    this.paused = false;
    this.locked = false;
    this.raf = 0;
    this.time = 0;
    this.lastNow = 0;

    this.keys = new Set();
    this.mouseDown = false;
    this.adsHeld = false;
    this.mouseDX = 0;
    this.mouseDY = 0;

    this.scene = null;
    this.camera = null;
    this.map = null;
    this.worldDef = null;

    this.bots = [];
    this.remotes = new Map();
    this.tracers = [];
    this.sparks = [];
    this.pendingHits = [];
    this.lastSeq = 0;
    this.syncing = false;
    this.syncAcc = 0;

    this.opts = null;
    this.onExit = null;

    /* DOM 元素缓存 */
    this.el = {};
    for (const id of [
      'hud', 'hudMapName', 'hudMode', 'hudTimer', 'hudHpFill', 'hudHpText', 'hudKills', 'hudDeaths', 'hudScore',
      'hudGunName', 'hudAmmo', 'hudReserve', 'hudFireMode', 'hudAttachCount', 'crosshair', 'hitmarker',
      'killfeed', 'hurtVignette', 'respawnOverlay', 'respawnCount', 'pauseOverlay', 'pauseDesc',
      'scoreboard', 'sbBody', 'sbTitle', 'clickToStart', 'btnResume', 'btnQuit', 'gameBootError',
      'teamScore', 'tsBlue', 'tsRed', 'tsTarget', 'roundOverlay', 'roundTitle', 'roundDesc',
    ]) {
      this.el[id] = document.getElementById(id);
    }

    this._bound = {
      resize: () => this.onResize(),
      keydown: (e) => this.onKeyDown(e),
      keyup: (e) => this.onKeyUp(e),
      mousemove: (e) => this.onMouseMove(e),
      mousedown: (e) => this.onMouseDown(e),
      mouseup: (e) => this.onMouseUp(e),
      wheel: (e) => e.preventDefault(),
      contextmenu: (e) => e.preventDefault(),
      pointerlockchange: () => this.onPointerLockChange(),
      blur: () => { this.keys.clear(); },
    };

    this.el.btnResume.addEventListener('click', () => this.resume());
    this.el.btnQuit.addEventListener('click', () => this.stop());
  }

  /* ───────────── 启动 / 结束 ───────────── */

  start(opts, onExit) {
    this.opts = opts;
    this.onExit = onExit;
    this.mode = opts.mode || 'solo';
    this.room = opts.room || null;
    this.playerId = opts.playerId || null;
    this.playerName = opts.playerName || '指挥官';

    /* 团队竞技状态 */
    this.teamMode = this.mode === 'solo' ? opts.teamMode !== false : !!(this.room && this.room.teamMode);
    this.team = this.mode === 'solo' ? 'blue' : 'ffa';
    this.teamTarget = this.mode === 'solo' ? 20 : ((this.room && this.room.target) || 30);
    this.teamScore = { blue: 0, red: 0 };
    this.teamWin = null;
    this.roundResetT = 0;
    this._roundDescT = 0;

    const mapDef = MAP_DEFS[opts.mapId] || MAP_DEFS.harbor;
    this.worldDef = mapDef;

    if (!this.renderer) {
      try {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      } catch (err) {
        this.el.gameBootError.classList.remove('hidden');
        onExit && onExit();
        return;
      }
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

    /* 场景 */
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(mapDef.sky);
    this.scene.fog = new THREE.FogExp2(mapDef.fog, 0.011);

    const hemi = new THREE.HemisphereLight(0xbfd4d9, 0x1a1a14, 1.15);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(mapDef.sun, 2.1);
    sun.position.set(mapDef.sunPos[0], mapDef.sunPos[1], mapDef.sunPos[2]);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x6fb7c9, 0.35);
    fill.position.set(-10, 12, -14);
    this.scene.add(fill);

    this.map = new WorldMap(mapDef).build(this.scene);

    /* 相机 & 枪械视图模型 */
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.05, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.gunDef = GUN_BY_ID.get(opts.gunId) || GUN_BY_ID.get('M4A1');
    this.loadout = opts.loadout || {};
    this.stats = computeStats(this.gunDef, this.loadout);
    this.attachCount = slotsFor(this.gunDef).filter((s) => this.loadout[s]).length;

    this.flashTex = makeFlashTexture();
    this.buildViewModel();

    /* 玩家状态 */
    const spawn = this.pickSpawn(mapDef.spawns, []);
    this.player = {
      x: spawn[0], y: 0, z: spawn[1],
      vx: 0, vy: 0, vz: 0,
      yaw: spawn[2], pitch: 0,
      hp: MAX_HP, alive: true, kills: 0, deaths: 0, score: 0,
      grounded: true,
      bobPhase: 0,
      moving: false,
      sprinting: false,
    };
    this.yaw = this.player.yaw;
    this.pitch = 0;
    this.hp = MAX_HP;
    this.alive = true;
    this.kills = 0;
    this.deaths = 0;
    this.score = 0;
    this.respawnLocalT = 0;
    this.wasAlive = true;

    /* 武器运行时 */
    this.ammo = this.stats.mag;
    this.reserve = this.stats.mag * 4;
    this.reloading = false;
    this.reloadT = 0;
    this.reloadTotal = 0.01;
    this.nextFire = 0;
    this.fireModeIndex = 0;
    this.burstLeft = 0;
    this.firedSinceSync = false;
    this.muzzleT = 0;
    this.recoil = 0;
    this.adsT = 0;
    this.deathTilt = 0;
    this.hurtFlash = 0;
    this.camShake = 0;
    this.kickPitch = 0;
    this.kickYaw = 0;

    /* 模式初始化 */
    this.bots = [];
    this.remotes = new Map();
    this.pendingHits = [];
    this.lastSeq = opts.initialSeq || 0;
    this.syncing = false;
    this.syncAcc = 0;
    this.tracers = [];
    this.sparks = [];

    if (this.mode === 'solo') {
      const count = opts.botCount || 5;
      const diff = opts.difficulty || 'normal';
      this.botCfg = BOT_CONFIG[diff] || BOT_CONFIG.normal;
      this.spawnBots(count, this.teamMode);
      this.el.hudMode.textContent = (this.teamMode ? '团队对抗' : '个人混战') + ' · ' + ({ easy: '新兵', normal: '老兵', hard: '精英' }[diff] || '老兵');
      this.el.hudGunName.textContent = this.gunDef.name;
      this.el.hudMapName.textContent = mapDef.name;
    } else {
      this.el.hudMode.textContent = (this.teamMode ? '团队竞技 · ' : '自由混战 · ') + '房间 ' + this.room.id;
      this.el.hudGunName.textContent = this.gunDef.name;
      this.el.hudMapName.textContent = mapDef.name;
      /* 立即加入已存在玩家（若由房间列表直接进入则通过首次 sync 获取） */
    }

    this.el.hudAmmo.textContent = this.ammo;
    this.el.hudReserve.textContent = this.reserve;
    this.el.hudAttachCount.textContent = this.attachCount + ' 配件';
    this.el.hudFireMode.textContent = FIRE_MODE_NAME[this.currentFireMode()] || '半自动';
    this.el.hudKills.textContent = '0';
    this.el.hudDeaths.textContent = '0';
    this.el.hudScore.textContent = '0';
    this.el.hudHpText.textContent = '100';
    this.el.hudHpFill.style.width = '100%';
    this.el.hudHpFill.style.background = '';
    this.el.killfeed.innerHTML = '';
    this.el.respawnOverlay.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.scoreboard.classList.add('hidden');
    this.el.hurtVignette.style.opacity = '0';
    this.el.hud.classList.remove('hidden');
    this.el.clickToStart.classList.add('hidden');
    this.el.roundOverlay.classList.add('hidden');
    if (this.teamMode) this.el.teamScore.classList.remove('hidden');
    else this.el.teamScore.classList.add('hidden');
    this.updateTeamHud();
    this.paused = false;
    this.running = true;

    /* 键盘鼠标事件 */
    window.addEventListener('resize', this._bound.resize);
    document.addEventListener('keydown', this._bound.keydown);
    document.addEventListener('keyup', this._bound.keyup);
    document.addEventListener('mousemove', this._bound.mousemove);
    this.canvas.addEventListener('mousedown', this._bound.mousedown);
    window.addEventListener('mouseup', this._bound.mouseup);
    this.canvas.addEventListener('contextmenu', this._bound.contextmenu);
    this.canvas.addEventListener('wheel', this._bound.wheel, { passive: false });
    document.addEventListener('pointerlockchange', this._bound.pointerlockchange);
    window.addEventListener('blur', this._bound.blur);
    this.canvas.addEventListener('click', () => {
      if (this.running && !this.locked && !this.paused) this.requestLock();
    });

    this.onResize();
    this.sfx.ensure();
    this.requestLock();

    this.lastNow = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      let dt = (now - this.lastNow) / 1000;
      this.lastNow = now;
      dt = Math.min(0.1, Math.max(0, dt));
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
    this.addFeed([{ text: '已进入战场 · ' + mapDef.name, cls: 'sys' }]);
  }

  requestLock() {
    try {
      const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (err) { /* ignore */ }
  }

  onPointerLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    if (this.running && !this.locked && !this.paused && !this.stopRequested) {
      this.pause();
    }
  }

  pause() {
    if (this.paused || !this.running) return;
    this.paused = true;
    this.mouseDown = false;
    this.adsHeld = false;
    /* 退出指针锁定，确保鼠标可以点击暂停菜单按钮 */
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.el.pauseOverlay.classList.remove('hidden');
    this.el.pauseDesc.textContent = this.mode === 'online'
      ? '联机房间中你仍会留在房间内。点击继续返回战斗。'
      : '点击继续返回战斗。';
  }

  resume() {
    if (!this.running) return;
    this.el.pauseOverlay.classList.add('hidden');
    this.paused = false;
    this.sfx.ensure();
    this.requestLock();
    this.lastNow = performance.now();
  }

  stop() {
    if (!this.running) return;
    this.stopRequested = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this._bound.resize);
    document.removeEventListener('keydown', this._bound.keydown);
    document.removeEventListener('keyup', this._bound.keyup);
    document.removeEventListener('mousemove', this._bound.mousemove);
    this.canvas.removeEventListener('mousedown', this._bound.mousedown);
    window.removeEventListener('mouseup', this._bound.mouseup);
    this.canvas.removeEventListener('contextmenu', this._bound.contextmenu);
    this.canvas.removeEventListener('wheel', this._bound.wheel);
    document.removeEventListener('pointerlockchange', this._bound.pointerlockchange);
    window.removeEventListener('blur', this._bound.blur);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();

    /* 在线：离开房间 */
    if (this.mode === 'online' && this.room && this.playerId) {
      const body = JSON.stringify({ playerId: this.playerId });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(`/api/rooms/${this.room.id}/leave`, new Blob([body], { type: 'application/json' }));
        } else {
          fetch(`/api/rooms/${this.room.id}/leave`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true });
        }
      } catch (err) { /* ignore */ }
    }

    /* 清理场景 */
    this.cleanupScene();
    this.renderer.clear();
    this.el.hud.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.respawnOverlay.classList.add('hidden');
    this.el.scoreboard.classList.add('hidden');
    this.el.clickToStart.classList.add('hidden');
    this.stopRequested = false;
    const cb = this.onExit;
    if (cb) cb();
  }

  cleanupScene() {
    for (const bot of this.bots) this.disposeSoldier(bot.soldier);
    for (const rem of this.remotes.values()) {
      this.disposeSoldier(rem.soldier);
      if (rem.tag && rem.tag.parent) rem.tag.parent.remove(rem.tag);
      rem.tag && rem.tag.material.map && rem.tag.material.map.dispose();
      rem.tag && rem.tag.material.dispose();
    }
    for (const tr of this.tracers) {
      this.scene.remove(tr.line);
      tr.line.geometry.dispose();
      tr.line.material.dispose();
    }
    for (const sp of this.sparks) {
      this.scene.remove(sp.sprite);
      sp.sprite.material.dispose();
    }
    if (this.gunGroup) {
      this.camera.remove(this.gunGroup);
      this.disposeTreeGeometry(this.gunGroup);
    }
    if (this.gunFlash) this.gunFlash.material.dispose();
    if (this.flashTex) this.flashTex.dispose();
    if (this.map) this.map.dispose(this.scene);
    if (this.scene) {
      this.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    this.bots = [];
    this.remotes.clear();
    this.tracers = [];
    this.sparks = [];
    this.scene = null;
    this.camera = null;
    this.map = null;
  }

  disposeSoldier(soldier) {
    if (!soldier) return;
    if (soldier.root.parent) soldier.root.parent.remove(soldier.root);
    soldier.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  disposeTreeGeometry(root) {
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  /* ───────────── 视图模型 ───────────── */

  buildViewModel() {
    if (this.gunGroup) {
      this.camera.remove(this.gunGroup);
      this.disposeTreeGeometry(this.gunGroup);
    }
    if (this.gunFlash) {
      this.gunFlash.parent && this.gunFlash.parent.remove(this.gunFlash);
      this.gunFlash.material.dispose();
      this.gunFlash = null;
    }
    const gun = buildGun(this.gunDef, this.loadout, { arms: true });
    this.gunModel = gun;
    this.gunMeta = gun.userData.meta;
    gun.rotation.y = Math.PI;
    const group = new THREE.Group();
    group.add(gun);
    this.gunGroup = group;
    this.camera.add(group);

    /* 枪口火焰 */
    const flashMat = new THREE.SpriteMaterial({
      map: this.flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    });
    const flash = new THREE.Sprite(flashMat);
    flash.scale.set(0.2, 0.2, 1);
    const muzzle = this.gunMeta.muzzle || new THREE.Vector3(0, 0.06, 0.6);
    flash.position.copy(muzzle).add(new THREE.Vector3(0, 0, 0.06));
    flash.visible = false;
    gun.add(flash);
    this.gunFlash = flash;

    this.adsPos = new THREE.Vector3(
      (this.gunMeta.sight && this.gunMeta.sight.x) || 0,
      -((this.gunMeta.sight && this.gunMeta.sight.y) || 0.16),
      -0.27
    );
    this.hipPos = new THREE.Vector3(0.21, -0.235, -0.5);
    this.kickVec = new THREE.Vector3();

    /* 视图模型补光：让枪械与手模在阴影处也清晰可见 */
    if (!this.gunLight) {
      this.gunLight = new THREE.PointLight(0xfff0dc, 5.0, 3.2, 1.5);
      this.gunLight.position.set(0.35, 0.1, 0.15);
      this.camera.add(this.gunLight);
    }
  }

  currentFireMode() {
    const modes = this.stats.modes || ['semi'];
    return modes[this.fireModeIndex % modes.length];
  }

  /* ───────────── 事件处理 ───────────── */

  onResize() {
    if (!this.renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  onKeyDown(e) {
    if (!this.running) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      this.showScoreboard(true);
      return;
    }
    if (e.code === 'Escape') {
      if (!this.paused) this.pause();
      return;
    }
    if (this.paused) return;
    this.keys.add(e.code);
    if (e.code === 'KeyR') this.startReload();
    if (e.code === 'KeyB') this.cycleFireMode();
    if (e.code === 'KeyM') {
      this.sfx.setMuted(!this.sfx.muted);
      this.addFeed([{ text: this.sfx.muted ? '已静音' : '声音开启', cls: 'sys' }]);
    }
  }

  onKeyUp(e) {
    if (e.code === 'Tab') {
      this.showScoreboard(false);
      return;
    }
    this.keys.delete(e.code);
  }

  onMouseMove(e) {
    if (!this.running || this.paused || !this.locked) return;
    const st = this.stats;
    const zoomScale = lerp(1, 1 / Math.max(1, st.zoom * 0.9), this.adsT);
    const sens = 0.0022 * zoomScale;
    this.yaw -= e.movementX * sens;
    this.pitch -= e.movementY * sens;
    this.pitch = clamp(this.pitch, -1.45, 1.45);
    this.mouseDX += e.movementX;
    this.mouseDY += e.movementY;
  }

  onMouseDown(e) {
    if (!this.running || this.paused) return;
    if (!this.locked) {
      this.requestLock();
      return;
    }
    this.sfx.ensure();
    if (e.button === 0) {
      this.mouseDown = true;
      const mode = this.currentFireMode();
      if (mode === 'semi' || mode === 'pump') this.tryFire(true);
      else if (mode === 'burst' && this.burstLeft <= 0) this.burstLeft = this.gunDef.burst || 3;
    } else if (e.button === 2) {
      this.adsHeld = true;
    }
  }

  onMouseUp(e) {
    if (e.button === 0) this.mouseDown = false;
    if (e.button === 2) this.adsHeld = false;
  }

  cycleFireMode() {
    const modes = this.stats.modes || ['semi'];
    if (modes.length <= 1) return;
    this.fireModeIndex = (this.fireModeIndex + 1) % modes.length;
    this.burstLeft = 0;
    this.el.hudFireMode.textContent = FIRE_MODE_NAME[this.currentFireMode()] || '';
  }

  /* ───────────── 玩家移动与射击 ───────────── */

  pickSpawn(spawns, avoid) {
    let best = spawns[0];
    let bestScore = -1;
    for (let i = 0; i < 12; i++) {
      const s = spawns[Math.floor(Math.random() * spawns.length)];
      /* 跳过被掩体占据或紧贴掩体的出生点 */
      if (this.map.isBlocked(s[0], s[1], 1.1)) continue;
      let minD = 999;
      for (const a of avoid) minD = Math.min(minD, Math.hypot(s[0] - a.x, s[1] - a.z));
      const score = Math.min(minD, 40) + Math.random() * 6;
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return [best[0], best[1], Math.atan2(-(0 - best[0]), -(0 - best[1]))];
  }

  teleportToSpawn() {
    const enemies = [];
    if (this.mode === 'solo') {
      for (const b of this.bots) if (b.alive) enemies.push({ x: b.x, z: b.z });
    } else {
      for (const rem of this.remotes.values()) if (rem.alive) enemies.push({ x: rem.x, z: rem.z });
    }
    const s = this.pickSpawn(this.worldDef.spawns, enemies);
    const p = this.player;
    p.x = s[0]; p.z = s[1]; p.y = 0; p.vx = 0; p.vy = 0; p.vz = 0;
    this.yaw = Math.atan2(-(0 - p.x), -(0 - p.z));
    this.pitch = 0;
    p.grounded = true;
    this.ammo = this.stats.mag;
    this.reserve = this.stats.mag * 4;
    this.reloading = false;
    this.burstLeft = 0;
  }

  updatePlayer(dt) {
    const p = this.player;
    const keys = this.roundOver() ? new Set() : this.keys;
    const forward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const wantAds = this.adsHeld && this.alive && !this.reloading && !this.roundOver();
    const adsSpeed = 1 / Math.max(0.08, this.stats.adsTime);
    this.adsT = clamp(this.adsT + (wantAds ? adsSpeed : -adsSpeed * 1.4) * dt, 0, 1);

    this.sprinting = keys.has('ShiftLeft') && forward > 0 && !wantAds && !this.reloading;
    const baseSpeed = this.stats.moveSpeed * (this.adsT > 0.5 ? 0.62 : 1) * (this.sprinting ? 1.42 : 1);

    let mx = 0, mz = 0;
    if (forward !== 0 || strafe !== 0) {
      const len = Math.hypot(forward, strafe);
      const f = forward / len, s = strafe / len;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      mx = (-sy * f + cy * s) * baseSpeed;
      mz = (-cy * f - sy * s) * baseSpeed;
    }
    p.moving = (forward !== 0 || strafe !== 0);

    /* 跳跃与重力 */
    if (keys.has('Space') && p.grounded && this.alive) {
      p.vy = JUMP_V;
      p.grounded = false;
    }
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    }

    /* 水平位移 + 碰撞 */
    const nx = p.x + mx * dt;
    const nz = p.z + mz * dt;
    const resolved = this.map.resolveCircle(nx, nz, RADIUS);
    p.x = resolved.x;
    p.z = resolved.z;
    p.vx = mx;
    p.vz = mz;

    /* 视角晃动 */
    if (p.moving && p.grounded) {
      p.bobPhase += dt * (this.sprinting ? 13 : 9);
    }
    const bob = p.moving && p.grounded ? Math.sin(p.bobPhase) * (this.sprinting ? 0.03 : 0.017) : 0;

    /* 相机 */
    const camY = p.y + EYE + bob * (1 - this.adsT * 0.7);
    this.camera.position.set(p.x, camY, p.z);
    /* 后坐力恢复 */
    this.kickPitch += (0 - this.kickPitch) * Math.min(1, dt * 7);
    this.kickYaw += (0 - this.kickYaw) * Math.min(1, dt * 7);
    const shakeX = (Math.random() - 0.5) * this.camShake * 0.02;
    const shakeY = (Math.random() - 0.5) * this.camShake * 0.02;
    this.camShake = Math.max(0, this.camShake - dt * 6);
    this.camera.rotation.set(this.pitch + this.kickPitch + shakeY, this.yaw + this.kickYaw + shakeX, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
  }

  updateViewModel(dt) {
    if (!this.gunGroup) return;
    const p = this.player;
    const adsT = this.adsT;
    const st = this.stats;

    /* 位置：腰射 ↔ 开镜 */
    const basePos = this.hipPos.clone().lerp(this.adsPos, adsT);
    /* 移动摆动 */
    const bobX = p.moving && p.grounded ? Math.cos(p.bobPhase * 0.5) * 0.009 * (1 - adsT * 0.7) : 0;
    const bobY = p.moving && p.grounded ? Math.sin(p.bobPhase) * 0.007 * (1 - adsT * 0.7) : 0;
    /* 鼠标惯性 */
    const swayX = clamp(-this.mouseDX * 0.00035, -0.035, 0.035) * (1 - adsT * 0.4);
    const swayY = clamp(this.mouseDY * 0.00035, -0.03, 0.03) * (1 - adsT * 0.4);
    this.mouseDX *= Math.exp(-dt * 10);
    this.mouseDY *= Math.exp(-dt * 10);

    /* 后坐力 */
    this.recoil = Math.max(0, this.recoil - dt * (4.5 + this.recoil * 5));
    const rk = this.recoil;

    /* 换弹动画 */
    let reloadDip = 0;
    if (this.reloading) {
      const ph = 1 - this.reloadT / this.reloadTotal;
      reloadDip = Math.sin(Math.min(1, ph) * Math.PI);
    }

    /* 冲刺时枪口下压 */
    const sprintDip = this.sprinting ? 1 : 0;
    this.sprintDip = lerp(this.sprintDip || 0, sprintDip, Math.min(1, dt * 8));

    this.gunGroup.position.set(
      basePos.x + bobX + swayX,
      basePos.y + bobY + swayY - reloadDip * 0.11 - this.sprintDip * 0.05 - rk * 0.004,
      basePos.z + rk * 0.045
    );
    this.gunGroup.rotation.set(
      -swayY * 1.6 - reloadDip * 0.55 - rk * 0.05 - this.sprintDip * 0.22,
      -swayX * 1.8 + this.sprintDip * 0.35,
      reloadDip * 0.25
    );

    /* 枪口火焰计时 */
    if (this.gunFlash) {
      this.muzzleT -= dt;
      if (this.muzzleT <= 0) {
        this.gunFlash.visible = false;
      } else {
        this.gunFlash.visible = true;
        this.gunFlash.material.opacity = clamp(this.muzzleT / 0.05, 0, 1);
        this.gunFlash.material.rotation = Math.random() * Math.PI * 2;
      }
    }

    /* FOV：开镜缩放 */
    const targetFov = lerp(BASE_FOV, BASE_FOV / Math.max(1, st.zoom), adsT);
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    /* 准星：开镜淡化 */
    this.el.crosshair.style.opacity = this.alive ? String(1 - adsT * 0.85) : '0';

    /* 阵亡时枪械下沉 */
    if (!this.alive) {
      this.deathTilt = Math.min(1, this.deathTilt + dt * 2.4);
      this.gunGroup.position.y -= this.deathTilt * 0.5;
      this.gunGroup.rotation.x -= this.deathTilt * 0.6;
    } else {
      this.deathTilt = 0;
    }
  }

  startReload() {
    if (this.reloading || !this.alive) return;
    if (this.ammo >= this.stats.mag) return;
    if (this.reserve <= 0) return;
    this.reloading = true;
    this.reloadT = this.stats.reload;
    this.reloadTotal = this.stats.reload;
    this.burstLeft = 0;
    this.sfx.reload();
  }

  finishReload() {
    const need = this.stats.mag - this.ammo;
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
    this.reloading = false;
  }

  tryFire(fromClick) {
    if (!this.alive || this.reloading || this.roundOver()) return;
    if (this.time < this.nextFire) return;
    const mode = this.currentFireMode();
    if (mode === 'auto' && !this.mouseDown && !fromClick) return;
    if (this.ammo <= 0) {
      this.sfx.empty();
      this.nextFire = this.time + 0.25;
      if (this.reserve > 0) this.startReload();
      return;
    }
    this.nextFire = this.time + 60 / this.stats.rpm;
    this.fireShot();
  }

  spreadDirection(baseSpreadDeg) {
    /* 相机基向量 */
    const e = this.camera.matrixWorld.elements;
    const right = new THREE.Vector3(e[0], e[1], e[2]);
    const up = new THREE.Vector3(e[4], e[5], e[6]);
    const fwd = new THREE.Vector3(-e[8], -e[9], -e[10]);
    const movingMul = this.player.moving ? 1.45 : 1;
    const sprintMul = this.sprinting ? 2.2 : 1;
    const rad = (baseSpreadDeg * movingMul * sprintMul) * Math.PI / 180;
    const g1 = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const g2 = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const t = Math.tan(rad);
    return fwd.addScaledVector(right, g1 * t).addScaledVector(up, g2 * t).normalize();
  }

  fireShot() {
    const st = this.stats;
    this.ammo--;
    this.firedSinceSync = true;
    this.muzzleT = 0.05;
    const heavy = st.dmg > 60 ? 1.5 : st.dmg < 26 ? 0.8 : 1;
    this.sfx.shot({ suppressed: !!st.suppress, heavy });
    this.el.hudAmmo.textContent = this.ammo;

    const origin = this.camera.position.clone();
    const baseSpread = lerp(st.spreadHip, st.spreadAds, this.adsT);
    const muzzle = new THREE.Vector3();
    if (this.gunMeta && this.gunMeta.muzzle) {
      muzzle.copy(this.gunMeta.muzzle);
      this.gunModel.localToWorld(muzzle);
    } else {
      muzzle.copy(origin);
    }

    const shotAgg = new Map();
    for (let i = 0; i < (st.pellets || 1); i++) {
      const dir = this.spreadDirection(baseSpread);
      this.castBullet(origin, dir, muzzle, shotAgg);
    }
    /* 汇总命中（联机上报） */
    if (this.mode === 'online') {
      for (const [target, info] of shotAgg.entries()) {
        this.pendingHits.push({ target, dmg: Math.round(info.dmg * 10) / 10, head: info.head });
      }
    }

    /* 后坐力与镜头抖动 */
    const recoilMul = this.adsT > 0.5 ? 0.8 : 1;
    this.kickPitch += st.kickV * 0.012 * recoilMul;
    this.kickYaw += (Math.random() - 0.5) * st.kickH * 0.012 * recoilMul;
    this.recoil = Math.min(1.4, this.recoil + 0.55 + st.kick * 0.4);
    this.camShake = Math.min(1, this.camShake + 0.25 + st.kick * 0.25);
  }

  castBullet(origin, dir, muzzle, shotAgg) {
    const st = this.stats;
    const maxDist = 200;
    const wallDist = this.map.raycast(origin, dir, maxDist);

    /* 敌人命中检测 */
    let best = null;
    const spheres = [
      { part: 'head', y: 1.66, r: 0.19 },
      { part: 'body', y: 1.16, r: 0.34 },
      { part: 'legs', y: 0.55, r: 0.3 },
    ];

    const testTarget = (tx, ty, tz, targetKey, ref) => {
      for (const sp of spheres) {
        const t = raySphere(origin, dir, { x: tx, y: ty + sp.y, z: tz }, sp.r);
        if (t > 0 && t < wallDist && t < maxDist) {
          if (!best || t < best.t) best = { t, part: sp.part, targetKey, ref };
        }
      }
    };

    if (this.mode === 'solo') {
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        /* 团队模式：队友不可被射击（子弹穿过） */
        if (this.teamMode && bot.team === 'blue') continue;
        testTarget(bot.x, 0, bot.z, bot.name, bot);
      }
    } else {
      for (const rem of this.remotes.values()) {
        if (!rem.alive) continue;
        if (this.teamMode && rem.team === this.team) continue;
        testTarget(rem.x, 0, rem.z, rem.id, rem);
      }
    }

    const endDist = best ? best.t : wallDist;
    const endPoint = origin.clone().addScaledVector(dir, endDist);

    /* 弹道轨迹 */
    this.spawnTracer(muzzle, endPoint);

    if (best) {
      /* 距离衰减 */
      let dmg = st.dmg;
      if (endDist > st.rng) dmg *= clamp(1 - (endDist - st.rng) / (st.rng * 0.9), 0.3, 1);
      const head = best.part === 'head';
      const mul = head ? 1.65 : best.part === 'legs' ? 0.78 : 1;
      dmg *= mul;
      this.spawnSpark(endPoint, 0xff6b4a);

      if (this.mode === 'solo') {
        const bot = best.ref;
        bot.hp -= dmg;
        bot.hitT = 0.2;
        this.showHitmarker(head);
        this.sfx.hit(head);
        if (bot.hp <= 0) this.onBotKilled(bot, head);
      } else {
        const acc = shotAgg.get(best.targetKey) || { dmg: 0, head: false };
        acc.dmg += dmg;
        acc.head = acc.head || head;
        shotAgg.set(best.targetKey, acc);
        this.showHitmarker(head);
        this.sfx.hit(head);
      }
    } else if (wallDist < maxDist) {
      this.spawnSpark(endPoint, 0xffd27a);
    }
  }

  spawnTracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, ttl: 0.055, max: 0.055 });
  }

  spawnSpark(pos, color) {
    const mat = new THREE.SpriteMaterial({ map: this.flashTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.set(0.22, 0.22, 1);
    this.scene.add(sprite);
    this.sparks.push({ sprite, ttl: 0.14, max: 0.14 });
  }

  showHitmarker(head) {
    const el = this.el.hitmarker;
    el.className = 'hitmarker show' + (head ? ' head' : '');
    clearTimeout(this._hitmarkerTimer);
    this._hitmarkerTimer = setTimeout(() => { el.className = 'hitmarker'; }, 120);
  }

  /* ───────────── 受击 / 阵亡 ───────────── */

  takeDamage(dmg) {
    if (!this.alive || this.paused) return;
    if (this.mode === 'online') return; // 联机由服务器结算
    if (this.roundOver()) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtFlash = Math.min(1, this.hurtFlash + 0.35 + dmg * 0.02);
    this.sfx.hurt();
    this.camShake = Math.min(1.2, this.camShake + 0.4);
    if (this.hp <= 0) this.onLocalDeath();
  }

  onLocalDeath() {
    this.alive = false;
    this.deaths++;
    this.el.hudDeaths.textContent = this.deaths;
    this.mouseDown = false;
    this.adsHeld = false;
    this.respawnLocalT = RESPAWN_SECONDS;
    this.el.respawnCount.textContent = RESPAWN_SECONDS;
    this.el.respawnOverlay.classList.remove('hidden');
    this.addFeed([{ text: '你被击倒了', cls: 'bad' }]);
  }

  updateRespawnLocal(dt) {
    if (this.alive) return;
    this.respawnLocalT -= dt;
    this.el.respawnCount.textContent = Math.max(0, Math.ceil(this.respawnLocalT));
    if (this.respawnLocalT <= 0) {
      this.alive = true;
      this.hp = MAX_HP;
      this.teleportToSpawn();
      this.el.respawnOverlay.classList.add('hidden');
      this.addFeed([{ text: '重新部署完成', cls: 'sys' }]);
    }
  }

  /* ───────────── 团队竞技（练习模式本地结算） ───────────── */

  roundOver() {
    return !!this.teamWin;
  }

  updateTeamHud() {
    if (!this.el.teamScore) return;
    this.el.tsBlue.textContent = this.teamScore.blue;
    this.el.tsRed.textContent = this.teamScore.red;
    this.el.tsTarget.textContent = '先取 ' + this.teamTarget + ' 杀';
  }

  showRoundOverlay(winner, resetIn) {
    this.teamWin = winner;
    this.roundResetT = resetIn;
    this._roundDescT = 0.2;
    const myTeam = this.mode === 'solo' ? 'blue' : this.team;
    const win = winner === myTeam;
    this.el.roundTitle.textContent = (winner === 'blue' ? '蓝队' : '红队') + '获胜';
    this.el.roundTitle.className = win ? 'win' : 'lose';
    this.el.roundDesc.className = 'overlay-desc ' + (win ? 'win' : 'lose');
    this.paintRoundDesc();
    this.el.roundOverlay.classList.remove('hidden');
    this.mouseDown = false;
    this.adsHeld = false;
    this.sfx.kill();
    if (!win) this.sfx.beep(240, 0.3, 0.18, 'sawtooth');
  }

  paintRoundDesc() {
    const myTeam = this.mode === 'solo' ? 'blue' : this.team;
    const win = this.teamWin === myTeam;
    const sec = Math.max(0, Math.ceil(this.roundResetT));
    this.el.roundDesc.textContent = `蓝队 ${this.teamScore.blue} : ${this.teamScore.red} 红队 · ${win ? '你获胜了' : '你落败了'} · ${sec} 秒后开始新回合`;
  }

  checkTeamWin() {
    if (!this.teamMode || this.teamWin) return;
    if (this.teamScore.blue >= this.teamTarget || this.teamScore.red >= this.teamTarget) {
      const winner = this.teamScore.blue >= this.teamScore.red ? 'blue' : 'red';
      this.showRoundOverlay(winner, 5);
    }
  }

  resetSoloRound() {
    this.teamScore = { blue: 0, red: 0 };
    this.teamWin = null;
    this.roundResetT = 0;
    this.el.roundOverlay.classList.add('hidden');
    this.kills = 0;
    this.deaths = 0;
    this.score = 0;
    this.el.hudKills.textContent = '0';
    this.el.hudDeaths.textContent = '0';
    this.el.hudScore.textContent = '0';
    this.alive = true;
    this.hp = MAX_HP;
    this.el.respawnOverlay.classList.add('hidden');
    this.teleportToSpawn();
    this.updateTeamHud();
    for (const bot of this.bots) {
      const pt = this.randomFreePoint(this.player);
      bot.x = pt.x; bot.z = pt.z;
      bot.hp = MAX_HP;
      bot.alive = true;
      bot.dead = false;
      bot.fireT = 0.9 + Math.random() * 1.2;
      bot.target = null;
      bot.aimX = null;
      bot.aimZ = null;
      bot.see = false;
      bot.lastSeenT = 99;
      bot.soldier.dead = false;
      bot.yaw = Math.random() * Math.PI * 2;
      bot.soldier.setTransform(bot.x, 0, bot.z, bot.yaw);
      bot.tag.position.set(bot.x, 2.16, bot.z);
      paintNameTag(bot.tag, MAX_HP, false);
    }
    this.addFeed([{ text: '新回合开始 · 先取 ' + this.teamTarget + ' 杀', cls: 'sys' }]);
  }

  /* ───────────── NPC 机器人 ───────────── */

  spawnBots(count, teamMode) {
    const def = this.worldDef;
    const redCount = teamMode ? Math.ceil(count / 2) : count;
    const usedNames = new Set();
    const pickBotName = (team, idx) => {
      const prefix = team === 'blue' ? '蓝队·' : '';
      let k = idx % BOT_NAMES.length;
      let nm = prefix + BOT_NAMES[k];
      let guard = 0;
      while (usedNames.has(nm) && guard++ < BOT_NAMES.length) {
        k = (k + 1) % BOT_NAMES.length;
        nm = prefix + BOT_NAMES[k];
      }
      usedNames.add(nm);
      return nm;
    };
    let blueIdx = 0;
    let redIdx = 0;
    for (let i = 0; i < count; i++) {
      const isRed = !teamMode || i < redCount;
      const team = teamMode ? (isRed ? 'red' : 'blue') : 'ffa';
      const sp = def.botSpawns[(i * 3) % def.botSpawns.length];
      const x = sp[0] + (Math.random() - 0.5) * 2;
      const z = sp[1] + (Math.random() - 0.5) * 2;
      const resolved = this.map.resolveCircle(x, z, 0.5);
      const soldier = new Soldier({ night: i % 2 === 1 });
      soldier.setTransform(resolved.x, 0, resolved.z, Math.random() * Math.PI * 2);
      this.scene.add(soldier.root);
      soldier.update(0.016, 0);
      const name = pickBotName(team, isRed ? redIdx : blueIdx);
      if (isRed) redIdx++; else blueIdx++;

      const accent = team === 'blue' ? '#7fe3ff' : '#ff6a5c';
      const tag = makeNameTag(name, accent);
      tag.position.set(resolved.x, 2.16, resolved.z);
      this.scene.add(tag);
      paintNameTag(tag, MAX_HP, false);

      this.bots.push({
        name, team, soldier, tag,
        x: resolved.x, z: resolved.z, yaw: Math.random() * Math.PI * 2,
        hp: MAX_HP, alive: true, dead: false,
        respawnT: 0, fireT: 0.8 + Math.random() * 1.2,
        target: null, repathT: 0, strafeDir: Math.random() > 0.5 ? 1 : -1, strafeT: 0,
        see: false, lastSeenT: 99, speed: 0, hitT: 0,
        aimX: null, aimZ: null,
      });
    }
  }

  randomFreePoint(avoidPos) {
    const def = this.worldDef;
    const lim = def.half - 2.5;
    for (let i = 0; i < 24; i++) {
      const x = (Math.random() * 2 - 1) * lim;
      const z = (Math.random() * 2 - 1) * lim;
      if (this.map.isBlocked(x, z, 0.9)) continue;
      if (avoidPos && Math.hypot(x - avoidPos.x, z - avoidPos.z) < 14) continue;
      return { x, z };
    }
    return { x: 0, z: 0 };
  }

  respawnBot(bot) {
    const pt = this.randomFreePoint(this.player);
    bot.x = pt.x; bot.z = pt.z;
    bot.hp = MAX_HP;
    bot.alive = true;
    bot.dead = false;
    bot.fireT = 0.9 + Math.random() * 1.2;
    bot.target = null;
    bot.see = false;
    bot.lastSeenT = 99;
    bot.aimX = null;
    bot.aimZ = null;
    bot.soldier.dead = false;
    bot.soldier.setTransform(bot.x, 0, bot.z, Math.random() * Math.PI * 2);
    bot.yaw = Math.random() * Math.PI * 2;
    paintNameTag(bot.tag, bot.hp, false);
  }

  onBotKilled(bot, head) {
    bot.alive = false;
    bot.dead = true;
    bot.respawnT = 4 + Math.random() * 2;
    bot.soldier.dead = true;
    this.kills++;
    const pts = head ? 150 : 100;
    this.score += pts;
    this.el.hudKills.textContent = this.kills;
    this.el.hudScore.textContent = this.score;
    if (this.teamMode) {
      this.teamScore.blue++;
      this.updateTeamHud();
    }
    this.sfx.kill();
    this.addFeed([
      { text: this.playerName, cls: 'me' },
      { text: '击倒', cls: 'dim' },
      { text: bot.name, cls: this.teamMode ? 'enemy' : 'bot' },
      { text: (head ? '爆头 ' : '') + '+' + pts, cls: 'pts' },
    ]);
    this.checkTeamWin();
  }

  onBotKilledByBot(killer, victim, head) {
    victim.alive = false;
    victim.dead = true;
    victim.respawnT = 4 + Math.random() * 2;
    victim.soldier.dead = true;
    if (this.teamMode) {
      this.teamScore[killer.team] = (this.teamScore[killer.team] || 0) + 1;
      this.updateTeamHud();
    }
    const near = Math.hypot(victim.x - this.player.x, victim.z - this.player.z) < 28;
    if (near) this.sfx.hit(head);
    const parts = [
      { text: killer.name, cls: killer.team === 'blue' ? 'ally' : 'enemy' },
      { text: '击倒', cls: 'dim' },
      { text: victim.name, cls: victim.team === 'blue' ? 'ally' : 'enemy' },
    ];
    if (head) parts.push({ text: '爆头', cls: 'pts' });
    this.addFeed(parts);
    this.checkTeamWin();
  }

  updateBots(dt) {
    const cfg = this.botCfg;
    const p = this.player;
    const botEye = new THREE.Vector3();
    const eyeTmp = new THREE.Vector3();
    const spawnTmp = new THREE.Vector3();
    const playerEye = new THREE.Vector3(p.x, p.y + EYE, p.z);
    const frozen = this.roundOver();

    for (const bot of this.bots) {
      /* 阵亡处理 */
      if (!bot.alive) {
        bot.respawnT -= dt;
        bot.soldier.update(dt, 0);
        if (bot.respawnT <= 0 && !frozen) this.respawnBot(bot);
        bot.tag.position.set(bot.x, 2.16, bot.z);
        paintNameTag(bot.tag, 0, true);
        continue;
      }

      bot.hitT = Math.max(0, bot.hitT - dt);

      /* 目标选择：混战只打玩家；团队模式攻击所有敌人 */
      const enemies = [];
      if (!frozen) {
        if (this.alive && (!this.teamMode || bot.team === 'red')) {
          enemies.push({ kind: 'player', x: p.x, z: p.z, eyeY: p.y + EYE, ref: null });
        }
        if (this.teamMode) {
          for (const other of this.bots) {
            if (other === bot || !other.alive || other.team === bot.team) continue;
            enemies.push({ kind: 'bot', x: other.x, z: other.z, eyeY: 1.5, ref: other });
          }
        }
      }

      botEye.set(bot.x, 1.5, bot.z);
      let best = null;
      let bestDist = 1e9;
      for (const en of enemies) {
        const d = Math.hypot(en.x - bot.x, en.z - bot.z);
        if (d > 62) continue;
        eyeTmp.set(en.x, en.eyeY, en.z);
        if (!this.map.hasLineOfSight(botEye, eyeTmp)) continue;
        if (d < bestDist) { bestDist = d; best = en; }
      }
      if (best) {
        bot.see = true;
        bot.lastSeenT = 0;
        bot.aimX = best.x;
        bot.aimZ = best.z;
      } else {
        bot.see = false;
        bot.lastSeenT += dt;
      }
      if (bot.aimX == null) { bot.aimX = p.x; bot.aimZ = p.z; }

      const dx = bot.aimX - bot.x;
      const dz = bot.aimZ - bot.z;
      const dist = Math.hypot(dx, dz);

      /* 移动决策 */
      let moveX = 0, moveZ = 0;
      const speed = cfg.speed;
      if (bot.see) {
        bot.strafeT -= dt;
        if (bot.strafeT <= 0) {
          bot.strafeT = 0.9 + Math.random() * 1.2;
          bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
        }
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        if (dist > 17) {
          moveX = nx * speed; moveZ = nz * speed;
        } else if (dist < 6) {
          moveX = -nx * speed; moveZ = -nz * speed;
        } else {
          /* 侧向游走 */
          moveX = -nz * bot.strafeDir * speed * 0.8 + nx * speed * 0.15;
          moveZ = nx * bot.strafeDir * speed * 0.8 + nz * speed * 0.15;
        }
        bot.yaw = Math.atan2(dx, dz);
      } else if (!frozen) {
        /* 寻找 / 巡逻 */
        bot.repathT -= dt;
        if (!bot.target || bot.repathT <= 0) {
          bot.repathT = 4 + Math.random() * 3;
          if (bot.lastSeenT < 7 && bot.aimX != null) {
            /* 向目标最后方位推进 */
            const ang = Math.random() * Math.PI * 2;
            const r = Math.max(2, dist * 0.6);
            const tx = bot.aimX + Math.cos(ang) * r;
            const tz = bot.aimZ + Math.sin(ang) * r;
            const lim = this.worldDef.half - 2;
            if (!this.map.isBlocked(clamp(tx, -lim, lim), clamp(tz, -lim, lim), 0.8)) {
              bot.target = { x: clamp(tx, -lim, lim), z: clamp(tz, -lim, lim) };
            } else {
              bot.target = this.randomFreePoint(null);
            }
          } else {
            bot.target = this.randomFreePoint(null);
          }
        }
        const tx = bot.target.x - bot.x;
        const tz = bot.target.z - bot.z;
        const td = Math.hypot(tx, tz);
        if (td < 1.2) {
          bot.target = null;
        } else {
          moveX = (tx / td) * speed * 0.72;
          moveZ = (tz / td) * speed * 0.72;
          bot.yaw = Math.atan2(tx, tz);
        }
      }

      /* 位移 + 碰撞 */
      if (moveX !== 0 || moveZ !== 0) {
        const rx = this.map.resolveCircle(bot.x + moveX * dt, bot.z + moveZ * dt, 0.42);
        if (Math.abs(rx.x - bot.x) < 0.001 && Math.abs(rx.z - bot.z) < 0.001 && !bot.see) {
          bot.target = null;
        }
        bot.speed = Math.hypot((rx.x - bot.x) / dt, (rx.z - bot.z) / dt);
        bot.x = rx.x;
        bot.z = rx.z;
      } else {
        bot.speed = 0;
      }

      /* 开火 */
      if (bot.see && best && !frozen) {
        bot.fireT -= dt;
        if (bot.fireT <= 0) {
          bot.fireT = cfg.interval * (0.8 + Math.random() * 0.5);
          bot.soldier.triggerFire();
          bot.soldier.muzzleWorld(spawnTmp);
          const targetPos = new THREE.Vector3(
            best.x + (Math.random() - 0.5) * 0.9,
            best.eyeY - 0.55 + (Math.random() - 0.5) * 0.6,
            best.z + (Math.random() - 0.5) * 0.9
          );
          const dir = targetPos.clone().sub(spawnTmp).normalize();
          const wallDist = this.map.raycast(spawnTmp, dir, 80);
          const end = spawnTmp.clone().addScaledVector(dir, Math.min(wallDist, 70));
          this.spawnTracer(spawnTmp.clone(), end);
          this.spawnSpark(end, 0xffb066);
          const distFactor = clamp(1 - bestDist / 75, 0.25, 1);
          this.sfx.shot({ volume: clamp(0.5 * (1 - bestDist / 70), 0.06, 0.4), heavy: 1.1 });
          if (Math.random() < cfg.accuracy * distFactor) {
            const dmg = cfg.damage * (0.85 + Math.random() * 0.3);
            if (best.kind === 'player') {
              this.takeDamage(dmg);
            } else {
              const tb = best.ref;
              if (tb && tb.alive && tb !== bot) {
                tb.hp -= dmg;
                tb.hitT = 0.2;
                if (tb.hp <= 0) this.onBotKilledByBot(bot, tb, Math.random() < 0.18);
              }
            }
          }
        }
      }

      /* 更新角色动画与名牌 */
      bot.soldier.setTransform(bot.x, 0, bot.z, bot.yaw);
      bot.soldier.update(dt, bot.speed);
      bot.tag.position.set(bot.x, 2.16, bot.z);
      paintNameTag(bot.tag, bot.hp, false);
    }
  }

  /* ───────────── 联机 ───────────── */

  async syncTick() {
    if (!this.room || this.syncing) return;
    this.syncing = true;
    const p = this.player;
    const hits = this.pendingHits;
    this.pendingHits = [];
    const fired = this.firedSinceSync;
    this.firedSinceSync = false;
    try {
      const res = await fetch(`/api/rooms/${this.room.id}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: this.playerId,
          x: Math.round(p.x * 100) / 100,
          y: Math.round(p.y * 100) / 100,
          z: Math.round(p.z * 100) / 100,
          yaw: Math.round(this.yaw * 1000) / 1000,
          pitch: Math.round(this.pitch * 1000) / 1000,
          firing: fired,
          moving: p.moving,
          weapon: this.gunDef.id,
          hits,
          lastSeq: this.lastSeq,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 404) {
          this.addFeed([{ text: data.error || '房间已关闭', cls: 'bad' }]);
          this.syncing = false;
          setTimeout(() => { if (this.running) this.stop(); }, 1200);
          return;
        }
      } else if (this.running) {
        this.applyServerState(data);
      }
    } catch (err) { /* 网络抖动忽略 */ }
    this.syncing = false;
  }

  applyServerState(data) {
    this.lastSeq = data.seq;
    if (data.teamMode != null) this.teamMode = !!data.teamMode;
    if (data.teamMode) this.el.teamScore.classList.remove('hidden');
    const you = data.you;
    if (you && you.team && you.team !== 'ffa') this.team = you.team;
    if (data.teams) {
      this.teamScore = { blue: data.teams.blue || 0, red: data.teams.red || 0 };
      if (data.teams.target) this.teamTarget = data.teams.target;
      this.updateTeamHud();
      const winner = data.teams.winner;
      if (winner && !this.teamWin) {
        this.showRoundOverlay(winner, data.teams.resetIn || 6);
      } else if (winner && this.teamWin) {
        this.roundResetT = data.teams.resetIn || this.roundResetT;
      }
    }
    if (you) {
      /* 受伤闪光 */
      if (you.hp < this.hp - 0.5) {
        this.hurtFlash = Math.min(1, this.hurtFlash + 0.35);
        this.camShake = Math.min(1.2, this.camShake + 0.35);
        this.sfx.hurt();
      }
      this.hp = you.hp;
      this.kills = you.kills;
      this.deaths = you.deaths;
      this.el.hudKills.textContent = this.kills;
      this.el.hudDeaths.textContent = this.deaths;
      this.el.hudScore.textContent = this.kills * 100;

      const nowAlive = you.alive;
      if (nowAlive !== this.alive) {
        if (!nowAlive) {
          this.alive = false;
          this.mouseDown = false;
          this.adsHeld = false;
          this.el.respawnOverlay.classList.remove('hidden');
          this.addFeed([{ text: '你被击倒了', cls: 'bad' }]);
        } else {
          this.alive = true;
          this.el.respawnOverlay.classList.add('hidden');
          this.teleportToSpawn();
          this.addFeed([{ text: '重新部署完成', cls: 'sys' }]);
        }
      }
      if (!nowAlive) {
        this.el.respawnCount.textContent = Math.max(0, Math.ceil(you.respawnIn || 0));
      }
    }

    /* 其他玩家 */
    const seen = new Set();
    if (data.players) {
      for (const [pid, pl] of Object.entries(data.players)) {
        if (pid === this.playerId) continue;
        seen.add(pid);
        let rem = this.remotes.get(pid);
        if (!rem) rem = this.createRemote(pid, pl);
        if (!rem) continue;
        if (rem.team !== pl.team) {
          rem.team = pl.team;
          rem.tag.userData.accent = this.teamMode && pl.team === this.team ? '#7fe3ff' : '#ff6a5c';
          rem.tag.userData.lastHp = -1;
        }
        rem.name = pl.name;
        rem.tx = pl.x; rem.tz = pl.z; rem.tyaw = pl.yaw; rem.tpitch = pl.pitch || 0;
        rem.alive = pl.alive;
        rem.hp = pl.hp;
        rem.kills = pl.kills;
        rem.deaths = pl.deaths;
        if (pl.firing && !rem.firing) {
          rem.soldier.triggerFire();
          if (rem.alive) this.remoteShotEffect(rem);
        }
        rem.firing = pl.firing;
        rem.moving = pl.moving;
      }
    }
    for (const pid of [...this.remotes.keys()]) {
      if (!seen.has(pid)) this.removeRemote(pid);
    }

    /* 事件 */
    let gotKill = 0;
    if (data.events) {
      for (const ev of data.events) {
        if (ev.type === 'kill') {
          const mine = ev.killer === this.playerId;
          const victimMe = ev.victim === this.playerId;
          if (mine) { gotKill++; this.sfx.kill(); }
          const killerCls = mine ? 'me' : (this.teamMode ? (ev.killerTeam === this.team ? 'ally' : 'enemy') : 'enemy');
          const victimCls = victimMe ? 'me' : (this.teamMode ? (ev.victimTeam === this.team ? 'ally' : 'enemy') : 'enemy');
          const parts = [];
          parts.push({ text: ev.killerName + (mine ? '（你）' : ''), cls: killerCls });
          parts.push({ text: '击倒', cls: 'dim' });
          parts.push({ text: ev.victimName + (victimMe ? '（你）' : ''), cls: victimCls });
          if (ev.head) parts.push({ text: '爆头', cls: 'pts' });
          this.addFeed(parts);
        } else if (ev.type === 'join') {
          if (ev.id !== this.playerId) this.addFeed([{ text: ev.name + ' 加入了房间', cls: 'sys' }]);
        } else if (ev.type === 'leave') {
          if (ev.id !== this.playerId) this.addFeed([{ text: ev.name + ' 离开了房间', cls: 'sys' }]);
        } else if (ev.type === 'round_end') {
          if (!this.teamWin) this.showRoundOverlay(ev.winner, 6);
        } else if (ev.type === 'round_start') {
          this.teamWin = null;
          this.roundResetT = 0;
          this.el.roundOverlay.classList.add('hidden');
          this.alive = true;
          this.hp = MAX_HP;
          this.mouseDown = false;
          this.adsHeld = false;
          this.teleportToSpawn();
          this.addFeed([{ text: '新回合开始 · 先取 ' + this.teamTarget + ' 杀', cls: 'sys' }]);
        }
      }
    }
    if (gotKill) this.showHitmarker(true);
  }

  createRemote(pid, pl) {
    try {
      let h = 0;
      for (let i = 0; i < pid.length; i++) h = (h * 31 + pid.charCodeAt(i)) >>> 0;
      const soldier = new Soldier({ night: h % 2 === 1 });
      soldier.setTransform(pl.x, 0, pl.z, pl.yaw);
      this.scene.add(soldier.root);
      soldier.update(0.016, 0);
      const accent = this.teamMode && pl.team === this.team ? '#7fe3ff' : (this.teamMode ? '#ff6a5c' : '#ff6a5c');
      const tag = makeNameTag(pl.name || '玩家', accent);
      tag.position.set(pl.x, 2.16, pl.z);
      this.scene.add(tag);
      paintNameTag(tag, pl.hp, !pl.alive);
      const rem = {
        id: pid, name: pl.name, team: pl.team || 'ffa', soldier, tag,
        x: pl.x, z: pl.z, yaw: pl.yaw,
        tx: pl.x, tz: pl.z, tyaw: pl.yaw, tpitch: 0,
        speed: 0, hp: pl.hp, alive: pl.alive, kills: pl.kills, deaths: pl.deaths,
        firing: false, moving: false,
      };
      this.remotes.set(pid, rem);
      return rem;
    } catch (err) {
      return null;
    }
  }

  removeRemote(pid) {
    const rem = this.remotes.get(pid);
    if (!rem) return;
    this.disposeSoldier(rem.soldier);
    if (rem.tag.parent) rem.tag.parent.remove(rem.tag);
    if (rem.tag.material.map) rem.tag.material.map.dispose();
    rem.tag.material.dispose();
    this.remotes.delete(pid);
  }

  remoteShotEffect(rem) {
    const muzzle = new THREE.Vector3();
    rem.soldier.muzzleWorld(muzzle);
    const dir = new THREE.Vector3(Math.sin(rem.yaw), 0.02, Math.cos(rem.yaw));
    const wallDist = this.map.raycast(muzzle, dir, 90);
    const end = muzzle.clone().addScaledVector(dir, Math.min(wallDist, 80));
    this.spawnTracer(muzzle.clone(), end);
    const dist = muzzle.distanceTo(this.camera.position);
    this.sfx.shot({ volume: clamp(0.45 * (1 - dist / 70), 0.04, 0.35) });
  }

  updateRemotes(dt) {
    const k = 1 - Math.exp(-dt * 13);
    for (const rem of this.remotes.values()) {
      const dx = rem.tx - rem.x;
      const dz = rem.tz - rem.z;
      const dist = Math.hypot(dx, dz);
      /* 速度估算（用于动画） */
      const step = Math.min(1, k);
      const px = rem.x, pz = rem.z;
      rem.x += dx * step;
      rem.z += dz * step;
      const moved = Math.hypot(rem.x - px, rem.z - pz);
      const instSpeed = dt > 0 ? moved / dt : 0;
      rem.speed = lerp(rem.speed, instSpeed, 0.25);
      rem.yaw += angleDelta(rem.yaw, rem.tyaw) * Math.min(1, dt * 14);

      rem.soldier.dead = !rem.alive;
      rem.soldier.setTransform(rem.x, 0, rem.z, rem.yaw);
      rem.soldier.update(dt, rem.alive ? rem.speed : 0);
      rem.tag.position.set(rem.x, 2.16, rem.z);
      paintNameTag(rem.tag, rem.hp, !rem.alive);
    }
  }

  /* ───────────── 特效更新 ───────────── */

  updateEffects(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.ttl -= dt;
      tr.line.material.opacity = Math.max(0, tr.ttl / tr.max) * 0.85;
      if (tr.ttl <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.ttl -= dt;
      const u = 1 - sp.ttl / sp.max;
      sp.sprite.material.opacity = Math.max(0, 1 - u);
      const s = 0.22 + u * 0.3;
      sp.sprite.scale.set(s, s, 1);
      if (sp.ttl <= 0) {
        this.scene.remove(sp.sprite);
        sp.sprite.material.dispose();
        this.sparks.splice(i, 1);
      }
    }
    /* 受击红晕衰减 */
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
    if (this.hurtFlash > 0.005) {
      this.el.hurtVignette.style.opacity = String(Math.min(1, this.hurtFlash));
    } else if (this.hurtFlash === 0) {
      this.el.hurtVignette.style.opacity = '0';
    }
  }

  /* ───────────── 击杀播报 ───────────── */

  addFeed(parts) {
    const container = this.el.killfeed;
    const row = document.createElement('div');
    row.className = 'feed-item' + (parts.length === 1 && parts[0].cls === 'sys' ? ' feed-item--sys' : '');
    for (const part of parts) {
      const span = document.createElement('span');
      span.className = 'feed-' + part.cls;
      span.textContent = part.text;
      row.appendChild(span);
    }
    container.appendChild(row);
    while (container.children.length > 6) container.removeChild(container.firstChild);
    setTimeout(() => {
      if (row.parentNode === container) container.removeChild(row);
    }, 5200);
  }

  /* ───────────── 计分板 / HUD ───────────── */

  showScoreboard(show) {
    const sb = this.el.scoreboard;
    if (!show) {
      sb.classList.add('hidden');
      return;
    }
    if (this.paused) return;
    const rows = [];
    const teamTag = (team) => (this.teamMode ? (team === 'blue' ? '【蓝队】' : '【红队】') : '');
    if (this.mode === 'solo') {
      const myTag = this.teamMode ? teamTag('blue') : '';
      rows.push({ name: myTag + this.playerName + '（你）', kills: this.kills, deaths: this.deaths, state: this.alive ? '存活 ' + Math.round(this.hp) + ' HP' : '阵亡', me: true });
      for (const bot of this.bots) {
        rows.push({ name: bot.name, kills: 0, deaths: 0, state: bot.alive ? '存活 ' + Math.round(Math.max(0, bot.hp)) + ' HP' : '已阵亡', me: false });
      }
      this.el.sbTitle.textContent = this.teamMode
        ? `团队对抗 · 蓝队 ${this.teamScore.blue} : ${this.teamScore.red} 红队 · 先取 ${this.teamTarget} 杀`
        : '个人混战 · 击倒 ' + this.kills;
    } else {
      rows.push({ name: teamTag(this.team) + this.playerName + '（你）', kills: this.kills, deaths: this.deaths, state: this.alive ? '存活 ' + Math.round(this.hp) + ' HP' : '阵亡', me: true });
      for (const rem of this.remotes.values()) {
        rows.push({ name: teamTag(rem.team) + rem.name, kills: rem.kills || 0, deaths: rem.deaths || 0, state: rem.alive ? '存活 ' + Math.round(rem.hp) + ' HP' : '阵亡', me: false });
      }
      rows.sort((a, b) => b.kills - a.kills);
      this.el.sbTitle.textContent = this.teamMode
        ? `团队竞技 · 蓝队 ${this.teamScore.blue} : ${this.teamScore.red} 红队 · 先取 ${this.teamTarget} 杀`
        : '房间 ' + this.room.id + ' · ' + this.worldDef.name;
    }
    const body = this.el.sbBody;
    body.innerHTML = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      if (r.me) tr.className = 'me';
      for (const val of [r.name, r.kills, r.deaths, r.state]) {
        const td = document.createElement('td');
        td.textContent = String(val);
        tr.appendChild(td);
      }
      body.appendChild(tr);
    }
    sb.classList.remove('hidden');
  }

  updateHud() {
    /* 血量 */
    const hp = Math.max(0, Math.round(this.hp));
    if (this._lastHp !== hp) {
      this._lastHp = hp;
      this.el.hudHpText.textContent = hp;
      this.el.hudHpFill.style.width = hp + '%';
      this.el.hudHpFill.style.background = hp > 60 ? 'linear-gradient(90deg,#9be564,#c8ff3d)' : hp > 30 ? 'linear-gradient(90deg,#ffc14d,#ff9f1c)' : 'linear-gradient(90deg,#ff5d4d,#ff2f2f)';
    }
    /* 弹药 */
    if (this._lastAmmo !== this.ammo) {
      this._lastAmmo = this.ammo;
      this.el.hudAmmo.textContent = this.ammo;
      this.el.hudReserve.textContent = this.reserve;
      this.el.hudAmmo.style.color = this.ammo <= this.stats.mag * 0.2 ? '#ff5d4d' : '';
    }
    /* 计时 */
    const total = Math.floor(this.time);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    const timeText = mm + ':' + ss;
    if (this._lastTime !== timeText) {
      this._lastTime = timeText;
      this.el.hudTimer.textContent = timeText;
    }
  }

  /* ───────────── 主循环 ───────────── */

  update(dt) {
    if (!this.running) return;
    if (this.paused) return;

    this.time += dt;

    /* 首帧把状态喂给同步 */
    this.updatePlayer(dt);

    /* 开火（自动 / 连发） */
    if (this.alive && !this.reloading && !this.teamWin) {
      const mode = this.currentFireMode();
      if (mode === 'auto' && this.mouseDown) this.tryFire(false);
      else if (mode === 'burst' && this.burstLeft > 0 && this.time >= this.nextFire) {
        if (this.ammo > 0) {
          this.nextFire = this.time + 60 / this.stats.rpm;
          this.burstLeft--;
          this.fireShot();
        } else {
          this.burstLeft = 0;
        }
      }
    }
    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) this.finishReload();
    }

    /* 玩家阵亡（练习模式本地重生） */
    if (this.mode === 'solo') this.updateRespawnLocal(dt);

    /* 敌人 */
    if (this.mode === 'solo') this.updateBots(dt);
    else this.updateRemotes(dt);

    /* 联机同步 */
    if (this.mode === 'online') {
      this.syncAcc += dt;
      if (this.syncAcc >= SYNC_INTERVAL) {
        this.syncAcc = 0;
        this.syncTick();
      }
    }

    /* 团队回合结算倒计时 */
    if (this.teamWin) {
      this.roundResetT -= dt;
      this._roundDescT -= dt;
      if (this._roundDescT <= 0) {
        this._roundDescT = 0.2;
        this.paintRoundDesc();
      }
      if (this.mode === 'solo' && this.roundResetT <= 0) this.resetSoloRound();
    }

    this.updateViewModel(dt);
    this.updateEffects(dt);
    this.updateHud();
  }
}

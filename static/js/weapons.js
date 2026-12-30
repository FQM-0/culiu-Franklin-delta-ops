import * as THREE from './vendor/three.module.js';

/* ════════════════════════════════════════════════════════════
   DELTA RANGE — 三角洲行动 · 改枪台与靶场
   Part 1 · utils + data (weapons, attachments, ballistics)
   ════════════════════════════════════════════════════════════ */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const moveToward = (cur, tgt, step) => cur < tgt ? Math.min(tgt, cur + step) : Math.max(tgt, cur - step);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ══════════════ Categories ══════════════ */
const CATS = [
  { id: 'all', name: '全部', en: 'ALL', short: 'ALL' },
  { id: 'ar', name: '突击步枪', en: 'ASSAULT RIFLE', short: 'AR' },
  { id: 'smg', name: '冲锋枪', en: 'SMG', short: 'SMG' },
  { id: 'dmr', name: '射手步枪', en: 'MARKSMAN RIFLE', short: 'DMR' },
  { id: 'sniper', name: '狙击步枪', en: 'SNIPER RIFLE', short: 'SR' },
  { id: 'lmg', name: '轻机枪', en: 'LIGHT MACHINE GUN', short: 'LMG' },
  { id: 'shotgun', name: '霰弹枪', en: 'SHOTGUN', short: 'SG' },
  { id: 'pistol', name: '手枪', en: 'PISTOL', short: 'PST' },
];
const CAT_BY_ID = new Map(CATS.map((c) => [c.id, c]));

/* ══════════════ Weapon defaults ══════════════ */
const CAT_DEFAULTS = {
  ar: { dmg: 27, rpm: 720, mag: 30, rng: 46, rc: 56, st: 54, hd: 56, hip: 44, acc: 64, reload: 2.4, ads: 0.28, kick: 0.42, spread: 1.1, pellets: 1, modes: ['auto', 'semi'] },
  smg: { dmg: 22, rpm: 850, mag: 30, rng: 22, rc: 48, st: 50, hd: 70, hip: 62, acc: 42, reload: 2.1, ads: 0.22, kick: 0.28, spread: 1.35, pellets: 1, modes: ['auto', 'semi'] },
  dmr: { dmg: 48, rpm: 300, mag: 15, rng: 85, rc: 52, st: 60, hd: 46, hip: 34, acc: 80, reload: 2.7, ads: 0.36, kick: 0.75, spread: 0.7, pellets: 1, modes: ['semi'] },
  sniper: { dmg: 110, rpm: 45, mag: 5, rng: 130, rc: 45, st: 66, hd: 34, hip: 18, acc: 94, reload: 3.3, ads: 0.46, kick: 1.6, spread: 0.25, pellets: 1, modes: ['semi'] },
  lmg: { dmg: 34, rpm: 650, mag: 100, rng: 65, rc: 48, st: 44, hd: 32, hip: 24, acc: 55, reload: 4.2, ads: 0.44, kick: 0.5, spread: 1.5, pellets: 1, modes: ['auto'] },
  shotgun: { dmg: 11, rpm: 90, mag: 7, rng: 12, rc: 42, st: 48, hd: 58, hip: 52, acc: 40, reload: 2.8, ads: 0.26, kick: 1.2, spread: 3.2, pellets: 8, modes: ['pump'] },
  pistol: { dmg: 28, rpm: 380, mag: 15, rng: 22, rc: 44, st: 46, hd: 80, hip: 56, acc: 55, reload: 1.8, ads: 0.19, kick: 0.5, spread: 1.5, pellets: 1, modes: ['semi'] },
};

function g(id, name, cat, cal, o) {
  const base = CAT_DEFAULTS[cat];
  const def = Object.assign({}, base, o);
  def.id = id; def.name = name; def.cat = cat; def.cal = cal;
  def.pellets = def.pellets || 1;
  def.modes = def.modes || base.modes;
  if (!def.desc) def.desc = cal + ' 口径' + (CAT_BY_ID.get(cat)?.name || '') + '，经过靶场校准的标准配置。';
  return def;
}

/* ══════════════ 75 把三角洲行动枪械 ══════════════ */
const GUNS = [
  /* ── 突击步枪 ── */
  g('M4A1', 'M4A1 突击步枪', 'ar', '5.56×45mm', { dmg: 26, rpm: 800, mag: 30, rng: 48, rc: 60, st: 58, hd: 60, hip: 48, acc: 66, reload: 2.4, ads: 0.27, kick: 0.34, arch: 'ar', col: 'black', desc: '三角洲行动经典突击步枪，后坐力柔和、全距离稳定，是新手与老手都信赖的全能选择。' }),
  g('AK-12', 'AK-12 突击步枪', 'ar', '5.45×39mm', { dmg: 28, rpm: 700, mag: 30, rng: 46, rc: 54, st: 52, hd: 56, hip: 44, acc: 60, reload: 2.5, ads: 0.29, kick: 0.44, arch: 'ak', col: 'black', stock: 'tactical', brl: 0.26, desc: '模块化俄制突击步枪，中近距离伤害稳定，是烽火地带的性价比之王。' }),
  g('AKM', 'AKM 突击步枪', 'ar', '7.62×39mm', { dmg: 32, rpm: 600, mag: 30, rng: 42, rc: 48, st: 48, hd: 52, hip: 40, acc: 55, reload: 2.6, ads: 0.31, kick: 0.52, arch: 'ak', col: 'wood', wood: true, stock: 'solid', desc: '经典全威力突击步枪，火力凶猛，前几发后坐力需要技巧压制。' }),
  g('AKS-74U', 'AKS-74U 突击步枪', 'ar', '5.45×39mm', { dmg: 27, rpm: 650, mag: 30, rng: 40, rc: 50, st: 49, hd: 58, hip: 42, acc: 56, reload: 2.5, ads: 0.29, kick: 0.45, arch: 'ak', col: 'black', stock: 'skeleton', hg: 0.2, brl: 0.16, desc: '1979 年列装的短管卡宾型 AK，折叠托设计便于近距离机动。' }),
  g('AN-94', 'AN-94 突击步枪', 'ar', '5.45×39mm', { dmg: 29, rpm: 680, mag: 30, rng: 48, rc: 58, st: 58, hd: 54, hip: 44, acc: 68, reload: 2.5, ads: 0.3, kick: 0.38, arch: 'ak', col: 'black', stock: 'tactical', desc: '采用双发高速点射结构的俄制步枪，精度出色、后坐力可控。' }),
  g('AR-57', 'AR-57 突击步枪', 'ar', '5.7×28mm', { dmg: 24, rpm: 850, mag: 50, rng: 36, rc: 52, st: 50, hd: 64, hip: 50, acc: 58, reload: 2.2, ads: 0.25, kick: 0.3, arch: 'ar', col: 'gray', hg: 0.22, brl: 0.16, desc: '5.7mm 高速弹突击步枪，50 发弹匣与 850 RPM 射速适合近距离压制。' }),
  g('AS Val', 'AS Val 突击步枪', 'ar', '9×39mm', { dmg: 29, rpm: 850, mag: 20, rng: 28, rc: 50, st: 56, hd: 62, hip: 52, acc: 58, reload: 2.5, ads: 0.26, kick: 0.36, arch: 'ar', col: 'black', stock: 'skeleton', hg: 0.2, brl: 0.26, integratedSupp: true, desc: '俄式微声突击步枪，内置消音器带来极低暴露，近距离穿透力强大。' }),
  g('ASh-12', 'ASh-12 战斗步枪', 'ar', '12.7×55mm', { dmg: 52, rpm: 500, mag: 20, rng: 32, rc: 38, st: 36, hd: 44, hip: 30, acc: 48, reload: 3.0, ads: 0.36, kick: 0.9, arch: 'bullpup', col: 'black', hg: 0.16, brl: 0.22, bulk: 1.15, desc: '大口径无托战斗步枪，近距离单发威力惊人，代价是后坐力与操控。' }),
  g('AUG', 'AUG 突击步枪', 'ar', '5.56×45mm', { dmg: 27, rpm: 700, mag: 30, rng: 52, rc: 58, st: 62, hd: 50, hip: 42, acc: 68, reload: 2.4, ads: 0.3, kick: 0.36, arch: 'bullpup', col: 'olive', hg: 0.22, brl: 0.28, desc: '精确稳定的 5.56mm 无托步枪，中远距离表现优异，改装成本极低。' }),
  g('CAR-15', 'CAR-15 突击步枪', 'ar', '5.56×45mm', { dmg: 26, rpm: 750, mag: 20, rng: 44, rc: 52, st: 53, hd: 64, hip: 48, acc: 62, reload: 2.3, ads: 0.25, kick: 0.38, arch: 'ar', col: 'black', hg: 0.2, brl: 0.18, desc: '卡宾型 AR 步枪的经典代表，轻巧灵活、操控迅捷。' }),
  g('CI-19', 'CI-19 突击步枪', 'ar', '5.56×45mm', { dmg: 30, rpm: 680, mag: 30, rng: 50, rc: 64, st: 62, hd: 56, hip: 44, acc: 72, reload: 2.5, ads: 0.3, kick: 0.34, arch: 'ar', col: 'tan', hg: 0.28, brl: 0.24, desc: '全距离稳定、伤害与爆头倍率俱佳的赛季热门步枪。' }),
  g('G3', 'G3 战斗步枪', 'ar', '7.62×51mm', { dmg: 40, rpm: 520, mag: 20, rng: 62, rc: 46, st: 52, hd: 42, hip: 32, acc: 70, reload: 2.7, ads: 0.33, kick: 0.72, arch: 'ar', col: 'black', stock: 'solid', hg: 0.26, brl: 0.26, magStyle: 'box', desc: '经典可靠的 7.62mm 全威力战斗步枪，单发伤害高、精度优秀。' }),
  g('K416', 'K416 突击步枪', 'ar', '5.56×45mm', { dmg: 27, rpm: 800, mag: 30, rng: 42, rc: 58, st: 56, hd: 64, hip: 48, acc: 64, reload: 2.3, ads: 0.25, kick: 0.34, arch: 'ar', col: 'black', hg: 0.24, brl: 0.18, desc: '高射速、高穿透的德制突击步枪，近距离压制力极强。' }),
  g('K437', 'K437 突击步枪', 'ar', '5.56×45mm', { dmg: 31, rpm: 700, mag: 30, rng: 52, rc: 60, st: 58, hd: 56, hip: 44, acc: 68, reload: 2.4, ads: 0.28, kick: 0.38, arch: 'ar', col: 'olive', hg: 0.3, brl: 0.26, desc: 'S11 赛季顶级步枪，搭配长枪管组合后中远距离表现极为强势。' }),
  g('KC-17', 'KC-17 突击步枪', 'ar', '7.62×39mm', { dmg: 33, rpm: 650, mag: 30, rng: 48, rc: 54, st: 52, hd: 54, hip: 42, acc: 62, reload: 2.5, ads: 0.29, kick: 0.44, arch: 'ak', col: 'black', stock: 'tactical', desc: '高穿甲、高伤害的 7.62mm 步枪，配合过压弹可打出控制效果。' }),
  g('M16A4', 'M16A4 突击步枪', 'ar', '5.56×45mm', { dmg: 26, rpm: 800, mag: 30, rng: 56, rc: 60, st: 64, hd: 50, hip: 42, acc: 72, reload: 2.5, ads: 0.31, kick: 0.3, arch: 'ar', col: 'black', stock: 'solid', hg: 0.32, brl: 0.3, modes: ['burst', 'semi'], burst: 3, desc: '三连发点射步枪，精度极高，适合中远距离精准控枪。' }),
  g('M7', 'M7 战斗步枪', 'ar', '6.8×51mm', { dmg: 37, rpm: 650, mag: 20, rng: 58, rc: 52, st: 52, hd: 50, hip: 38, acc: 66, reload: 2.6, ads: 0.31, kick: 0.56, arch: 'ar', col: 'tan', hg: 0.3, brl: 0.24, magStyle: 'box', desc: '发射 6.8mm 全威力弹的新式战斗步枪，两枪爆头、远距离依旧精准。' }),
  g('MCX LT', 'MCX LT 突击步枪', 'ar', '.300 BLK', { dmg: 25, rpm: 840, mag: 30, rng: 34, rc: 54, st: 52, hd: 62, hip: 50, acc: 60, reload: 2.3, ads: 0.25, kick: 0.32, arch: 'ar', col: 'black', hg: 0.24, brl: 0.14, desc: '.300 BLK 近战利器，840 RPM 高射速与消音器搭配效果出色。' }),
  g('MDR', 'MDR 突击步枪', 'ar', '7.62×51mm', { dmg: 36, rpm: 650, mag: 20, rng: 52, rc: 50, st: 50, hd: 54, hip: 40, acc: 62, reload: 2.5, ads: 0.3, kick: 0.5, arch: 'bullpup', col: 'tan', hg: 0.22, brl: 0.26, desc: 'S11 新登场的 7.62mm 无托步枪，伤害惊人，后坐力是主要短板。' }),
  g('MK47', 'MK47 突击步枪', 'ar', '7.62×39mm', { dmg: 35, rpm: 625, mag: 30, rng: 48, rc: 50, st: 48, hd: 50, hip: 40, acc: 60, reload: 2.6, ads: 0.3, kick: 0.5, arch: 'ak', col: 'black', stock: 'tactical', hg: 0.26, brl: 0.26, magStyle: 'box', desc: '7.62×39 重火力 AR，40 发弹匣与高穿甲，节奏沉稳。' }),
  g('PTR-32', 'PTR-32 突击步枪', 'ar', '7.62×39mm', { dmg: 32, rpm: 600, mag: 30, rng: 44, rc: 48, st: 50, hd: 52, hip: 42, acc: 58, reload: 2.6, ads: 0.31, kick: 0.48, arch: 'ak', col: 'black', stock: 'solid', hg: 0.26, brl: 0.26, desc: '基于 G3 改进、通用 AK 弹匣的混血步枪，火力强大。' }),
  g('QBZ191', 'QBZ191 突击步枪', 'ar', '5.8×42mm', { dmg: 28, rpm: 750, mag: 30, rng: 48, rc: 58, st: 56, hd: 58, hip: 46, acc: 64, reload: 2.4, ads: 0.27, kick: 0.36, arch: 'ar', col: 'olive', hg: 0.28, brl: 0.24, desc: '新一代国产模块化突击步枪，射击手感舒适、全面均衡。' }),
  g('QBZ95-1', 'QBZ95-1 突击步枪', 'ar', '5.8×42mm', { dmg: 27, rpm: 700, mag: 30, rng: 46, rc: 56, st: 58, hd: 55, hip: 44, acc: 62, reload: 2.4, ads: 0.28, kick: 0.36, arch: 'bullpup', col: 'black', hg: 0.22, brl: 0.26, desc: '无托结构、射速较快、操控舒适，改进型具备空仓挂机功能。' }),
  g('RM277', 'RM277 突击步枪', 'ar', '6.8×51mm', { dmg: 31, rpm: 600, mag: 20, rng: 50, rc: 55, st: 56, hd: 54, hip: 40, acc: 64, reload: 2.5, ads: 0.3, kick: 0.42, arch: 'bullpup', col: 'olive', hg: 0.22, brl: 0.26, desc: '6.8mm 无托步枪，火力与操控平衡，适合中距离交火。' }),
  g('SCAR-H', 'SCAR-H 战斗步枪', 'ar', '7.62×51mm', { dmg: 36, rpm: 600, mag: 20, rng: 56, rc: 52, st: 54, hd: 48, hip: 36, acc: 66, reload: 2.7, ads: 0.32, kick: 0.55, arch: 'ar', col: 'tan', stock: 'solid', hg: 0.28, brl: 0.24, magStyle: 'box', desc: '比利时制造的 7.62mm 战斗步枪，精度可靠、模块化程度高。' }),
  g('SG552', 'SG552 突击步枪', 'ar', '5.56×45mm', { dmg: 27, rpm: 780, mag: 30, rng: 42, rc: 54, st: 52, hd: 66, hip: 48, acc: 60, reload: 2.2, ads: 0.24, kick: 0.38, arch: 'ar', col: 'black', stock: 'folding', hg: 0.18, brl: 0.14, desc: '短小精悍的瑞士突击步枪，开镜快、反应灵活。' }),

  /* ── 冲锋枪 ── */
  g('Bizon', '野牛 PP-19 冲锋枪', 'smg', '9×19mm', { dmg: 24, rpm: 700, mag: 64, rng: 22, rc: 46, st: 50, hd: 68, hip: 64, acc: 40, reload: 2.4, ads: 0.24, kick: 0.26, arch: 'smg', col: 'black', magStyle: 'bizon', stock: 'folding', desc: '独特的圆筒形螺旋供弹具，64 发大容量，近距离持续火力强。' }),
  g('K15', 'K15 冲锋枪', 'smg', '9×19mm', { dmg: 22, rpm: 900, mag: 30, rng: 22, rc: 48, st: 50, hd: 72, hip: 64, acc: 40, reload: 2.1, ads: 0.21, kick: 0.24, arch: 'smg', col: 'black', hg: 0.14, brl: 0.12, desc: '超高射速的全自动冲锋枪，近距离爆发力惊人。' }),
  g('MK4', 'MK4 冲锋枪', 'smg', '4.6×30mm', { dmg: 25, rpm: 800, mag: 30, rng: 24, rc: 48, st: 52, hd: 72, hip: 62, acc: 44, reload: 2.1, ads: 0.21, kick: 0.26, arch: 'smg', col: 'black', modes: ['burst', 'auto', 'semi'], burst: 3, desc: 'S11 赛季强势冲锋枪，可切换三连发与全自动，使用高等级弹药。' }),
  g('MP5', 'MP5 冲锋枪', 'smg', '9×19mm', { dmg: 23, rpm: 800, mag: 30, rng: 24, rc: 52, st: 54, hd: 74, hip: 62, acc: 46, reload: 2.1, ads: 0.21, kick: 0.24, arch: 'smg', col: 'black', stock: 'skeleton', hg: 0.16, brl: 0.14, desc: '各项性能完美平衡的经典冲锋枪，中近距离稳定可靠。' }),
  g('MP7', 'MP7 冲锋枪', 'smg', '4.6×30mm', { dmg: 20, rpm: 950, mag: 40, rng: 20, rc: 46, st: 48, hd: 76, hip: 64, acc: 38, reload: 1.9, ads: 0.19, kick: 0.22, arch: 'smg', col: 'black', stock: 'folding', hg: 0.12, brl: 0.1, desc: 'PDW 概念冲锋枪，射速极快、重量轻巧，室内近战利器。' }),
  g('P90', 'P90 冲锋枪', 'smg', '5.7×28mm', { dmg: 22, rpm: 900, mag: 50, rng: 24, rc: 50, st: 52, hd: 74, hip: 64, acc: 46, reload: 2.3, ads: 0.22, kick: 0.22, arch: 'p90', col: 'black', desc: '采用顶置弹匣的无托式冲锋枪，50 发容量与高射速兼顾。' }),
  g('QCQ171', 'QCQ171 冲锋枪', 'smg', '9×19mm', { dmg: 24, rpm: 800, mag: 30, rng: 22, rc: 48, st: 50, hd: 72, hip: 62, acc: 42, reload: 2.0, ads: 0.21, kick: 0.26, arch: 'smg', col: 'black', stock: 'skeleton', desc: '国产新型冲锋枪，射速与操控均衡，适合快速突进。' }),
  g('SMG-45', 'SMG-45 冲锋枪', 'smg', '.45 ACP', { dmg: 26, rpm: 750, mag: 25, rng: 24, rc: 50, st: 52, hd: 68, hip: 60, acc: 48, reload: 2.2, ads: 0.23, kick: 0.3, arch: 'smg', col: 'black', stock: 'folding', brl: 0.14, desc: '.45 口径冲锋枪，单发伤害高、后坐力柔和，近战表现全面。' }),
  g('SR-3M', 'SR-3M 冲锋枪', 'smg', '9×39mm', { dmg: 28, rpm: 850, mag: 30, rng: 26, rc: 46, st: 46, hd: 62, hip: 54, acc: 46, reload: 2.4, ads: 0.25, kick: 0.34, arch: 'smg', col: 'black', stock: 'folding', hg: 0.16, brl: 0.16, magStyle: 'curved', desc: '紧凑型 9×39mm 特种步枪，尺寸小巧却拥有强大穿甲火力。' }),
  g('UZI', 'UZI 冲锋枪', 'smg', '9×19mm', { dmg: 22, rpm: 900, mag: 25, rng: 18, rc: 44, st: 46, hd: 70, hip: 62, acc: 36, reload: 2.2, ads: 0.22, kick: 0.28, arch: 'smg', col: 'black', stock: 'folding', brl: 0.12, desc: '以色列经典冲锋枪，结构紧凑、射速高，近距离压制出色。' }),
  g('Vector', 'Vector 冲锋枪', 'smg', '.45 ACP', { dmg: 21, rpm: 1100, mag: 25, rng: 18, rc: 50, st: 50, hd: 74, hip: 62, acc: 40, reload: 2.0, ads: 0.2, kick: 0.2, arch: 'smg', col: 'black', stock: 'folding', hg: 0.1, brl: 0.08, desc: '.45 口径全自动冲锋枪，超高射速带来恐怖近距离爆发。' }),
  g('Vityaz', '勇士 Vityaz 冲锋枪', 'smg', '9×19mm', { dmg: 25, rpm: 800, mag: 30, rng: 24, rc: 48, st: 50, hd: 70, hip: 60, acc: 44, reload: 2.1, ads: 0.22, kick: 0.28, arch: 'smg', col: 'black', stock: 'skeleton', hg: 0.14, brl: 0.12, desc: '基于 AK 结构的冲锋枪，可靠耐用、操控熟悉。' }),

  /* ── 射手步枪 ── */
  g('Marlin', 'Marlin 杠杆步枪', 'dmr', '.45-70 Govt', { dmg: 62, rpm: 80, mag: 6, rng: 70, rc: 44, st: 54, hd: 48, hip: 30, acc: 82, reload: 3.2, ads: 0.34, kick: 1.0, arch: 'dmr', col: 'wood', wood: true, stock: 'solid', hg: 0.24, brl: 0.36, magStyle: 'lever', desc: '杠杆式步枪，爆头一枪致命，射速与操控均优于传统狙击枪。' }),
  g('M14', 'M14 射手步枪', 'dmr', '7.62×51mm', { dmg: 52, rpm: 300, mag: 20, rng: 80, rc: 50, st: 58, hd: 46, hip: 32, acc: 82, reload: 2.8, ads: 0.36, kick: 0.72, arch: 'dmr', col: 'wood', wood: true, stock: 'solid', hg: 0.28, brl: 0.36, desc: 'S11 赛季 SSS 级射手步枪，装填大容量弹匣后火力持续且致命。' }),
  g('Mini-14', 'Mini-14 射手步枪', 'dmr', '5.56×45mm', { dmg: 36, rpm: 320, mag: 20, rng: 65, rc: 54, st: 58, hd: 54, hip: 36, acc: 80, reload: 2.6, ads: 0.32, kick: 0.5, arch: 'dmr', col: 'wood', wood: true, stock: 'solid', hg: 0.24, brl: 0.26, desc: '半自动 5.56mm 步枪，后坐力温和、精度不错，机动性强。' }),
  g('PSG-1', 'PSG-1 射手步枪', 'dmr', '7.62×51mm', { dmg: 55, rpm: 280, mag: 20, rng: 95, rc: 58, st: 70, hd: 36, hip: 26, acc: 94, reload: 3.0, ads: 0.42, kick: 0.6, arch: 'dmr', col: 'black', stock: 'precision', hg: 0.3, brl: 0.42, bulk: 1.08, desc: '高精度半自动狙击步枪，稳定性极佳，适合远距离精确点射。' }),
  g('SKS', 'SKS 射手步枪', 'dmr', '7.62×39mm', { dmg: 40, rpm: 300, mag: 10, rng: 68, rc: 48, st: 54, hd: 50, hip: 34, acc: 80, reload: 2.7, ads: 0.34, kick: 0.62, arch: 'dmr', col: 'wood', wood: true, stock: 'solid', hg: 0.24, brl: 0.32, desc: '经典半自动卡宾枪，近距离表现出色，侧面后坐力略大。' }),
  g('SR-25', 'SR-25 射手步枪', 'dmr', '7.62×51mm', { dmg: 56, rpm: 260, mag: 20, rng: 92, rc: 56, st: 64, hd: 42, hip: 30, acc: 90, reload: 2.8, ads: 0.38, kick: 0.68, arch: 'dmr', col: 'black', stock: 'precision', hg: 0.32, brl: 0.36, desc: 'AR 系统 7.62mm 半自动步枪，人机工效上乘、精准度不俗。' }),
  g('SVD', 'SVD 狙击步枪', 'dmr', '7.62×54mmR', { dmg: 58, rpm: 240, mag: 10, rng: 98, rc: 52, st: 62, hd: 40, hip: 28, acc: 90, reload: 2.9, ads: 0.4, kick: 0.78, arch: 'dmr', col: 'wood', wood: true, stock: 'skeleton', hg: 0.3, brl: 0.44, desc: '苏制精确射手步枪，远距离持续火力与威力兼备。' }),
  g('VSS', 'VSS 射手步枪', 'dmr', '9×39mm', { dmg: 50, rpm: 360, mag: 20, rng: 60, rc: 54, st: 66, hd: 54, hip: 36, acc: 86, reload: 2.7, ads: 0.32, kick: 0.56, arch: 'dmr', col: 'wood', wood: true, stock: 'solid', hg: 0.28, brl: 0.4, integratedSupp: true, desc: '内置消音器的特种狙击步枪，亚音速弹隐蔽性极佳。' }),
  g('Mk14', 'Mk14 射手步枪', 'dmr', '7.62×51mm', { dmg: 54, rpm: 300, mag: 20, rng: 86, rc: 52, st: 58, hd: 44, hip: 30, acc: 86, reload: 2.8, ads: 0.37, kick: 0.74, arch: 'dmr', col: 'black', stock: 'precision', hg: 0.28, brl: 0.36, desc: '现代化改装的 M14，全自动或半自动切换，中远距离机动灵活。' }),
  g('M110', 'M110 射手步枪', 'dmr', '7.62×51mm', { dmg: 58, rpm: 260, mag: 20, rng: 94, rc: 56, st: 64, hd: 42, hip: 28, acc: 92, reload: 2.9, ads: 0.39, kick: 0.66, arch: 'dmr', col: 'tan', stock: 'precision', hg: 0.32, brl: 0.38, desc: '模块化 7.62mm 精确射手步枪，射击稳定、远距离精度出众。' }),

  /* ── 狙击步枪 ── */
  g('AWM', 'AWM 狙击步枪', 'sniper', '.338 LM', { dmg: 120, rpm: 42, mag: 5, rng: 140, rc: 44, st: 68, hd: 30, hip: 14, acc: 97, reload: 3.6, ads: 0.5, kick: 1.7, arch: 'sniper', col: 'olive', hg: 0.26, brl: 0.55, desc: '英国制造的 .338 栓动狙击步枪，精度与射程均属顶级。' }),
  g('CS/LR5', 'CS/LR5 狙击步枪', 'sniper', '7.62×51mm', { dmg: 105, rpm: 48, mag: 5, rng: 125, rc: 46, st: 66, hd: 34, hip: 16, acc: 94, reload: 3.4, ads: 0.46, kick: 1.5, arch: 'sniper', col: 'black', hg: 0.26, brl: 0.5, desc: '国产高精度狙击步枪，稳定可靠，适合远距离精确射击。' }),
  g('M700', 'M700 狙击步枪', 'sniper', '7.62×51mm', { dmg: 112, rpm: 46, mag: 5, rng: 128, rc: 46, st: 66, hd: 34, hip: 16, acc: 95, reload: 3.4, ads: 0.46, kick: 1.55, arch: 'sniper', col: 'black', stock: 'sniper', desc: '经典型号栓动狙击步枪，精度出色、改装空间巨大。' }),
  g('M82', 'M82 狙击步枪', 'sniper', '.50 BMG', { dmg: 165, rpm: 110, mag: 10, rng: 150, rc: 30, st: 40, hd: 22, hip: 10, acc: 92, reload: 4.2, ads: 0.58, kick: 2.6, arch: 'sniper', col: 'black', stock: 'sniper', hg: 0.3, brl: 0.58, bulk: 1.35, modes: ['semi'], desc: 'S9 赛季登场的 .50 反器材狙击步枪，半自动连射、一击必杀。' }),
  g('R93', 'R93 狙击步枪', 'sniper', '7.62×51mm', { dmg: 108, rpm: 50, mag: 5, rng: 120, rc: 48, st: 64, hd: 38, hip: 18, acc: 94, reload: 3.1, ads: 0.42, kick: 1.45, arch: 'sniper', col: 'black', stock: 'skeleton', desc: '直拉式枪机狙击步枪，上膛迅捷、重量轻巧。' }),
  g('SV-98', 'SV-98 狙击步枪', 'sniper', '7.62×54mmR', { dmg: 105, rpm: 48, mag: 5, rng: 118, rc: 46, st: 62, hd: 36, hip: 16, acc: 93, reload: 3.3, ads: 0.45, kick: 1.5, arch: 'sniper', col: 'olive', stock: 'skeleton', desc: '俄制栓动狙击步枪，枪管厚重、精度出众。' }),

  /* ── 轻机枪 ── */
  g('M249', 'M249 轻机枪', 'lmg', '5.56×45mm', { dmg: 32, rpm: 700, mag: 100, rng: 68, rc: 46, st: 42, hd: 28, hip: 22, acc: 52, reload: 4.6, ads: 0.46, kick: 0.46, arch: 'lmg', col: 'black', desc: '火力强劲的班用机枪，高射速与高伤害，适合压制射击。' }),
  g('M250', 'M250 通用机枪', 'lmg', '6.8×51mm', { dmg: 40, rpm: 600, mag: 75, rng: 72, rc: 42, st: 38, hd: 24, hip: 18, acc: 56, reload: 4.8, ads: 0.5, kick: 0.62, arch: 'lmg', col: 'tan', bulk: 1.15, desc: '发射 6.8mm 全威力弹的弹链机枪，三枪即可击穿高级护甲。' }),
  g('PKM', 'PKM 通用机枪', 'lmg', '7.62×54mmR', { dmg: 42, rpm: 600, mag: 100, rng: 74, rc: 40, st: 38, hd: 24, hip: 18, acc: 50, reload: 4.7, ads: 0.5, kick: 0.66, arch: 'lmg', col: 'black', desc: '全威力弹通用机枪，中等射速且具备强大压制力。' }),
  g('QJB201', 'QJB201 轻机枪', 'lmg', '5.8×42mm', { dmg: 34, rpm: 650, mag: 80, rng: 62, rc: 48, st: 44, hd: 32, hip: 24, acc: 54, reload: 4.3, ads: 0.42, kick: 0.48, arch: 'lmg', col: 'black', desc: '国产新型班用机枪，重量更轻、操控优于传统机枪。' }),

  /* ── 霰弹枪 ── */
  g('M1014', 'M1014 霰弹枪', 'shotgun', '12 Gauge', { dmg: 11, rpm: 200, mag: 7, rng: 14, rc: 42, st: 48, hd: 58, hip: 52, acc: 44, reload: 2.6, ads: 0.26, kick: 1.1, pellets: 9, modes: ['semi'], arch: 'shotgun', col: 'black', stock: 'tactical', hg: 0.22, brl: 0.4, desc: '可靠全面的 12 号半自动霰弹枪，每次发射 9 颗弹丸。' }),
  g('S12K', 'S12K 霰弹枪', 'shotgun', '12 Gauge', { dmg: 11, rpm: 280, mag: 8, rng: 14, rc: 40, st: 44, hd: 56, hip: 50, acc: 40, reload: 2.5, ads: 0.26, kick: 1.15, pellets: 8, modes: ['semi'], arch: 'shotgun', col: 'black', stock: 'tactical', magStyle: 'box', hg: 0.2, brl: 0.34, desc: '弹匣供弹的半自动霰弹枪，连续射击火力凶猛，后坐力较大。' }),
  g('M870', 'M870 霰弹枪', 'shotgun', '12 Gauge', { dmg: 14, rpm: 65, mag: 7, rng: 16, rc: 44, st: 48, hd: 56, hip: 50, acc: 46, reload: 3.0, ads: 0.28, kick: 1.4, pellets: 8, modes: ['pump'], arch: 'shotgun', col: 'wood', wood: true, stock: 'solid', hg: 0.22, brl: 0.44, desc: '经典可靠的 12 号泵动霰弹枪，单发威力更高。' }),
  g('FS-12', 'FS-12 霰弹枪', 'shotgun', '12 Gauge', { dmg: 11, rpm: 170, mag: 10, rng: 15, rc: 42, st: 48, hd: 56, hip: 52, acc: 42, reload: 2.6, ads: 0.26, kick: 1.1, pellets: 8, modes: ['pump', 'semi'], arch: 'shotgun', col: 'black', stock: 'tactical', magStyle: 'box', hg: 0.22, brl: 0.36, desc: 'S10 赛季加入的首把三阶霰弹枪，支持泵动与半自动切换。' }),
  g('725', '725 双管霰弹枪', 'shotgun', '12 Gauge', { dmg: 16, rpm: 150, mag: 2, rng: 12, rc: 40, st: 46, hd: 64, hip: 54, acc: 48, reload: 2.4, ads: 0.24, kick: 1.6, pellets: 10, modes: ['semi'], arch: 'shotgun', col: 'wood', wood: true, stock: 'solid', hg: 0.2, brl: 0.5, doubleBarrel: true, desc: '双管猎枪，每次射击 10 颗弹丸，近距离瞬间爆发极高。' }),

  /* ── 手枪 ── */
  g('G17', 'G17 手枪', 'pistol', '9×19mm', { dmg: 26, rpm: 380, mag: 17, rng: 20, rc: 46, st: 48, hd: 82, hip: 58, acc: 56, reload: 1.7, ads: 0.18, kick: 0.46, arch: 'pistol', col: 'black', desc: '经典聚合物手枪，弹容量大、操控轻快，是可靠的副武器。' }),
  g('G18', 'G18 手枪', 'pistol', '9×19mm', { dmg: 22, rpm: 1100, mag: 19, rng: 18, rc: 40, st: 40, hd: 80, hip: 56, acc: 46, reload: 1.9, ads: 0.19, kick: 0.3, modes: ['auto', 'semi'], arch: 'pistol', col: 'black', desc: '可全自动射击的格洛克，1100 RPM 射速，贴脸爆发恐怖。' }),
  g('93R', '93R 手枪', 'pistol', '9×19mm', { dmg: 23, rpm: 1100, mag: 15, rng: 18, rc: 42, st: 42, hd: 80, hip: 56, acc: 48, reload: 1.8, ads: 0.19, kick: 0.34, modes: ['burst', 'semi'], burst: 3, arch: 'pistol', col: 'black', desc: '支持三连发点射的冲锋手枪，瞬间输出密集。' }),
  g('Desert Eagle', '沙漠之鹰手枪', 'pistol', '.50 AE', { dmg: 58, rpm: 220, mag: 7, rng: 26, rc: 34, st: 38, hd: 70, hip: 44, acc: 54, reload: 2.2, ads: 0.24, kick: 1.0, arch: 'pistol', col: 'silver', bulk: 1.2, desc: '大口径半自动手枪，.50 AE 弹药近距离两枪致命。' }),
  g('M1911', 'M1911 手枪', 'pistol', '.45 ACP', { dmg: 36, rpm: 300, mag: 7, rng: 22, rc: 44, st: 46, hd: 76, hip: 52, acc: 58, reload: 1.9, ads: 0.2, kick: 0.68, arch: 'pistol', col: 'gray', desc: '百年经典 .45 手枪，单发威力可靠、手感扎实。' }),
  g('QSZ-92G', 'QSZ-92G 手枪', 'pistol', '9×19mm', { dmg: 25, rpm: 360, mag: 15, rng: 20, rc: 46, st: 48, hd: 82, hip: 58, acc: 54, reload: 1.7, ads: 0.18, kick: 0.44, arch: 'pistol', col: 'black', desc: '国产制式手枪，操控顺手、可靠性高。' }),
  g('.357', '.357 左轮手枪', 'pistol', '.357 Mag', { dmg: 64, rpm: 160, mag: 6, rng: 28, rc: 36, st: 40, hd: 66, hip: 44, acc: 58, reload: 2.6, ads: 0.26, kick: 1.15, arch: 'pistol', col: 'silver', revolver: true, desc: '大威力左轮手枪，转轮供弹，单发伤害极高。' }),
  g('Fireworks', '礼花发射器', 'pistol', '烟花弹', { dmg: 18, rpm: 90, mag: 1, rng: 12, rc: 30, st: 30, hd: 62, hip: 40, acc: 30, reload: 2.4, ads: 0.3, kick: 0.8, arch: 'pistol', col: 'red', bulk: 1.3, desc: '节庆限定礼花发射器，单发装填，娱乐性拉满。' }),
];

const GUN_BY_ID = new Map(GUNS.map((gun) => [gun.id, gun]));

/* ══════════════ Model config helpers ══════════════ */
const ARCH_DEFAULT_BY_CAT = { ar: 'ar', smg: 'smg', dmr: 'dmr', sniper: 'sniper', lmg: 'lmg', shotgun: 'shotgun', pistol: 'pistol' };
const ARCH_MODEL_DEFAULT = {
  ar: { hg: 0.26, brl: 0.2, col: 'black', stock: 'tactical' },
  ak: { hg: 0.26, brl: 0.24, col: 'black', stock: 'solid' },
  bullpup: { hg: 0.2, brl: 0.22, col: 'black', stock: 'none' },
  smg: { hg: 0.14, brl: 0.1, col: 'black', stock: 'folding' },
  p90: { hg: 0.1, brl: 0.08, col: 'black', stock: 'none' },
  dmr: { hg: 0.3, brl: 0.34, col: 'black', stock: 'precision' },
  sniper: { hg: 0.28, brl: 0.5, col: 'black', stock: 'sniper' },
  lmg: { hg: 0.3, brl: 0.42, col: 'black', stock: 'solid' },
  shotgun: { hg: 0.22, brl: 0.42, col: 'black', stock: 'solid' },
  pistol: { hg: 0, brl: 0.1, col: 'black', stock: 'none' },
};

function famOf(gun) {
  return gun.arch || ARCH_DEFAULT_BY_CAT[gun.cat] || 'ar';
}

function modelCfg(gun) {
  const arch = famOf(gun);
  const base = Object.assign({}, ARCH_MODEL_DEFAULT[arch] || ARCH_MODEL_DEFAULT.ar);
  return {
    arch,
    hg: gun.hg != null ? gun.hg : base.hg,
    brl: gun.brl != null ? gun.brl : base.brl,
    col: gun.col || base.col,
    stock: gun.stock || base.stock,
    wood: !!gun.wood,
    magStyle: gun.magStyle || null,
    integratedSupp: !!gun.integratedSupp,
    bulk: gun.bulk || 1,
    doubleBarrel: !!gun.doubleBarrel,
    revolver: !!gun.revolver,
    opticZ: gun.opticZ != null ? gun.opticZ : null,
    gun,
  };
}

/* ══════════════ Attachment library ══════════════ */
const F_LONG = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'sniper', 'lmg', 'shotgun'];
const F_RIFLE = ['ar', 'ak', 'bullpup', 'dmr', 'lmg'];
const F_AUTO = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'lmg'];
const F_SMG = ['smg', 'p90'];
const F_DMR_SR = ['dmr', 'sniper'];
const F_SR = ['sniper'];
const F_LMG = ['lmg'];
const F_SG = ['shotgun'];
const F_PST = ['pistol'];
const F_STOCK = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'sniper', 'lmg', 'shotgun'];
const F_FG = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'lmg', 'shotgun'];
const F_HG = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'sniper', 'lmg'];
const F_PANEL = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'lmg', 'shotgun'];
const F_BIPOD = ['ar', 'ak', 'bullpup', 'dmr', 'sniper', 'lmg'];
const F_CHEEK = ['ar', 'ak', 'bullpup', 'smg', 'p90', 'dmr', 'sniper', 'lmg', 'shotgun'];
const F_OPT1 = F_LONG.concat(['pistol']);

const ATT = [];
const ATT_BY_KEY = new Map();

function reg(slot, id, name, fit, mods, style, desc, only) {
  const a = { id, slot, name, fit, mods, style: style || '', desc: desc || '', only: only || null, gen: false };
  ATT.push(a);
  ATT_BY_KEY.set(id, a);
  return a;
}

/* ── 枪口 ── */
reg('muzzle', 'm_comp', '战术补偿器', F_RIFLE, { rc: 6, st: -2, hd: -2 }, 'comp', '向上排气抵消枪口上跳，降低垂直后坐力。');
reg('muzzle', 'm_brake', '双室制退器', F_RIFLE, { rc: 9, st: -3, hd: -3, ads: 0.02 }, 'brake', '双腔制退结构，大幅压制后坐力，但会增加枪口焰与操控负担。');
reg('muzzle', 'm_flash', '三叉消焰器', F_LONG, { st: 2, hd: 1, flash: -0.5 }, 'flash', '叉状结构打散枪口焰，提升隐蔽性与据枪稳定。');
reg('muzzle', 'm_supp_tac', '战术消音器', F_RIFLE, { rc: 3, st: 2, hd: -4, suppress: 1 }, 'supp', '有效降低枪声与枪口焰，机动性略有下降。');
reg('muzzle', 'm_supp_prac', '实用消音器', F_RIFLE, { rc: 2, st: 3, hd: -3, rng: 5, suppress: 1 }, 'supp', '枪口初速略有提升，同时提供后坐力控制与据枪稳定性。');
reg('muzzle', 'm_supp_heavy', '重型消音器', F_RIFLE, { rc: 5, st: 3, hd: -6, rng: 3, suppress: 1 }, 'supp_big', '大容积消音腔，消音效果与控枪更好，重量明显增加。');
reg('muzzle', 'm_supp_light', '轻量消音器', F_RIFLE, { st: 1, hd: -2, suppress: 1 }, 'supp_short', '短款轻量消音器，仅小幅影响操控。');
reg('muzzle', 'm_ti', '钛金制退器', F_RIFLE, { rc: 7, hd: -1, ads: 0.01 }, 'brake', '钛合金 CNC 制退器，轻量化同时提供出色控枪。');
reg('muzzle', 'm_big', '巨型制退器', ['ar', 'ak', 'bullpup', 'lmg', 'dmr'], { rc: 11, st: 1, hd: -5, ads: 0.03 }, 'brake_big', '大口径重型制退器，极限压制后坐力，操控明显变慢。');
reg('muzzle', 'm_short', '短款消焰器', F_LONG, { hd: 2, st: 1 }, 'flash', '紧凑型消焰器，几乎不增加重量。');
reg('muzzle', 'm_compsupp', '消音补偿器', F_RIFLE, { rc: 4, st: 1, hd: -4, suppress: 1 }, 'supp', '兼顾消音与补偿排气，均衡之选。');
reg('muzzle', 'm_smg_supp', '冲锋枪消音器', F_SMG, { st: 2, hd: -2, suppress: 1 }, 'supp_short', '短枪管专用消音器（9mm / 4.6mm）。');
reg('muzzle', 'm_smg_comp', '冲锋枪制退器', F_SMG, { rc: 5, hd: 1 }, 'brake', '小型双口制退器，不影响机动性。');
reg('muzzle', 'm_sr_brake', '狙击制退器', F_DMR_SR, { rc: 10, hd: -2, ads: 0.02 }, 'brake_big', '大口径膛口制退器，大幅削减狙击步枪的后坐。');
reg('muzzle', 'm_sr_supp', '狙击消音器', F_DMR_SR, { rc: 4, st: 3, hd: -5, rng: 4, suppress: 1 }, 'supp_big', '远程精密消音器，压住枪声同时增强弹道性能。');
reg('muzzle', 'm_sg_choke', '霰弹枪收束器', F_SG, { acc: 8, rng: 10 }, 'choke', '收紧弹丸散布，提高有效射程。');
reg('muzzle', 'm_sg_supp', '霰弹枪消音器', F_SG, { st: 2, hd: -3, suppress: 1, acc: 2 }, 'supp_big', '大口径消音器，让近距离作战更加隐蔽。');
reg('muzzle', 'm_pst_supp', '手枪消音器', F_PST, { st: 2, hd: -3, suppress: 1 }, 'supp_short', '手枪专用小型消音器。');
reg('muzzle', 'm_pst_comp', '手枪制退器', F_PST, { rc: 6, hd: -1 }, 'comp', '手枪膛口制退器，改善连发上跳。');
reg('muzzle', 'm_pst_flash', '手枪消焰器', F_PST, { hd: 2, st: 1 }, 'flash', '小型消焰器，夜间射击更隐蔽。');
reg('muzzle', 'm_m7', 'M7 实用消音器', F_RIFLE, { rc: 6, st: 4, hd: -4, rng: 6, suppress: 1 }, 'supp', 'M7 战斗步枪专用，同时提供后坐力控制、据枪稳定性与射程加成。', ['M7']);

/* ── 枪管 ── */
reg('barrel', 'b_short', '短枪管', F_RIFLE.concat(['smg', 'p90']), { hd: 6, ads: -0.03, rng: -12, rc: -4, dmg: -4 }, 'short', '缩短枪管获得更快操控，代价是射程与伤害衰减。');
reg('barrel', 'b_light', '轻型枪管', F_RIFLE.concat(['smg', 'p90']), { hd: 5, rng: -8, st: -2 }, 'light', '轻量化枪管，转点更灵活。');
reg('barrel', 'b_tac', '战术枪管', F_AUTO, { hd: 2, rng: 6, rc: 1 }, 'tactical', '均衡型战术枪管，小幅提升射程与操控。');
reg('barrel', 'b_heavy', '重型枪管', F_RIFLE, { rc: 5, st: 4, hd: -6, rng: 8, dmg: 2 }, 'heavy', '加厚枪管，射击更稳、弹道更集中。');
reg('barrel', 'b_long', '长枪管', F_AUTO, { rng: 15, dmg: 4, hd: -5, st: 2 }, 'long', '加长枪管显著提升优势射程与伤害。');
reg('barrel', 'b_xlong', '超长枪管', F_AUTO, { rng: 22, dmg: 6, hd: -9, ads: 0.04, st: 1 }, 'xlong', '极限射程特化枪管，远距离压制力最强。');
reg('barrel', 'b_prec', '精密枪管', F_AUTO, { acc: 8, rng: 10, hd: -4 }, 'precision', '精密膛线枪管，显著提升瞄准精度。');
reg('barrel', 'b_chrome', '铬合金枪管', F_AUTO, { rng: 8, st: 2, hd: -2 }, 'chrome', '镀铬内膛，弹道稳定、寿命更长。');
reg('barrel', 'b_forge', '冷锻枪管', F_AUTO, { dmg: 5, rc: 3, hd: -4 }, 'forged', '冷锻工艺枪管，伤害与后坐力控制更佳。');
reg('barrel', 'b_ti', '钛合金轻量枪管', F_AUTO, { hd: 5, rng: 4, rc: -1 }, 'tactical', '钛合金材质，轻量且兼顾射程。');
reg('barrel', 'b_cqb', '近战短突击管', F_AUTO, { rpm: 4, hd: 4, rng: -10 }, 'light', '缩短导程提升射速，专为室内近战设计。');
reg('barrel', 'b_supp', '一体消音枪管', F_AUTO, { st: 2, hd: -3, rng: 4, suppress: 1 }, 'supp', '膛口一体化消音结构，无需额外安装消音器。');
reg('barrel', 'b_lmg', '重型机枪管', ['lmg', 'ar', 'ak', 'bullpup'], { rc: 6, st: 5, hd: -7, rng: 6 }, 'heavy', '机枪级重型枪管，连续射击依然稳定。');
reg('barrel', 'b_sg_short', '霰弹枪短管', F_SG, { hd: 6, acc: -8, rng: -8 }, 'sgshort', '短管霰弹枪，近距离机动性更好。');
reg('barrel', 'b_sg_long', '霰弹枪长管', F_SG, { rng: 15, acc: 5, hd: -4 }, 'sglong', '加长枪管提升弹丸初速与有效射程。');
reg('barrel', 'b_pst_long', '手枪长枪管', F_PST, { dmg: 6, rng: 10, hd: 1, acc: 2 }, 'pstlong', '加长手枪枪管，伤害与射程更佳。');
reg('barrel', 'b_pst_short', '手枪短枪管', F_PST, { hd: 4, dmg: -3, ads: -0.02 }, 'pstshort', '紧凑短枪管，拔枪更快。');
reg('barrel', 'b_sr_prec', '狙击精密长管', F_DMR_SR, { rng: 18, acc: 6, hd: -5, dmg: 2 }, 'srprecision', '浮置式精密长枪管，远距离精度极高。');
reg('barrel', 'b_sr_carbon', '碳纤维狙击管', F_DMR_SR, { hd: 4, st: 1, rng: 6 }, 'srcarbon', '碳纤维缠绕枪管，轻量且刚性出色。');
reg('barrel', 'b_k437', '天穹长枪管组合', F_AUTO, { rng: 14, dmg: 5, acc: 4, hd: -5, rc: 2 }, 'long', 'K437 专用长枪管组合，强化优势射程、弹速与穿甲。', ['K437']);
reg('barrel', 'b_m7', '堤风长枪管组合', F_AUTO, { rng: 12, dmg: 3, st: 3, hd: -4 }, 'long', 'M7 专用长枪管组合，同时提升射程与据枪稳定性。', ['M7']);

/* ── 护木 ── */
reg('handguard', 'h_tac', '战术护木', F_HG, { st: 2, hd: 1 }, 'std', '标准战术护木，兼顾稳定与操控。');
reg('handguard', 'h_light', '轻量化护木', F_HG, { hd: 4, rc: -2 }, 'light', '镂空轻量护木，移动与开镜更快。');
reg('handguard', 'h_long', '加长护木', F_HG, { st: 3, rng: 4, hd: -2 }, 'long', '加长护木带来更长的瞄准基线与握持空间。');
reg('handguard', 'h_short', '短护木', F_HG, { hd: 3, st: -1 }, 'short', '短护木减轻前端重量，提升操控。');
reg('handguard', 'h_alu', '铝制护木', F_HG, { rc: 2, st: 1 }, 'std', '航空铝材护木，刚性出色。');
reg('handguard', 'h_carbon', '碳纤维护木', F_HG, { hd: 3, hip: 2 }, 'carbon', '碳纤维材质，轻量且提升腰射手感。');
reg('handguard', 'h_heavy', '重型护木', F_HG, { rc: 5, st: 2, hd: -4 }, 'heavy', '重型配重护木，压制连发上跳。');
reg('handguard', 'h_rail', '导轨护木', F_HG, { acc: 3, hip: 2, hd: -1 }, 'rail', '全导轨护木，方便安装各类战术附件。');
reg('handguard', 'h_mono', '一体化护木', F_HG, { rc: 3, st: 3, hd: -3, rng: 3 }, 'heavy', '与上机匣一体化设计，结构刚性更强。');
reg('handguard', 'h_hollow', '镂空护木', F_HG, { hd: 2, hip: 1, st: -1 }, 'light', '大面积镂空散热，握持手感轻盈。');
reg('handguard', 'h_mlok', 'M-LOK 护木', F_HG, { hd: 2, acc: 2 }, 'rail', '模块化 M-LOK 接口护木，扩展性强。');
reg('handguard', 'h_dmr', '狙击护木', F_DMR_SR, { st: 4, acc: 4, hd: -3 }, 'heavy', '射手步枪专用重型护木，提升稳定性与精度。');
reg('handguard', 'h_smg', '冲锋枪护木', F_SMG, { hd: 3, hip: 2 }, 'std', '短款冲锋枪护木，提升腰射操控。');

/* ── 瞄准镜 ── */
reg('optic', 'o_reddot', '红点瞄准镜', F_OPT1, { acc: 4, hd: 1, ads: -0.02, zoom: 1.15 }, 'reddot', '单点红色准星，开镜迅速，视野通透。');
reg('optic', 'o_micro', '微型红点镜', F_OPT1, { acc: 3, hd: 2, ads: -0.02, zoom: 1.15 }, 'micro', '超轻量化微型红点，几乎不增加负担。');
reg('optic', 'o_holo', '全息瞄准镜', F_OPT1, { acc: 5, st: 1, ads: -0.01, zoom: 1.15 }, 'holo', '全息环形准星，中近距离快速锁定目标。');
reg('optic', 'o_reflex', '反射式瞄准镜', F_OPT1, { acc: 3, hd: 2, zoom: 1.15 }, 'reflex', '开放式反射镜，视野开阔。');
reg('optic', 'o_mini15', '1.5 倍迷你镜', F_LONG.concat(['pistol']), { acc: 4, st: 1, zoom: 1.5, ads: 0.01 }, 'prism', '小巧的 1.5 倍光学镜，兼顾近战与中距离。');
reg('optic', 'o_prism2', '2 倍棱镜', F_LONG, { acc: 5, st: 2, zoom: 2, ads: 0.02 }, 'prism', '2 倍固定倍率棱镜，中距离识别清晰。');
reg('optic', 'o_prism25', '2.5 倍棱镜', F_LONG, { acc: 6, st: 2, zoom: 2.5, ads: 0.03 }, 'prism', '2.5 倍棱镜，进入高倍开镜视野。');
reg('optic', 'o_prism3', '3 倍棱镜', F_LONG, { acc: 7, st: 3, zoom: 3, ads: 0.03 }, 'prism', '3 倍棱镜，适合中远距离点射。');
reg('optic', 'o_acog4', '4 倍战术镜', F_LONG, { acc: 8, st: 4, zoom: 4, ads: 0.05 }, 'scope', '经典 4 倍战术瞄准镜，视野清晰、结构坚固。');
reg('optic', 'o_prec4', '4 倍精准镜', F_LONG, { acc: 9, st: 3, zoom: 4, ads: 0.06 }, 'scope', '高透光率 4 倍镜，提升瞄准精度。');
reg('optic', 'o_scope5', '5 倍精确镜', F_DMR_SR, { acc: 9, st: 4, zoom: 5, ads: 0.06 }, 'scope', '5 倍精确射手瞄准镜。');
reg('optic', 'o_scope6', '6 倍狙击镜', F_DMR_SR, { acc: 10, st: 5, zoom: 6, ads: 0.08 }, 'scope', '6 倍狙击镜，中远距离压制利器。');
reg('optic', 'o_scope8', '8 倍狙击镜', F_DMR_SR, { acc: 12, st: 6, zoom: 8, ads: 0.1 }, 'scope', '8 倍高倍狙击镜，远距离目标一览无余。');
reg('optic', 'o_scope10', '10 倍狙击镜', ['sniper'], { acc: 14, st: 7, zoom: 10, ads: 0.12 }, 'scope', '10 倍顶级狙击镜，为超远距离精确射击而生。');
reg('optic', 'o_thermal', '热成像瞄准镜', F_LONG, { acc: 7, st: 4, zoom: 3.5, ads: 0.07 }, 'thermal', '热成像瞄具，雾霾与暗光环境下依然清晰。');

/* ── 前握把 ── */
reg('foregrip', 'f_vert', '垂直握把', F_FG, { rc: 6, st: 2, hd: -2 }, 'vertical', '经典垂直握把，有效压制后坐力。');
reg('foregrip', 'f_stub', '短垂直握把', F_FG, { rc: 4, hd: 1 }, 'stubby', '短款垂直握把，控枪的同时保持机动。');
reg('foregrip', 'f_angled', '斜角握把', F_FG, { rc: 3, st: 1, hd: 2 }, 'angled', '斜角握把，提升操控与转火速度。');
reg('foregrip', 'f_tac', '战术前握把', F_FG, { rc: 5, st: 3, hd: -3 }, 'vertical', '大型战术前握把，稳定与控枪兼顾。');
reg('foregrip', 'f_light', '轻量握把', F_FG, { hd: 4, rc: 1 }, 'stubby', '轻量化握把，几乎不影响开镜速度。');
reg('foregrip', 'f_handstop', '阻手器', F_FG, { hip: 4, hd: 3, rc: 1 }, 'handstop', '小手挡结构，提升腰射与快速据枪。');
reg('foregrip', 'f_angledstop', '斜角阻手器', F_FG, { hip: 6, hd: 4, acc: 2 }, 'angled', '斜角阻手器，显著提升开镜速度与腰射精度。');
reg('foregrip', 'f_bipodgrip', '两脚架握把', F_FG, { st: 6, rc: 3, hd: -5 }, 'vertical', '底部集成折叠脚架的握把，据枪更稳。');
reg('foregrip', 'f_laser', '激光一体握把', F_FG, { hip: 5, hd: 2, laser: 'red' }, 'laser', '内置红激光指示器的一体化握把。');
reg('foregrip', 'f_heavy', '重型握把', F_FG, { rc: 9, st: 2, hd: -5 }, 'vertical', '重型金属握把，最大限度压制后坐力。');
reg('foregrip', 'f_carbon', '碳纤握把', F_FG, { hd: 3, st: 1 }, 'stubby', '碳纤维材质，轻量且稳固。');
reg('foregrip', 'f_rubber', '橡胶握把', F_FG, { rc: 4, st: 2 }, 'angled', '防滑橡胶包裹，握持更稳固。');
reg('foregrip', 'f_jungle', '丛林握把', F_FG, { hip: 4, rc: 2 }, 'angled', '短小精悍的丛林风格握把。');
reg('foregrip', 'f_afg', 'AFG 斜握把', F_FG, { hip: 3, rc: 2, hd: 1 }, 'angled', '低轮廓斜角握把，兼顾控枪与机动。');

/* ── 后握把 ── */
reg('rearGrip', 'r_ergo', '人体工学握把', F_LONG.concat(['pistol']), { rc: 3, st: 2, hd: 1 }, 'ergo', '贴合手掌的人体工学握把。');
reg('rearGrip', 'r_wolf', '狂蜂握把', F_LONG.concat(['pistol']), { rc: 5, st: 1, hd: -1 }, 'heavy', '狂蜂系列竞技握把，后坐力控制出色。');
reg('rearGrip', 'r_heavy', '重型握把', F_LONG.concat(['pistol']), { rc: 6, st: 2, hd: -2 }, 'heavy', '加厚重型握把，稳定压制连发后坐。');
reg('rearGrip', 'r_light', '轻量握把', F_LONG.concat(['pistol']), { hd: 3, st: -1 }, 'light', '轻量化握把，提升操控速度。');
reg('rearGrip', 'r_rubber', '橡胶握把', F_LONG.concat(['pistol']), { rc: 3, st: 2 }, 'rubber', '防滑橡胶握把，手感扎实。');
reg('rearGrip', 'r_anti', '防滑握把', F_LONG.concat(['pistol']), { rc: 2, hip: 2 }, 'rubber', '表面防滑纹理，提升腰射稳定性。');
reg('rearGrip', 'r_tac', '战术握把', F_LONG.concat(['pistol']), { rc: 4, hd: 1 }, 'ergo', '战术型握把，控枪与机动兼顾。');
reg('rearGrip', 'r_comp', '竞技握把', F_LONG.concat(['pistol']), { hd: 3, hip: 2, ads: -0.02 }, 'light', '竞技级握把，开镜与腰射反应更快。');
reg('rearGrip', 'r_alum', '铝制握把', F_LONG.concat(['pistol']), { st: 2, rc: 1 }, 'ergo', '铝合金材质，刚性良好。');
reg('rearGrip', 'r_carbon', '碳纤维握把', F_LONG.concat(['pistol']), { hd: 2, hip: 1 }, 'light', '碳纤维握把，轻量防滑。');
reg('rearGrip', 'r_base', '稳固握把底座', F_LONG, { rc: 2, st: 3, hd: -1 }, 'heavy', '加宽握把底座，增强据枪稳定性。');
reg('rearGrip', 'r_tower', 'AR 重塔握把', F_LONG, { rc: 4, st: 2, hd: -1 }, 'heavy', 'AR 平台重塔握把，射控更稳。');

/* ── 枪托 ── */
reg('stock', 's_tac', '战术枪托', F_STOCK, { rc: 4, st: 3, hd: 1 }, 'tactical', '标准战术枪托，均衡提升稳定与操控。');
reg('stock', 's_heavy', '重型枪托', F_STOCK, { rc: 8, st: 5, hd: -5, ads: 0.03 }, 'heavy', '重型枪托，大幅压制后坐力，但影响机动。');
reg('stock', 's_light', '轻型枪托', F_STOCK, { hd: 5, st: 1, rc: -1 }, 'light', '轻量化枪托，跑打更灵活。');
reg('stock', 's_prec', '精密狙击枪托', F_STOCK, { st: 7, rc: 5, hd: -4, ads: 0.04 }, 'precision', '可调式精密枪托，远距离射击更稳定。');
reg('stock', 's_carbon', '碳纤维枪托', F_STOCK, { hd: 4, st: 1 }, 'light', '碳纤维枪托，轻量且坚固。');
reg('stock', 's_fold', '折叠枪托', F_STOCK, { hd: 4, hip: 2, st: -2 }, 'folding', '可折叠枪托，狭小空间更灵活。');
reg('stock', 's_none', '短尾 / 无枪托', F_STOCK, { hd: 6, hip: 3, rc: -4, st: -4 }, 'none', '拆除枪托追求极致机动，后坐力与稳定性明显下降。');
reg('stock', 's_buffer', '缓冲枪托', F_STOCK, { rc: 3, st: 2 }, 'tactical', '带缓冲垫的枪托，射击更柔和。');
reg('stock', 's_skel', '骨架枪托', F_STOCK, { hd: 4, st: 2 }, 'skeleton', '镂空骨架结构，轻巧且支撑稳定。');
reg('stock', 's_sniper', '重型狙击托', ['dmr', 'sniper', 'lmg', 'ar', 'ak', 'bullpup'], { rc: 10, st: 8, hd: -7, ads: 0.06 }, 'sniper', '重型可调狙击枪托，为远距离稳定射击而生。');
reg('stock', 's_adj', '可调枪托', F_STOCK, { rc: 3, st: 4 }, 'precision', '长度可调枪托，适配不同射手习惯。');
reg('stock', 's_pad', '橡胶托垫', F_STOCK, { rc: 2, st: 2 }, 'tactical', '加厚橡胶托垫，吸收部分后坐。');
reg('stock', 's_lmg', '轻机枪托', ['lmg', 'ar', 'ak', 'bullpup', 'dmr'], { rc: 6, st: 4, hd: -3 }, 'heavy', '机枪级加固枪托，承受持续射击。');
reg('stock', 's_smg', '冲锋枪托', F_SMG, { hd: 3, rc: 2 }, 'skeleton', '冲锋枪专用轻量枪托。');
reg('stock', 's_416', '416 轻型枪托', F_STOCK, { hd: 5, st: 2, rc: 1 }, 'light', 'K416 专用轻型枪托，开镜更快、重心更轻。', ['K416']);
reg('stock', 's_smg45', '稳固握把底座', F_STOCK, { rc: 2, st: 3, hd: -1 }, 'tactical', '通用稳固底座，提升据枪稳定性。');

/* ── 战术设备 ── */
reg('tactical', 't_red', '红激光指示器', F_LONG, { hip: 6, hd: 1, laser: 'red' }, 'box', '红色激光辅助瞄准，显著提升腰射精度。');
reg('tactical', 't_green', '绿激光指示器', F_LONG, { hip: 8, hd: -1, laser: 'green' }, 'box', '绿色激光白天更清晰，腰射精度提升最大。');
reg('tactical', 't_blue', '蓝激光指示器', F_LONG, { hip: 7, ads: -0.01, laser: 'blue' }, 'box', '蓝激光，兼顾腰射与开镜速度。');
reg('tactical', 't_light', '战术强光手电', F_LONG, { acc: 2, hd: 1, light: 1 }, 'light', '高亮战术手电，昏暗环境便于识别目标。');
reg('tactical', 't_combo', '激光一体灯', F_LONG, { hip: 5, acc: 2, hd: -1, laser: 'red', light: 1 }, 'combo', '激光与照明一体化模块。');
reg('tactical', 't_compact', '紧凑激光器', F_LONG, { hip: 4, hd: 1, laser: 'red' }, 'compact', '体积小巧的激光指示器。');
reg('tactical', 't_power', '强力激光器', F_LONG, { hip: 9, hd: -2, st: 1, laser: 'green' }, 'box', '高功率绿激光，腰射几乎无需瞄准。');
reg('tactical', 't_ir', '红外激光器', F_LONG, { acc: 3, st: 1, laser: 'ir' }, 'compact', '红外激光配合夜视设备使用。');
reg('tactical', 't_pst_red', '手枪红激光', F_PST, { hip: 5, hd: 1, laser: 'red' }, 'box', '手枪下导轨红激光。');
reg('tactical', 't_pst_light', '手枪战术灯', F_PST, { acc: 2, hd: 1, light: 1 }, 'light', '手枪专用高亮战术灯。');
reg('tactical', 't_pst_laser', '手枪激光灯', F_PST, { hip: 4, acc: 1, laser: 'green', light: 1 }, 'combo', '手枪激光照明一体模块。');

/* ── 两脚架 ── */
reg('bipod', 'bp_std', '标准两脚架', F_BIPOD, { st: 8, rc: 4, hd: -5 }, 'std', '展开后大幅提升据枪稳定性与后坐力控制。');
reg('bipod', 'bp_light', '轻量两脚架', F_BIPOD, { st: 5, rc: 2, hd: -2 }, 'light', '轻量化脚架，小幅提升稳定性。');
reg('bipod', 'bp_heavy', '重型两脚架', F_BIPOD, { st: 12, rc: 7, hd: -8 }, 'heavy', '重型两脚架，稳定最大化，但明显拖慢操控。');
reg('bipod', 'bp_carbon', '碳纤维两脚架', F_BIPOD, { st: 7, rc: 3, hd: -3 }, 'carbon', '碳纤维脚架，稳定与轻量兼顾。');
reg('bipod', 'bp_short', '短两脚架', F_BIPOD, { st: 6, rc: 3, hd: -3 }, 'short', '短款两脚架，适合近距离依托射击。');

/* ── 贴腮板 / 托垫 ── */
reg('cheek', 'c_tac', '战术贴腮板', F_CHEEK, { st: 3, ads: -0.02 }, 'pad', '提升贴腮舒适度与开镜速度。');
reg('cheek', 'c_mem', '记忆棉托垫', F_CHEEK, { st: 4, rc: 1 }, 'pad', '记忆棉材质，吸收部分后坐冲击。');
reg('cheek', 'c_rubber', '橡胶托垫', F_CHEEK, { rc: 2, st: 2 }, 'pad', '防滑橡胶托垫，据枪更稳固。');
reg('cheek', 'c_high', '加高贴腮板', F_CHEEK, { st: 4, acc: 2, hd: -1 }, 'high', '加高贴腮板，抬高瞄准线并提升稳定性。');
reg('cheek', 'c_light', '轻量托垫', F_CHEEK, { st: 2, hd: 1 }, 'pad', '轻薄托垫，几乎不影响机动。');
reg('cheek', 'c_sniper', '狙击托垫', F_CHEEK, { st: 6, rc: 2, hd: -2 }, 'high', '狙击专用加厚托垫，远距离更稳。');

/* ── 护木片 ── */
reg('panel', 'p_rail', '导轨护木片', F_PANEL, { rc: 2, st: 1 }, 'dark', '防烫护木片，小幅提升握持稳定性。');
reg('panel', 'p_grip', '防滑护木片', F_PANEL, { hip: 3, hd: 1 }, 'rubber', '防滑纹理护木片，腰射手感更好。');
reg('panel', 'p_carbon', '碳纤维护木片', F_PANEL, { hd: 2, st: 1 }, 'carbon', '碳纤维护木片，轻量且隔热。');
reg('panel', 'p_weight', '重型配重片', F_PANEL, { rc: 4, st: 2, hd: -3 }, 'steel', '前端配重片，压制枪口上跳。');
reg('panel', 'p_laser', '激光纹护木片', F_PANEL, { hip: 4, hd: 1 }, 'accent', '带激光纹理的护木片，提升腰射。');
reg('panel', 'p_tac', '战术纹理片', F_PANEL, { acc: 2, hd: 1 }, 'dark', '战术防滑贴片，提升瞄准稳定性。');
reg('panel', 'p_rubber', '橡胶护木片', F_PANEL, { rc: 1, st: 2 }, 'rubber', '橡胶防滑贴片，握持更舒适。');
reg('panel', 'p_cool', '散热护木片', F_PANEL, { rpm: 2, st: 1 }, 'carbon', '镂空散热结构，提升持续射速。');
reg('panel', 'p_wolf', '狂蜂护木片', F_PANEL, { rc: 2, hip: 2, hd: 1 }, 'accent', '狂蜂系列护木片，控枪与腰射兼顾。');

const SLOT_META = {
  muzzle: { name: '枪口', en: 'MUZZLE' },
  barrel: { name: '枪管', en: 'BARREL' },
  handguard: { name: '护木', en: 'HANDGUARD' },
  magazine: { name: '弹匣', en: 'MAGAZINE' },
  optic: { name: '瞄准镜', en: 'OPTIC' },
  foregrip: { name: '前握把', en: 'FOREGRIP' },
  rearGrip: { name: '后握把', en: 'REAR GRIP' },
  stock: { name: '枪托', en: 'STOCK' },
  tactical: { name: '战术设备', en: 'TACTICAL' },
  bipod: { name: '两脚架', en: 'BIPOD' },
  cheek: { name: '贴腮 / 托垫', en: 'CHEEK PAD' },
  panel: { name: '护木片', en: 'HG PANEL' },
};

/* ══════════════ Slots per weapon ══════════════ */
function slotsFor(gun) {
  if (gun.id === '725') return ['muzzle', 'barrel', 'optic', 'tactical', 'cheek'];
  if (gun.cat === 'pistol') return ['muzzle', 'barrel', 'magazine', 'optic', 'tactical', 'rearGrip'];
  if (gun.cat === 'shotgun') return ['muzzle', 'barrel', 'magazine', 'optic', 'foregrip', 'stock', 'tactical', 'panel'];
  if (gun.cat === 'sniper') return ['muzzle', 'barrel', 'handguard', 'magazine', 'optic', 'rearGrip', 'stock', 'tactical', 'bipod', 'cheek'];
  if (gun.cat === 'smg') return ['muzzle', 'barrel', 'handguard', 'magazine', 'optic', 'foregrip', 'rearGrip', 'stock', 'tactical', 'panel'];
  if (gun.cat === 'lmg') return ['muzzle', 'barrel', 'handguard', 'magazine', 'optic', 'foregrip', 'rearGrip', 'stock', 'tactical', 'bipod', 'cheek', 'panel'];
  if (gun.cat === 'dmr') return ['muzzle', 'barrel', 'handguard', 'magazine', 'optic', 'foregrip', 'rearGrip', 'stock', 'tactical', 'bipod', 'cheek', 'panel'];
  return ['muzzle', 'barrel', 'handguard', 'magazine', 'optic', 'foregrip', 'rearGrip', 'stock', 'tactical', 'bipod', 'cheek', 'panel'];
}

/* ══════════════ Generated magazine options ══════════════ */
const MAGS_BY_GUN = {};

function buildMagsFor(gun) {
  const list = [];
  const base = gun.mag;
  const pre = 'mag_' + gun.id.replace(/[^A-Za-z0-9]/g, '') + '_';
  const nice5 = (n) => Math.max(1, Math.round(n / 5) * 5);
  function add(key, label, name, mods, style, desc) {
    const m = Object.assign({ magSet: base }, mods);
    const a = {
      id: pre + key, slot: 'magazine', name: `${label}`, fit: [famOf(gun)], only: [gun.id],
      mods: m, style: style || label, desc: desc || '', gen: true,
    };
    list.push(a);
    ATT.push(a);
    ATT_BY_KEY.set(a.id, a);
  }
  const cat = gun.cat;

  if (cat === 'shotgun') {
    const box = gun.magStyle === 'box';
    if (box) {
      add('ext', `${base + 4} 发扩容弹匣`, '', { magSet: base + 4, hd: -2 }, 'ext', '增加 4 发弹容量，略微影响操控。');
      add('big', `${base + 8} 发大容量弹匣`, '', { magSet: base + 8, hd: -5, st: -2 }, 'ext', '双倍容量弹匣，换弹更从容。');
      add('quick', '快拔弹匣', '', { reload: -0.5, hd: 2 }, 'quick', '快拔套设计，换弹更快。');
      add('short', `${Math.max(2, base - 2)} 发短弹匣`, '', { magSet: Math.max(2, base - 2), hd: 3 }, 'short', '短弹匣换取更快的操控。');
    } else {
      add('ext2', `加长弹仓 (+2 发)`, '', { magSet: base + 2, hd: -2 }, 'tube', '加长管式弹仓，容量 +2。');
      add('ext4', `加长弹仓 (+4 发)`, '', { magSet: base + 4, hd: -4, st: 1 }, 'tube', '大幅加长弹仓，容量 +4。');
      add('fast', '快速装填器', '', { reload: -0.7, hd: 1 }, 'tube', '加装快速装填导轨，换弹更快。');
      add('short', `短弹仓 (-2 发)`, '', { magSet: Math.max(1, base - 2), hd: 3 }, 'tube', '缩短弹仓以减轻前端重量。');
    }
    return list;
  }

  if (cat === 'lmg') {
    const less = Math.max(20, base - Math.round(base * 0.2 / 10) * 10);
    const more = base + Math.round(base * 0.5 / 10) * 10;
    const huge = base + Math.round(base * 1.0 / 10) * 10;
    add('light', `${less} 发轻量弹箱`, '', { magSet: less, hd: 6, st: -1 }, 'short', '减容轻量弹箱，提升操控速度。');
    add('ext', `${more} 发扩容弹箱`, '', { magSet: more, hd: -4, st: -2 }, 'ext', '扩容弹箱，持续压制时间更长。');
    add('heavy', `${huge} 发重型弹链箱`, '', { magSet: huge, hd: -8, st: -3, reload: 0.6 }, 'drum', '超重型弹链箱，火力持久但非常笨重。');
    add('fast', '快换弹箱', '', { reload: -0.9, hd: -1 }, 'quick', '优化供弹口结构，换弹更快。');
    return list;
  }

  if (cat === 'sniper') {
    add('quick', '快速弹匣', '', { reload: -0.6, hd: 1 }, 'quick', '快拔结构，缩短换弹时间。');
    add('ext', `${base + 3} 发扩容弹匣`, '', { magSet: base + 3, hd: -2 }, 'ext', '增加 3 发弹容量。');
    add('prec', '精确弹匣', '', { st: 2, hd: -2 }, 'std', '配重弹匣，提升据枪稳定性。');
    if (base > 3) add('light', `${base - 2} 发轻量弹匣`, '', { magSet: base - 2, hd: 2 }, 'short', '减容轻量弹匣，操控更快。');
    return list;
  }

  if (cat === 'pistol') {
    const extAdd = base >= 15 ? 5 : 2;
    const longAdd = gun.id === 'G18' ? 14 : base >= 15 ? 10 : 3;
    add('ext', `${base + extAdd} 发扩容弹匣`, '', { magSet: base + extAdd, hd: -2 }, 'ext', '加长底板，增加弹容量。');
    add('long', `${base + longAdd} 发加长弹匣`, '', { magSet: base + longAdd, hd: gun.id === 'G18' ? -2 : -4, st: -1 }, 'ext', '大容量加长弹匣，火力持续。');
    add('quick', '快速弹匣', '', { reload: -0.35, hd: 1 }, 'quick', '快拔底板，换弹更快。');
    if (base >= 15) {
      add('drum', `${Math.max(30, nice5(base * 2))} 发弹鼓`, '', { magSet: Math.max(30, nice5(base * 2)), hd: -7, st: -3, reload: 0.4 }, 'drum', '手枪弹鼓，容量巨大但非常笨重。');
    }
    if (base >= 10) add('short', `${base - 2} 发短弹匣`, '', { magSet: base - 2, hd: 3 }, 'short', '短弹匣换取更快的拔枪与操控。');
    return list;
  }

  /* AR / SMG / DMR */
  const tacAdd = base >= 25 ? 5 : 2;
  add('tac', `${base + tacAdd} 发战术弹匣`, '', { magSet: base + tacAdd, hd: -1 }, 'std', '略增容量，几乎不影响操控。');
  const extAdd = Math.max(5, nice5(base * 0.5));
  add('ext', `${base + extAdd} 发扩容弹匣`, '', { magSet: base + extAdd, hd: -3, st: -1 }, 'ext', '扩容弹匣，提升持续火力。');
  if (base <= 45) {
    add('big', `${base * 2} 发大容量弹匣`, '', { magSet: base * 2, hd: -6, st: -3, ads: 0.02 }, 'ext', '双倍容量长弹匣，换弹频率大幅降低。');
  }
  add('quick', '快速弹匣', '', { reload: -0.35, hd: 1 }, 'quick', '快拔结构，换弹更快。');
  add('pull', '快拔弹匣', '', { reload: -0.18, hd: 2 }, 'quick', '加装快拔拉环，提升换弹与操控。');
  if (base >= 20) {
    const shortCap = Math.max(10, base - nice5(base * 0.3));
    add('short', `${shortCap} 发短弹匣`, '', { magSet: shortCap, hd: 4, ads: -0.02 }, 'short', '短弹匣，开镜与转火更快。');
    add('light', `${base - 5} 发轻量弹匣`, '', { magSet: base - 5, hd: 3 }, 'std', '轻量化弹匣，提升操控速度。');
  }
  if (base <= 40 && ['ar', 'ak', 'bullpup', 'smg', 'p90'].includes(famOf(gun))) {
    add('drum', `${Math.max(50, nice5(base * 2))} 发弹鼓`, '', { magSet: Math.max(50, nice5(base * 2)), hd: -8, st: -4, rc: -2, reload: 0.4 }, 'drum', '高容量弹鼓，火力持久但操控与稳定性下降明显。');
  }
  return list;
}

for (const gun of GUNS) {
  if (slotsFor(gun).includes('magazine')) MAGS_BY_GUN[gun.id] = buildMagsFor(gun);
}

function lookupAtt(gun, slot, id) {
  if (!id) return null;
  const a = ATT_BY_KEY.get(id);
  if (!a || a.slot !== slot) return null;
  if (a.only) return a.only.includes(gun.id) ? a : null;
  return a.fit.includes(famOf(gun)) ? a : null;
}

function attsFor(gun, slot) {
  if (slot === 'magazine') return MAGS_BY_GUN[gun.id] || [];
  const fam = famOf(gun);
  return ATT.filter((a) => !a.gen && a.slot === slot && a.fit.includes(fam) && (!a.only || a.only.includes(gun.id)));
}

/* ══════════════ Ballistics computation ══════════════ */
function computeStats(gun, loadout) {
  const s = {
    dmg: gun.dmg, rpm: gun.rpm, mag: gun.mag, rng: gun.rng,
    rc: gun.rc, st: gun.st, hd: gun.hd, hip: gun.hip, acc: gun.acc,
    reload: gun.reload, ads: gun.ads, kick: gun.kick, spread: gun.spread,
    pellets: gun.pellets, modes: gun.modes, zoom: 1.15, optic: null,
    suppress: 0, flash: 1, laser: null, light: false, scoped: false,
  };
  let dmgMul = 1, rpmMul = 1, rngMul = 1;
  for (const slot of slotsFor(gun)) {
    const id = loadout[slot];
    if (!id) continue;
    const a = lookupAtt(gun, slot, id);
    if (!a) continue;
    const m = a.mods;
    if (m.dmg) dmgMul *= 1 + m.dmg / 100;
    if (m.rpm) rpmMul *= 1 + m.rpm / 100;
    if (m.rng) rngMul *= 1 + m.rng / 100;
    if (m.magSet != null) s.mag = m.magSet;
    else if (m.mag) s.mag += m.mag;
    s.rc += m.rc || 0; s.st += m.st || 0; s.hd += m.hd || 0;
    s.hip += m.hip || 0; s.acc += m.acc || 0;
    if (m.reload) s.reload += m.reload;
    if (m.ads) s.ads += m.ads;
    if (typeof m.zoom === 'number') { s.zoom = m.zoom; s.optic = a.style; }
    if (m.suppress) s.suppress = 1;
    if (m.flash && m.flash < 1) s.flash = Math.min(s.flash, 1 + m.flash);
    if (m.laser) s.laser = m.laser;
    if (m.light) s.light = true;
  }
  s.dmg *= dmgMul; s.rpm *= rpmMul; s.rng *= rngMul;
  s.rc = clamp(s.rc, 5, 99); s.st = clamp(s.st, 5, 99); s.hd = clamp(s.hd, 5, 99);
  s.hip = clamp(s.hip, 5, 99); s.acc = clamp(s.acc, 5, 99);
  s.mag = Math.max(1, Math.round(s.mag));
  s.reload = Math.max(0.7, s.reload);
  s.ads = Math.max(0.06, s.ads);
  s.scoped = s.zoom >= 2.5;
  /* derived gameplay values */
  s.adsTime = clamp(s.ads * (1 + (60 - s.hd) * 0.006), 0.08, 0.95);
  s.moveSpeed = 5.0 * (1 + (s.hd - 55) * 0.0022);
  s.spreadHip = s.spread * (1 + (55 - s.hip) * 0.011);
  s.spreadAds = s.spread * 0.33 * (1 + (65 - s.acc) * 0.011) / Math.sqrt(Math.max(1, s.zoom));
  s.kickV = s.kick * (1.2 - s.rc / 110) * 1.5;
  s.kickH = s.kick * 0.55 * (1.1 - s.rc / 130);
  s.sway = (1 - s.st / 100) * 0.5;
  return s;
}

/* ══════════════ Default loadouts & persistence ══════════════ */
function defaultLoadout(gun) {
  if (gun.cat === 'sniper') return { optic: 'o_scope6' };
  if (gun.cat === 'dmr') return { optic: 'o_acog4' };
  return {};
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
const torus = (r, t, rs = 8, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const PI = Math.PI;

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

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const arr = Array.isArray(o.material) ? o.material : [o.material];
      arr.forEach((m) => m.dispose());
    }
  });
}

/* ══════════════ Procedural textures ══════════════ */
function makeBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 2048, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 200px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(200,255,61,0.30)';
  g.strokeText('DELTA RANGE', 1024, 215);
  g.font = '600 34px "SF Mono", Menlo, monospace';
  g.fillStyle = 'rgba(150,200,160,0.34)';
  g.fillText('T A C T I C A L   A R M O R Y   ·   B A Y   0 3', 1024, 392);
  g.strokeStyle = 'rgba(200,255,61,0.24)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(240, 340); g.lineTo(760, 340); g.moveTo(1288, 340); g.lineTo(1808, 340); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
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

function makeConcreteTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = mulberry32(97);
  g.fillStyle = '#181d1b';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = 18 + Math.floor(rng() * 30);
    g.fillStyle = `rgba(${v + 4},${v + 8},${v + 4},${0.16 + rng() * 0.24})`;
    const r = 2 + rng() * 16;
    g.beginPath();
    g.arc(rng() * 512, rng() * 512, r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeSignTexture(label, sub, accent = '#c8ff3d') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(7,11,9,0.92)';
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = 'rgba(200,255,61,0.45)';
  g.lineWidth = 4;
  g.strokeRect(6, 6, 500, 180);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = accent;
  g.font = '800 96px "SF Mono", Menlo, monospace';
  g.fillText(label, 256, 86);
  g.fillStyle = 'rgba(160,196,170,0.7)';
  g.font = '600 22px "SF Mono", Menlo, monospace';
  g.fillText(sub, 256, 156);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* 纸靶贴图：uv 与命中区域对应（u 左右 0..1，v 自底向上 0..1） */
function makePaperTargetTexture(variant = 'paper', label = '25M') {
  const W = 512, H = 768;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rng = mulberry32(variant === 'moving' ? 53 : 41);
  const moving = variant === 'moving';

  /* paper */
  g.fillStyle = moving ? '#efe2c8' : '#d9d5c4';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
    g.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 2);
  }
  /* border */
  g.strokeStyle = moving ? '#ff8a1f' : 'rgba(60,72,60,0.55)';
  g.lineWidth = moving ? 14 : 6;
  g.strokeRect(moving ? 8 : 12, moving ? 8 : 12, W - (moving ? 16 : 24), H - (moving ? 16 : 24));

  /* silhouette */
  g.fillStyle = '#14181a';
  /* head: center (256,118) r 62 */
  g.beginPath(); g.arc(256, 118, 62, 0, Math.PI * 2); g.fill();
  /* neck */
  g.fillRect(232, 168, 48, 46);
  /* torso: shoulders y 205..520, arms out to 392 */
  g.beginPath();
  g.moveTo(214, 204);
  g.quadraticCurveTo(150, 212, 130, 260);
  g.lineTo(118, 430);
  g.quadraticCurveTo(116, 472, 152, 470);
  g.lineTo(182, 462);
  g.lineTo(186, 540);
  g.lineTo(176, 700);
  g.quadraticCurveTo(174, 742, 212, 744);
  g.lineTo(248, 740);
  g.lineTo(252, 560);
  g.lineTo(264, 560);
  g.lineTo(268, 740);
  g.lineTo(304, 744);
  g.quadraticCurveTo(342, 742, 340, 700);
  g.lineTo(330, 540);
  g.lineTo(334, 462);
  g.lineTo(364, 470);
  g.quadraticCurveTo(400, 472, 398, 430);
  g.lineTo(386, 260);
  g.quadraticCurveTo(366, 212, 302, 204);
  g.closePath(); g.fill();
  /* shoulder / arm separation hints */
  g.strokeStyle = 'rgba(218,214,196,0.16)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(176, 300); g.lineTo(166, 452); g.moveTo(340, 300); g.lineTo(350, 452); g.stroke();

  /* scoring rings centered chest */
  g.strokeStyle = 'rgba(226,238,220,0.5)';
  g.lineWidth = 2.5;
  const cx = 256, cy = 360;
  for (const r of [34, 70, 108, 148]) {
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = 'rgba(200,255,61,0.85)';
  g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
  /* head zone bracket */
  g.strokeStyle = 'rgba(255,182,72,0.8)';
  g.lineWidth = 3;
  g.setLineDash([8, 8]);
  g.beginPath(); g.arc(256, 118, 74, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);

  /* header text */
  g.fillStyle = 'rgba(18,24,20,0.9)';
  g.textAlign = 'left';
  g.font = '800 22px "SF Mono", Menlo, monospace';
  g.fillText('DELTA RANGE', 30, 44);
  g.textAlign = 'right';
  g.font = '700 20px "SF Mono", Menlo, monospace';
  g.fillStyle = moving ? '#c25b00' : 'rgba(18,24,20,0.72)';
  g.fillText(moving ? 'MOVING' : 'STATIC', W - 30, 44);
  /* footer */
  g.textAlign = 'center';
  g.font = '800 30px "SF Mono", Menlo, monospace';
  g.fillStyle = moving ? '#c25b00' : 'rgba(18,24,20,0.8)';
  g.fillText(label, 256, H - 24);
  if (moving) {
    g.fillStyle = '#ff8a1f';
    for (const y of [330, 368]) {
      g.beginPath(); g.moveTo(30, y); g.lineTo(52, y + 16); g.lineTo(30, y + 32); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(W - 30, y); g.lineTo(W - 52, y + 16); g.lineTo(W - 30, y + 32); g.closePath(); g.fill();
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeSteelTargetTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#ff8a2a';
  g.beginPath(); g.arc(S / 2, S / 2, 122, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(35,18,6,0.75)';
  g.lineWidth = 8;
  g.beginPath(); g.arc(S / 2, S / 2, 118, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,240,220,0.85)';
  g.lineWidth = 5;
  for (const r of [86, 58, 30]) { g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#fff3e2';
  g.beginPath(); g.arc(S / 2, S / 2, 10, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeMuzzleFlashTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,248,220,1)');
  grd.addColorStop(0.25, 'rgba(255,200,90,0.95)');
  grd.addColorStop(0.55, 'rgba(255,120,30,0.5)');
  grd.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,236,180,0.95)';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const len = i % 2 ? 58 : 40;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a - 0.12) * 8, S / 2 + Math.sin(a - 0.12) * 8);
    g.lineTo(S / 2 + Math.cos(a) * len, S / 2 + Math.sin(a) * len);
    g.lineTo(S / 2 + Math.cos(a + 0.12) * 8, S / 2 + Math.sin(a + 0.12) * 8);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ══════════════ Weapon materials ══════════════ */
const PALETTES = {
  black: { body: 0x1a1e21, body2: 0x2c3236, poly: 0x141719, rail: 0x0e1113, rubber: 0x090b0c },
  gray: { body: 0x3c4347, body2: 0x586166, poly: 0x1b1f21, rail: 0x22272a, rubber: 0x101213 },
  tan: { body: 0x7c6b4f, body2: 0x9a8662, poly: 0x24211b, rail: 0x2c261d, rubber: 0x14120f },
  olive: { body: 0x3e4834, body2: 0x566346, poly: 0x1b2018, rail: 0x252c20, rubber: 0x11140f },
  wood: { body: 0x1c2022, body2: 0x2e3438, poly: 0x16191b, rail: 0x101315, rubber: 0x0b0c0d, wood: 0x6f4526, wood2: 0x8d5d39 },
  silver: { body: 0x8f969a, body2: 0x666e72, poly: 0x24272a, rail: 0x33383c, rubber: 0x121314 },
  red: { body: 0x8a2424, body2: 0xad3b35, poly: 0x1c1212, rail: 0x2b1717, rubber: 0x120c0c },
};

function makeGunMats(cfg) {
  const p = PALETTES[cfg.col] || PALETTES.black;
  return {
    metal: new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.46, metalness: 0.78 }),
    metal2: new THREE.MeshStandardMaterial({ color: p.body2, roughness: 0.4, metalness: 0.82 }),
    poly: new THREE.MeshStandardMaterial({ color: p.poly, roughness: 0.74, metalness: 0.16 }),
    wood: p.wood ? new THREE.MeshStandardMaterial({ color: p.wood, roughness: 0.76, metalness: 0.04 }) : new THREE.MeshStandardMaterial({ color: p.poly, roughness: 0.74, metalness: 0.16 }),
    wood2: p.wood2 ? new THREE.MeshStandardMaterial({ color: p.wood2, roughness: 0.72, metalness: 0.05 }) : new THREE.MeshStandardMaterial({ color: p.body2, roughness: 0.5, metalness: 0.6 }),
    rail: new THREE.MeshStandardMaterial({ color: p.rail, roughness: 0.55, metalness: 0.62 }),
    rubber: new THREE.MeshStandardMaterial({ color: p.rubber, roughness: 0.92, metalness: 0.02 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.34, metalness: 0.88 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x0b1a16, roughness: 0.1, metalness: 0.5, emissive: 0x1f6a5c, emissiveIntensity: 0.6 }),
    lensBlue: new THREE.MeshStandardMaterial({ color: 0x0a1420, roughness: 0.08, metalness: 0.5, emissive: 0x1c4f78, emissiveIntensity: 0.55 }),
    accent: new THREE.MeshBasicMaterial({ color: 0xc8ff3d }),
    redDot: new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
    greenDot: new THREE.MeshBasicMaterial({ color: 0x66ff88 }),
    blueDot: new THREE.MeshBasicMaterial({ color: 0x5aa8ff }),
    irDot: new THREE.MeshBasicMaterial({ color: 0xff4433 }),
    glowWarm: new THREE.MeshBasicMaterial({ color: 0xffc470 }),
    glass: new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.14, depthWrite: false }),
  };
}

/* ══════════════ Muzzle device builder ══════════════ */
function buildMuzzle(g, M, y, z, style, bigCal) {
  const add = (geo, mat, pos, rot) => addMesh(g, geo, mat, pos, rot || [0, 0, 0]);
  let len = 0.035;
  if (style === 'supp' || style === 'supp_big' || style === 'supp_short') {
    const r = style === 'supp_big' ? 0.031 : style === 'supp_short' ? 0.023 : 0.026;
    const L = style === 'supp_big' ? 0.23 : style === 'supp_short' ? 0.12 : 0.17;
    add(cyl(r, r, L, 16), M.metal2, [0, y, z + L / 2], [PI / 2, 0, 0]);
    add(cyl(r * 1.06, r * 1.06, 0.014, 16), M.rail, [0, y, z + 0.012], [PI / 2, 0, 0]);
    add(cyl(r * 0.94, r * 0.94, 0.008, 16), M.rail, [0, y, z + L - 0.006], [PI / 2, 0, 0]);
    for (let i = 1; i <= 3; i++) add(torus(r * 0.99, 0.0028, 6, 16), M.rail, [0, y, z + L * i / 4]);
    addMesh(g, box(0.012, 0.012, 0.02), M.accent, [r * 0.9, y + r * 0.75, z + 0.02]);
    len = L;
  } else if (style === 'brake' || style === 'brake_big') {
    const r = style === 'brake_big' ? 0.027 : 0.021;
    const L = style === 'brake_big' ? 0.085 : 0.062;
    add(cyl(r, r, L, 14), M.metal, [0, y, z + L / 2], [PI / 2, 0, 0]);
    add(cyl(r * 1.08, r * 1.08, 0.012, 14), M.metal2, [0, y, z + L - 0.004], [PI / 2, 0, 0]);
    for (const dz of [0.022, 0.044]) {
      for (const s of [-1, 1]) addMesh(g, box(0.012, 0.014, 0.012), M.rail, [s * r * 0.86, y, z + dz]);
    }
    addMesh(g, box(0.014, 0.01, 0.02), M.rail, [0, y + r * 0.9, z + 0.03]);
    len = L;
  } else if (style === 'comp') {
    const r = 0.019, L = 0.052;
    add(cyl(r, r, L, 14), M.metal, [0, y, z + L / 2], [PI / 2, 0, 0]);
    addMesh(g, box(0.012, 0.012, 0.022), M.rail, [0, y + r * 0.85, z + 0.026]);
    add(cyl(r * 1.06, r * 1.06, 0.01, 14), M.metal2, [0, y, z + L - 0.004], [PI / 2, 0, 0]);
    len = L;
  } else if (style === 'flash') {
    const r = 0.016, L = 0.06;
    add(cyl(r, r, 0.026, 12), M.metal, [0, y, z + 0.013], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(g, box(0.007, 0.007, 0.04), M.metal2, [Math.cos(a) * 0.012, y + Math.sin(a) * 0.012, z + 0.042]);
    }
    add(cyl(r * 0.86, r * 0.86, 0.012, 12), M.rail, [0, y, z + L], [PI / 2, 0, 0]);
    len = L;
  } else if (style === 'choke') {
    const r = 0.018, L = 0.05;
    add(cyl(r, r * 0.88, L, 14), M.metal2, [0, y, z + L / 2], [PI / 2, 0, 0]);
    add(cyl(r * 1.08, r * 1.08, 0.008, 14), M.rail, [0, y, z + 0.004], [PI / 2, 0, 0]);
    addMesh(g, torus(0.0175, 0.002, 6, 16), M.accent, [0, y, z + L - 0.004]);
    len = L;
  } else {
    /* default muzzle */
    const r = bigCal ? 0.016 : 0.014;
    add(cyl(r, r * 1.06, 0.036, 12), M.metal, [0, y, z + 0.018], [PI / 2, 0, 0]);
    add(cyl(r * 0.7, r * 0.7, 0.008, 12), M.rail, [0, y, z + 0.034], [PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) addMesh(g, box(0.03, 0.006, 0.008), M.rail, [0, y, z + 0.014 + i * 0.008]);
    len = 0.038;
  }
  return len;
}

/* ══════════════ Optic builder ══════════════ */
function buildOptic(g, M, attOptic, railY, mountZ, k = 1) {
  const style = attOptic.style;
  const zoom = attOptic.mods.zoom || 1;
  const z = mountZ, y = railY;
  let sightY = y + 0.046 * k, sightZ = z;
  const scoped = zoom >= 2.5;

  if (style === 'reddot' || style === 'micro' || style === 'reflex') {
    addMesh(g, box(0.03 * k, 0.016 * k, 0.06 * k), M.metal2, [0, y + 0.008 * k, z]);
    const h = (style === 'micro' ? 0.036 : 0.042) * k;
    const w = (style === 'micro' ? 0.036 : 0.042) * k;
    const fY = y + 0.018 * k + h / 2;
    addMesh(g, box(w, 0.007 * k, 0.03 * k), M.metal, [0, y + 0.018 * k + h, z]);
    addMesh(g, box(0.006 * k, h, 0.03 * k), M.metal, [-w / 2, fY, z]);
    addMesh(g, box(0.006 * k, h, 0.03 * k), M.metal, [w / 2, fY, z]);
    addMesh(g, box(w * 0.9, 0.007 * k, 0.03 * k), M.metal, [0, y + 0.018 * k, z]);
    addMesh(g, box(w * 0.78, h * 0.82, 0.004), M.glass, [0, fY, z - 0.004]);
    if (style === 'reflex') addMesh(g, torus(0.009 * k, 0.0016 * k, 6, 16), M.redDot, [0, fY, z + 0.014 * k]);
    else addMesh(g, sph(0.0034 * k, 8, 6), M.redDot, [0, fY, z + 0.014 * k]);
    sightY = fY; sightZ = z;
  } else if (style === 'holo') {
    addMesh(g, box(0.036 * k, 0.018 * k, 0.075 * k), M.metal2, [0, y + 0.009 * k, z]);
    const fY = y + 0.05 * k;
    addMesh(g, box(0.05 * k, 0.008 * k, 0.06 * k), M.metal, [0, fY + 0.026 * k, z]);
    addMesh(g, box(0.008 * k, 0.056 * k, 0.06 * k), M.metal, [-0.023 * k, fY, z]);
    addMesh(g, box(0.008 * k, 0.056 * k, 0.06 * k), M.metal, [0.023 * k, fY, z]);
    addMesh(g, box(0.05 * k, 0.008 * k, 0.06 * k), M.metal, [0, fY - 0.026 * k, z]);
    addMesh(g, box(0.04 * k, 0.048 * k, 0.004), M.glass, [0, fY, z - 0.004]);
    addMesh(g, torus(0.011 * k, 0.0018 * k, 6, 18), M.redDot, [0, fY, z + 0.014 * k]);
    addMesh(g, sph(0.002 * k, 6, 5), M.redDot, [0, fY, z + 0.014 * k]);
    sightY = fY; sightZ = z;
  } else if (style === 'prism') {
    addMesh(g, box(0.032 * k, 0.016 * k, 0.08 * k), M.metal2, [0, y + 0.008 * k, z]);
    const cy = y + 0.042 * k;
    addMesh(g, cyl(0.019 * k, 0.019 * k, 0.1 * k, 14), M.metal, [0, cy, z], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.022 * k, 0.022 * k, 0.02 * k, 14), M.metal2, [0, cy, z + 0.055 * k], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.016 * k, 0.016 * k, 0.006, 16), M.lensBlue, [0, cy, z + 0.066 * k], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.016 * k, 0.016 * k, 0.006, 16), M.lensBlue, [0, cy, z - 0.052 * k], [PI / 2, 0, 0]);
    addMesh(g, box(0.014 * k, 0.014 * k, 0.02 * k), M.metal2, [0, cy + 0.024 * k, z]);
    for (const dz of [-0.032 * k, 0.032 * k]) addMesh(g, box(0.032 * k, 0.03 * k, 0.012 * k), M.metal, [0, y + 0.03 * k, z + dz]);
    sightY = cy; sightZ = z;
  } else {
    const len = (zoom >= 8 ? 0.34 : zoom >= 5 ? 0.3 : 0.27) * k;
    const cy = y + 0.058 * k;
    addMesh(g, box(0.032 * k, 0.014 * k, 0.05 * k), M.metal2, [0, y + 0.007 * k, z]);
    for (const dz of [-0.07 * k, 0.07 * k]) {
      addMesh(g, torus(0.026 * k, 0.0055 * k, 8, 16), M.metal, [0, cy, z + dz]);
      addMesh(g, box(0.024 * k, 0.032 * k, 0.02 * k), M.metal2, [0, y + 0.028 * k, z + dz]);
    }
    addMesh(g, cyl(0.023 * k, 0.023 * k, len, 16), M.metal, [0, cy, z], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.033 * k, 0.026 * k, 0.075 * k, 18), M.metal, [0, cy, z + len / 2], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.03 * k, 0.024 * k, 0.055 * k, 18), M.metal, [0, cy, z - len / 2], [PI / 2, 0, 0]);
    const lensMat = style === 'thermal' ? M.lensBlue : M.lens;
    addMesh(g, cyl(0.029 * k, 0.029 * k, 0.004, 18), lensMat, [0, cy, z + len / 2 + 0.039 * k], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.026 * k, 0.026 * k, 0.004, 18), M.lensBlue, [0, cy, z - len / 2 - 0.029 * k], [PI / 2, 0, 0]);
    addMesh(g, cyl(0.011 * k, 0.011 * k, 0.02 * k, 10), M.metal2, [0, cy + 0.03 * k, z]);
    addMesh(g, cyl(0.011 * k, 0.011 * k, 0.02 * k, 10), M.metal2, [0.03 * k, cy, z], [0, 0, PI / 2]);
    addMesh(g, torus(0.024 * k, 0.002 * k, 6, 16), M.accent, [0, cy, z + len / 2 - 0.03 * k]);
    if (zoom >= 8) addMesh(g, cyl(0.036 * k, 0.036 * k, 0.05 * k, 18), M.metal, [0, cy, z + len / 2 + 0.065 * k], [PI / 2, 0, 0]);
    sightY = cy; sightZ = z;
  }
  return { sightY, sightZ, scoped, zoom, style };
}

const BARREL_DELTA = {
  short: -0.09, light: -0.05, tactical: 0.02, heavy: 0.04, long: 0.11, xlong: 0.17,
  precision: 0.07, chrome: 0.04, forged: 0.03, cqb: -0.04, supp: 0.0,
  sgshort: -0.1, sglong: 0.14, pstlong: 0.045, pstshort: -0.025, srprecision: 0.12, srcarbon: 0.05,
};
function barrelDeltaOf(att) { return att ? (BARREL_DELTA[att.style] || 0) : 0; }

/* ══════════════ Foregrip / tactical / bipod builders ══════════════ */
function buildForegrip(g, M, att, underY, z, meta) {
  const base = [0, underY, z];
  addMesh(g, box(0.034, 0.014, 0.055), M.rail, base);
  if (!att) return;
  const s = att.style;
  if (s === 'vertical' || s === 'laser' || s === 'heavy') {
    const heavy = s === 'heavy';
    addMesh(g, cyl(heavy ? 0.021 : 0.017, heavy ? 0.022 : 0.019, heavy ? 0.1 : 0.085, 10), heavy ? M.metal2 : M.poly, [0, underY - (heavy ? 0.058 : 0.05), z]);
    addMesh(g, cyl(0.02, 0.02, 0.012, 10), M.accent, [0, underY - 0.024, z]);
    if (heavy) addMesh(g, box(0.046, 0.03, 0.052), M.metal2, [0, underY - 0.012, z]);
  } else if (s === 'stubby') {
    addMesh(g, cyl(0.018, 0.019, 0.045, 10), M.poly, [0, underY - 0.03, z]);
    addMesh(g, cyl(0.02, 0.02, 0.008, 10), M.metal2, [0, underY - 0.05, z]);
  } else if (s === 'angled') {
    addMesh(g, box(0.04, 0.07, 0.05), M.poly, [0, underY - 0.036, z + 0.012], [0.5, 0, 0]);
  } else if (s === 'handstop') {
    addMesh(g, box(0.03, 0.04, 0.036), M.poly, [0, underY - 0.018, z], [-0.3, 0, 0]);
  }
  if (s === 'laser') {
    addMesh(g, box(0.028, 0.028, 0.06), M.metal2, [-0.04, underY - 0.035, z]);
    addMesh(g, cyl(0.01, 0.01, 0.006, 10), M.redDot, [-0.04, underY - 0.035, z + 0.032], [PI / 2, 0, 0]);
    meta.laserPos = new THREE.Vector3(-0.04, underY - 0.035, z + 0.036);
    meta.laserColor = 'red';
  }
}

function buildTactical(g, M, att, x, y, z, meta) {
  const s = att.style;
  addMesh(g, box(0.028, 0.032, 0.07), M.metal2, [x, y, z]);
  addMesh(g, box(0.034, 0.012, 0.04), M.metal, [x, y + 0.021, z]);
  const hasLight = !!att.mods.light;
  let lensMat = hasLight ? M.glowWarm : M.redDot;
  if (!hasLight) {
    if (att.mods.laser === 'green') lensMat = M.greenDot;
    else if (att.mods.laser === 'blue') lensMat = M.blueDot;
    else if (att.mods.laser === 'ir') lensMat = M.irDot;
  }
  addMesh(g, cyl(0.012, 0.012, 0.008, 12), lensMat, [x, y + (s === 'combo' ? 0.008 : 0), z + 0.036], [PI / 2, 0, 0]);
  if (s === 'combo' && att.mods.laser) addMesh(g, cyl(0.008, 0.008, 0.006, 10), M.redDot, [x, y - 0.01, z + 0.036], [PI / 2, 0, 0]);
  meta.laserPos = new THREE.Vector3(x, y, z + 0.042);
  meta.laserColor = att.mods.laser || null;
}

function buildBipod(g, M, att, y, z) {
  if (!att) return;
  const s = att.style;
  const legLen = s === 'heavy' ? 0.2 : s === 'light' ? 0.145 : s === 'short' ? 0.12 : 0.175;
  addMesh(g, box(0.036, 0.02, 0.04), M.metal2, [0, y, z]);
  for (const sgn of [-1, 1]) {
    addMesh(g, cyl(0.007, 0.006, legLen, 8), s === 'carbon' ? M.rail : M.metal2,
      [sgn * 0.052, y - legLen * 0.46, z + 0.032], [0.3, 0, sgn * -0.3]);
    addMesh(g, box(0.026, 0.012, 0.034), M.rubber, [sgn * 0.095, y - legLen * 0.9, z + 0.085]);
  }
}

/* ══════════════ Stock builder ══════════════ */
function buildStock(g, cfg, L, style, M) {
  const z0 = L.recZ - L.recL / 2 + 0.01;
  const y0 = L.stockY;
  const useWood = cfg.wood && (cfg.arch === 'ak' || cfg.arch === 'dmr' || cfg.arch === 'shotgun');
  const matBody = useWood ? M.wood : M.poly;
  const matAccent = useWood ? M.wood2 : M.metal2;
  let rearZ = z0 - 0.15, topY = y0 + 0.05;

  if (style === 'none') {
    addMesh(g, cyl(0.017, 0.017, 0.04, 10), M.metal2, [0, y0, z0 - 0.015], [PI / 2, 0, 0]);
    rearZ = z0 - 0.04; topY = y0 + 0.024;
  } else if (style === 'solid') {
    addMesh(g, box(0.05, 0.095, 0.19), matBody, [0, y0 - 0.008, z0 - 0.095]);
    addMesh(g, box(0.054, 0.115, 0.026), M.rubber, [0, y0 - 0.015, z0 - 0.196]);
    addMesh(g, box(0.042, 0.026, 0.09), matAccent, [0, y0 + 0.05, z0 - 0.085]);
    rearZ = z0 - 0.21; topY = y0 + 0.063;
  } else if (style === 'folding') {
    addMesh(g, cyl(0.014, 0.014, 0.12, 8), M.metal2, [0, y0, z0 - 0.06], [PI / 2, 0, 0]);
    addMesh(g, box(0.036, 0.085, 0.024), matBody, [0, y0 - 0.01, z0 - 0.13]);
    addMesh(g, box(0.02, 0.02, 0.06), M.metal, [0, y0 + 0.005, z0 - 0.04]);
    rearZ = z0 - 0.145; topY = y0 + 0.05;
  } else if (style === 'skeleton') {
    addMesh(g, box(0.034, 0.018, 0.19), matAccent, [0, y0 + 0.045, z0 - 0.095]);
    addMesh(g, box(0.032, 0.018, 0.17), matAccent, [0, y0 - 0.055, z0 - 0.085]);
    addMesh(g, box(0.036, 0.06, 0.02), matAccent, [0, y0, z0 - 0.172]);
    addMesh(g, box(0.05, 0.115, 0.026), M.rubber, [0, y0 - 0.012, z0 - 0.19]);
    rearZ = z0 - 0.205; topY = y0 + 0.055;
  } else if (style === 'light') {
    addMesh(g, box(0.038, 0.07, 0.16), matBody, [0, y0, z0 - 0.08]);
    addMesh(g, box(0.044, 0.1, 0.022), M.rubber, [0, y0 - 0.005, z0 - 0.165]);
    addMesh(g, box(0.03, 0.02, 0.1), matAccent, [0, y0 + 0.04, z0 - 0.08]);
    rearZ = z0 - 0.178; topY = y0 + 0.05;
  } else if (style === 'heavy') {
    addMesh(g, box(0.058, 0.11, 0.2), matBody, [0, y0 - 0.005, z0 - 0.1]);
    addMesh(g, box(0.046, 0.035, 0.12), matAccent, [0, y0 + 0.06, z0 - 0.09]);
    addMesh(g, box(0.062, 0.13, 0.028), M.rubber, [0, y0 - 0.01, z0 - 0.205]);
    rearZ = z0 - 0.22; topY = y0 + 0.08;
  } else if (style === 'precision') {
    addMesh(g, cyl(0.018, 0.018, 0.16, 10), M.metal2, [0, y0, z0 - 0.08], [PI / 2, 0, 0]);
    addMesh(g, box(0.04, 0.05, 0.1), matBody, [0, y0 + 0.02, z0 - 0.1]);
    addMesh(g, box(0.046, 0.035, 0.1), matAccent, [0, y0 + 0.065, z0 - 0.1]);
    addMesh(g, box(0.054, 0.125, 0.03), M.rubber, [0, y0 - 0.01, z0 - 0.2]);
    addMesh(g, box(0.026, 0.05, 0.05), M.metal, [0, y0 - 0.06, z0 - 0.15], [0.25, 0, 0]);
    rearZ = z0 - 0.218; topY = y0 + 0.083;
  } else if (style === 'sniper') {
    addMesh(g, box(0.046, 0.085, 0.25), matBody, [0, y0 - 0.005, z0 - 0.125]);
    addMesh(g, box(0.036, 0.03, 0.16), matAccent, [0, y0 + 0.052, z0 - 0.11]);
    addMesh(g, box(0.056, 0.135, 0.03), M.rubber, [0, y0 - 0.01, z0 - 0.255]);
    addMesh(g, box(0.03, 0.06, 0.04), matBody, [0, y0 - 0.06, z0 - 0.2], [0.3, 0, 0]);
    addMesh(g, box(0.024, 0.02, 0.09), M.metal2, [0, y0 + 0.02, z0 - 0.23]);
    rearZ = z0 - 0.27; topY = y0 + 0.068;
  } else {
    addMesh(g, cyl(0.018, 0.018, 0.16, 10), M.metal2, [0, y0, z0 - 0.08], [PI / 2, 0, 0]);
    addMesh(g, box(0.048, 0.1, 0.115), matBody, [0, y0 - 0.012, z0 - 0.185]);
    addMesh(g, box(0.042, 0.028, 0.085), matAccent, [0, y0 + 0.052, z0 - 0.15]);
    addMesh(g, box(0.054, 0.12, 0.026), M.rubber, [0, y0 - 0.012, z0 - 0.25]);
    rearZ = z0 - 0.265; topY = y0 + 0.066;
  }
  return { rearZ, topY, z0, y0 };
}

/* ══════════════ Magazine builder (long guns) ══════════════ */
function buildMagLong(g, gun, cfg, L, M, attMag) {
  if (cfg.magStyle === 'bizon' || cfg.magStyle === 'tube' || cfg.magStyle === 'lever' || cfg.doubleBarrel) return;
  const style = attMag ? attMag.style : 'std';
  const cap = attMag && attMag.mods.magSet ? attMag.mods.magSet : gun.mag;
  const hs = clamp(0.72 + 0.28 * (cap / Math.max(1, gun.mag)), 0.6, 1.5);
  const y0 = L.recY - L.recH / 2 + 0.006;
  const fam = famOf(gun);
  if (style === 'drum') {
    const r = 0.074;
    addMesh(g, cyl(r, r, 0.056, 20), M.metal2, [0, y0 - r - 0.018, L.magZ], [0, 0, PI / 2]);
    addMesh(g, cyl(r * 0.42, r * 0.42, 0.062, 14), M.metal, [0, y0 - r - 0.018, L.magZ], [0, 0, PI / 2]);
    addMesh(g, box(0.042, 0.05, 0.075), M.steel, [0, y0 - 0.015, L.magZ]);
    addMesh(g, box(0.058, 0.06, 0.06), M.accent, [0, y0 - r - 0.018, L.magZ + r * 0.86], [0.4, 0, 0]);
    return;
  }
  const baseStyle = cfg.magStyle || (fam === 'ak' ? 'curved' : fam === 'smg' ? 'straight' : 'box');
  if (baseStyle === 'curved') {
    let py = y0, pz = L.magZ, ang = 0;
    for (let i = 0; i < 3; i++) {
      ang -= 0.14 + i * 0.11;
      py -= 0.057 * hs; pz += 0.011 + i * 0.015;
      addMesh(g, box(0.037, 0.068 * hs, 0.066), M.metal2, [0, py, pz], [ang, 0, 0]);
    }
    addMesh(g, box(0.041, 0.016, 0.07), M.poly, [0, py - 0.04 * hs, pz + 0.032], [ang, 0, 0]);
  } else if (baseStyle === 'straight') {
    addMesh(g, box(0.036, 0.17 * hs, 0.058), M.metal2, [0, y0 - 0.085 * hs, L.magZ], [-0.06, 0, 0]);
    addMesh(g, box(0.04, 0.018, 0.064), M.poly, [0, y0 - 0.175 * hs, L.magZ + 0.01], [-0.06, 0, 0]);
    addMesh(g, box(0.038, 0.012, 0.06), M.steel, [0, y0 - 0.025, L.magZ], [-0.06, 0, 0]);
  } else {
    addMesh(g, box(0.042, 0.135 * hs, 0.082), M.metal2, [0, y0 - 0.07 * hs, L.magZ], [0.05, 0, 0]);
    addMesh(g, box(0.046, 0.018, 0.09), M.poly, [0, y0 - 0.142 * hs, L.magZ + 0.004], [0.05, 0, 0]);
    addMesh(g, box(0.044, 0.012, 0.05), M.steel, [0, y0 - 0.025, L.magZ], [0.05, 0, 0]);
  }
  if (style === 'quick') addMesh(g, box(0.046, 0.022, 0.032), M.accent, [0, y0 - 0.095 * hs, L.magZ + 0.042]);
  if (style === 'ext') addMesh(g, box(0.044, 0.012, 0.088), M.accent, [0, y0 - 0.102 * hs, L.magZ], [0.05, 0, 0]);
}

/* ══════════════ Long gun layout ══════════════ */
function longLayout(arch) {
  switch (arch) {
    case 'ak': return { recW: 0.058, recH: 0.105, recL: 0.36, recY: 0.055, recZ: 0.0, railY: 0.122, hgStart: 0.17, gripZ: -0.06, magZ: 0.095, stockZ: -0.17, stockY: 0.05, barrelY: 0.06, hw: 0.058, hh: 0.078 };
    case 'bullpup': return { recW: 0.062, recH: 0.12, recL: 0.52, recY: 0.06, recZ: 0.04, railY: 0.134, hgStart: 0.26, gripZ: -0.05, magZ: -0.085, stockZ: -0.22, stockY: 0.055, barrelY: 0.062, hw: 0.06, hh: 0.08 };
    case 'smg': return { recW: 0.05, recH: 0.088, recL: 0.27, recY: 0.048, recZ: 0.0, railY: 0.104, hgStart: 0.13, gripZ: -0.05, magZ: 0.075, stockZ: -0.13, stockY: 0.045, barrelY: 0.05, hw: 0.052, hh: 0.07 };
    case 'dmr': return { recW: 0.056, recH: 0.098, recL: 0.38, recY: 0.055, recZ: 0.0, railY: 0.118, hgStart: 0.19, gripZ: -0.065, magZ: 0.1, stockZ: -0.185, stockY: 0.05, barrelY: 0.058, hw: 0.056, hh: 0.076 };
    case 'sniper': return { recW: 0.06, recH: 0.104, recL: 0.42, recY: 0.056, recZ: 0.0, railY: 0.122, hgStart: 0.21, gripZ: -0.07, magZ: 0.105, stockZ: -0.2, stockY: 0.052, barrelY: 0.06, hw: 0.058, hh: 0.078 };
    case 'lmg': return { recW: 0.072, recH: 0.118, recL: 0.42, recY: 0.062, recZ: 0.0, railY: 0.135, hgStart: 0.21, gripZ: -0.07, magZ: 0.09, stockZ: -0.2, stockY: 0.055, barrelY: 0.066, hw: 0.07, hh: 0.09 };
    case 'shotgun': return { recW: 0.058, recH: 0.092, recL: 0.31, recY: 0.05, recZ: 0.0, railY: 0.108, hgStart: 0.155, gripZ: -0.055, magZ: 0.07, stockZ: -0.15, stockY: 0.048, barrelY: 0.058, hw: 0.058, hh: 0.074 };
    default: return { recW: 0.058, recH: 0.1, recL: 0.35, recY: 0.055, recZ: 0.02, railY: 0.118, hgStart: 0.18, gripZ: -0.055, magZ: 0.1, stockZ: -0.15, stockY: 0.05, barrelY: 0.058, hw: 0.058, hh: 0.078 };
  }
}

function buildLongGunModel(g, cfg, att, M, meta) {
  const gun = cfg.gun;
  const L = longLayout(cfg.arch);
  const bk = cfg.bulk || 1;
  const arch = cfg.arch;

  /* receiver */
  addMesh(g, box(L.recW * bk, L.recH, L.recL), M.metal, [0, L.recY, L.recZ]);
  addMesh(g, box(L.recW * bk * 1.03, L.recH * 0.34, L.recL * 0.88), M.metal2, [0, L.recY - L.recH * 0.27, L.recZ]);
  addMesh(g, box(0.008, 0.024, 0.068), M.rail, [L.recW * bk / 2 + 0.002, L.recY + 0.012, L.recZ + 0.055]);
  addMesh(g, box(0.028, 0.012, 0.028), M.steel, [L.recW * bk / 2 + 0.012, L.recY + 0.03, L.recZ - 0.03]);
  addMesh(g, box(0.006, 0.012, 0.03), M.accent, [L.recW * bk / 2 + 0.003, L.recY - 0.03, L.recZ - 0.02]);
  addMesh(g, box(0.03, 0.03, 0.05), M.metal2, [0, L.recY - L.recH * 0.5 - 0.008, L.magZ + 0.01]);

  /* top rail on receiver */
  addMesh(g, box(L.recW * bk * 0.5, 0.012, L.recL * 0.84), M.rail, [0, L.railY + 0.004, L.recZ + 0.01]);
  for (let z = L.recZ - L.recL * 0.4; z < L.recZ + L.recL * 0.42; z += 0.032) {
    addMesh(g, box(L.recW * bk * 0.54, 0.008, 0.016), M.metal2, [0, L.railY + 0.012, z]);
  }

  /* stock */
  const stockStyle = att.stock ? att.stock.style : cfg.stock;
  const stockInfo = buildStock(g, cfg, L, stockStyle, M);

  /* grip + trigger */
  const gripTopY = L.recY - L.recH / 2;
  const useWoodGrip = cfg.wood && (arch === 'ak' || arch === 'dmr' || arch === 'shotgun');
  addMesh(g, box(0.042 * bk, 0.125, 0.058), useWoodGrip ? M.wood : M.poly, [0, gripTopY - 0.052, L.gripZ], [0.3, 0, 0]);
  if (att.rearGrip) {
    const rgMat = att.rearGrip.style === 'rubber' ? M.rubber : att.rearGrip.style === 'light' ? M.metal2 : M.accent;
    addMesh(g, box(0.03 * bk, 0.085, 0.018), rgMat, [0, gripTopY - 0.056, L.gripZ - 0.038], [0.3, 0, 0]);
  }
  addMesh(g, box(0.044 * bk, 0.03, 0.062), M.metal, [0, gripTopY - 0.055, L.gripZ + 0.002], [0.3, 0, 0]);
  addMesh(g, box(0.012, 0.011, 0.075), M.metal2, [0, gripTopY - 0.066, L.gripZ + 0.05]);
  addMesh(g, box(0.008, 0.012, 0.026), M.steel, [0, gripTopY - 0.022, L.gripZ + 0.044], [-0.3, 0, 0]);

  /* magazine */
  buildMagLong(g, gun, cfg, L, M, att.magazine || null);

  /* bizon helical mag under handguard */
  if (cfg.magStyle === 'bizon') {
    addMesh(g, cyl(0.036, 0.036, L.hgStart + cfg.hg - 0.02, 16), M.metal2, [0, L.barrelY - 0.045, L.hgStart * 0.45 + cfg.hg * 0.5], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) addMesh(g, torus(0.037, 0.004, 6, 16), M.rail, [0, L.barrelY - 0.045, 0.08 + i * 0.055]);
  }

  /* handguard */
  const hgDeltaMap = { long: 0.05, short: -0.05, heavy: 0.01, mono: 0.03 };
  const hgDelta = att.handguard ? (hgDeltaMap[att.handguard.style] || 0) : 0;
  const hgLen = Math.max(0.08, cfg.hg + hgDelta);
  const hgStart = L.hgStart;
  const hgEnd = hgStart + hgLen;
  const hgW = L.hw * bk;
  const hgH = L.hh;
  const useWoodHG = cfg.wood && (arch === 'ak' || arch === 'dmr' || arch === 'shotgun');
  const hgMat = useWoodHG ? M.wood : M.poly;
  addMesh(g, box(hgW, hgH, hgLen), hgMat, [0, L.barrelY, hgStart + hgLen / 2]);
  addMesh(g, box(hgW * 0.52, 0.011, hgLen * 0.94), M.rail, [0, L.barrelY + hgH / 2 + 0.005, hgStart + hgLen / 2]);
  for (let z = hgStart + 0.035; z < hgEnd - 0.02; z += 0.034) {
    addMesh(g, box(hgW * 0.56, 0.008, 0.016), M.metal2, [0, L.barrelY + hgH / 2 + 0.013, z]);
  }
  addMesh(g, box(hgW * 0.5, 0.01, hgLen * 0.84), M.rail, [0, L.barrelY - hgH / 2 - 0.005, hgStart + hgLen * 0.5]);
  for (const s of [-1, 1]) {
    for (let z = hgStart + 0.055; z < hgEnd - 0.035; z += 0.062) {
      addMesh(g, box(0.006, 0.02, 0.032), M.rail, [s * (hgW / 2 + 0.001), L.barrelY + 0.008, z]);
    }
  }
  if (att.panel) {
    const pc = att.panel.style === 'accent' ? M.accent : att.panel.style === 'rubber' ? M.rubber : att.panel.style === 'carbon' ? M.metal : M.metal2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        addMesh(g, box(0.008, 0.03, 0.06), pc, [s * (hgW / 2 + 0.006), L.barrelY - 0.012, hgStart + hgLen * (0.24 + i * 0.25)]);
      }
    }
  }

  /* barrel */
  const brlDelta = barrelDeltaOf(att.barrel);
  const barrelLen = Math.max(0.05, cfg.brl + brlDelta);
  const muzzleZ = hgEnd + barrelLen;
  const brlR = (arch === 'sniper' ? 0.015 : arch === 'lmg' ? 0.014 : arch === 'smg' ? 0.01 : 0.011) * (0.88 + bk * 0.12) * (att.barrel && (att.barrel.style === 'heavy' || att.barrel.style === 'srprecision') ? 1.18 : 1);

  if (cfg.doubleBarrel) {
    for (const s of [-1, 1]) {
      addMesh(g, cyl(brlR * 1.15, brlR * 1.15, barrelLen + 0.06, 12), M.steel, [0, L.barrelY + s * 0.013, hgEnd - 0.03 + (barrelLen + 0.06) / 2], [PI / 2, 0, 0]);
    }
  } else {
    addMesh(g, cyl(brlR, brlR, barrelLen + 0.08, 12), M.steel, [0, L.barrelY, hgEnd - 0.04 + (barrelLen + 0.08) / 2], [PI / 2, 0, 0]);
  }
  /* gas block / gas tube */
  if (arch === 'ar' || arch === 'smg' || arch === 'lmg') {
    addMesh(g, box(hgW * 0.66, 0.034, 0.038), M.metal2, [0, L.barrelY + 0.008, hgEnd + Math.min(0.03, barrelLen * 0.3)]);
  }
  if (arch === 'ak') {
    addMesh(g, cyl(0.009, 0.009, hgLen + 0.035, 10), M.metal2, [0, L.barrelY + 0.03, hgStart + hgLen / 2 + 0.012], [PI / 2, 0, 0]);
    addMesh(g, box(0.024, 0.03, 0.036), M.metal, [0, L.barrelY + 0.026, hgEnd + 0.012]);
  }
  if (arch === 'lmg') {
    addMesh(g, box(hgW * 0.8, 0.05, 0.14), M.metal2, [0, L.barrelY + 0.012, hgStart + hgLen * 0.5]);
    addMesh(g, box(0.022, 0.012, 0.09), M.metal, [0, L.barrelY + hgH / 2 + 0.045, hgStart + hgLen * 0.45]);
  }
  if (arch === 'sniper' || arch === 'dmr') {
    addMesh(g, box(hgW * 0.62, 0.02, 0.06), M.metal2, [0, L.barrelY - hgH / 2 - 0.004, hgEnd - 0.06]);
  }
  /* shotgun tube + pump */
  if (arch === 'shotgun' && !cfg.doubleBarrel) {
    const isBox = cfg.magStyle === 'box';
    let tubeLen = hgLen + barrelLen * 0.88;
    const mset = att.magazine && att.magazine.mods.magSet ? att.magazine.mods.magSet : gun.mag;
    tubeLen += (mset - gun.mag) * 0.024;
    tubeLen = clamp(tubeLen, hgLen * 0.6, hgLen + barrelLen + 0.06);
    if (!isBox) {
      addMesh(g, cyl(0.0135, 0.0135, tubeLen, 12), M.metal2, [0, L.barrelY - 0.04, hgStart + tubeLen / 2], [PI / 2, 0, 0]);
      addMesh(g, cyl(0.016, 0.016, 0.018, 12), M.rail, [0, L.barrelY - 0.04, hgStart + tubeLen - 0.006], [PI / 2, 0, 0]);
      addMesh(g, box(0.02, 0.06, 0.03), M.metal, [0, L.barrelY - 0.022, hgStart + tubeLen - 0.02]);
    }
    /* pump forend */
    if (!isBox) {
      const pumpMat = useWoodHG ? M.wood2 : cfg.wood ? M.wood : M.poly;
      addMesh(g, cyl(0.034, 0.034, hgLen * 0.82, 14), pumpMat, [0, L.barrelY - 0.035, hgStart + hgLen * 0.46], [PI / 2, 0, 0]);
      for (let i = 0; i < 5; i++) addMesh(g, torus(0.0355, 0.004, 6, 16), M.rail, [0, L.barrelY - 0.035, hgStart + hgLen * 0.2 + i * hgLen * 0.13]);
    }
  }
  /* integrated suppressor (VSS / AS Val) */
  if (cfg.integratedSupp) {
    const sLen = Math.max(0.16, barrelLen * 0.72);
    addMesh(g, cyl(0.027, 0.027, sLen, 16), M.metal, [0, L.barrelY, muzzleZ - sLen / 2 + 0.01], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) addMesh(g, torus(0.028, 0.003, 6, 16), M.rail, [0, L.barrelY, muzzleZ - sLen + 0.03 + i * sLen * 0.24]);
  }

  /* foregrip / bipod */
  const foreZ = hgStart + hgLen * 0.56;
  buildForegrip(g, M, att.foregrip || null, L.barrelY - hgH / 2 - 0.012, foreZ, meta);
  buildBipod(g, M, att.bipod || null, L.barrelY - hgH / 2 - 0.02, hgEnd - 0.05);

  /* tactile device on left side */
  if (att.tactical) {
    const tx = -(hgW / 2 + 0.022);
    buildTactical(g, M, att.tactical, tx, L.barrelY + 0.006, hgStart + hgLen * 0.62, meta);
  }

  /* cheek pad on stock */
  if (att.cheek) {
    const cy = stockInfo.topY + (att.cheek.style === 'high' ? 0.022 : 0.012);
    addMesh(g, box(0.046, att.cheek.style === 'high' ? 0.032 : 0.018, 0.1), att.cheek.style === 'high' ? M.rubber : M.metal2, [0, cy, stockInfo.z0 - 0.115]);
  }

  /* muzzle device */
  const mLen = buildMuzzle(g, M, L.barrelY, muzzleZ, att.muzzle ? att.muzzle.style : 'none', arch === 'sniper' || arch === 'lmg');
  meta.muzzle.set(0, L.barrelY, muzzleZ + mLen);

  /* optic or iron sights */
  const mountZ = cfg.opticZ != null ? cfg.opticZ : (L.recZ + 0.005);
  const railTop = L.railY + 0.01;
  if (att.optic) {
    const o = buildOptic(g, M, att.optic, railTop, mountZ, 1);
    meta.sight = { x: 0, y: o.sightY, z: o.sightZ, zoom: o.zoom, style: o.style, scoped: o.scoped };
  } else {
    const sightY = L.railY + 0.05;
    const rz = L.recZ - L.recL * 0.28;
    const fz = hgEnd + Math.min(barrelLen * 0.55, 0.085);
    /* rear */
    addMesh(g, box(0.028, 0.012, 0.022), M.metal2, [0, L.railY + 0.026, rz]);
    addMesh(g, box(0.005, 0.022, 0.014), M.metal2, [-0.011, sightY - 0.008, rz]);
    addMesh(g, box(0.005, 0.022, 0.014), M.metal2, [0.011, sightY - 0.008, rz]);
    /* front */
    addMesh(g, box(0.02, 0.014, 0.022), M.metal2, [0, sightY - 0.026, fz]);
    addMesh(g, box(0.005, 0.024, 0.008), M.metal2, [0, sightY - 0.011, fz], [0, 0, 0]);
    addMesh(g, box(0.004, 0.006, 0.006), M.accent, [0, sightY, fz]);
    meta.sight = { x: 0, y: sightY, z: rz, zoom: 1.15, style: null, scoped: false };
  }

  meta.gripPos.set(0, gripTopY - 0.03, L.gripZ);
  meta.forePos.set(0, L.barrelY - hgH / 2 - 0.035, foreZ);
}

/* ══════════════ P90 model ══════════════ */
function buildP90Model(g, cfg, att, M, meta) {
  const bk = cfg.bulk || 1;
  addMesh(g, box(0.06 * bk, 0.1, 0.46), M.poly, [0, 0.05, 0.02]);
  addMesh(g, box(0.062 * bk, 0.042, 0.2), M.metal, [0, 0.008, -0.06]);
  addMesh(g, box(0.052 * bk, 0.03, 0.24), M.metal2, [0, 0.118, 0.06]);
  addMesh(g, box(0.044 * bk, 0.12, 0.055), M.poly, [0, -0.03, -0.04], [0.24, 0, 0]);
  addMesh(g, box(0.05 * bk, 0.014, 0.072), M.metal2, [0, -0.092, -0.015], [0.24, 0, 0]);
  if (att.rearGrip) addMesh(g, box(0.03, 0.085, 0.018), att.rearGrip.style === 'rubber' ? M.rubber : M.accent, [0, -0.04, -0.072], [0.24, 0, 0]);
  addMesh(g, box(0.012, 0.01, 0.06), M.metal2, [0, -0.02, 0.03]);
  addMesh(g, box(0.008, 0.02, 0.011), M.steel, [0, -0.005, 0.03], [-0.25, 0, 0]);
  addMesh(g, box(0.04, 0.07, 0.07), M.poly, [0, 0.0, 0.17], [0.2, 0, 0]);
  addMesh(g, box(0.056, 0.115, 0.022), M.rubber, [0, 0.035, -0.215]);
  addMesh(g, box(0.03, 0.012, 0.2), M.rail, [0, 0.142, 0.06]);
  for (let z = -0.03; z < 0.16; z += 0.032) addMesh(g, box(0.034, 0.008, 0.016), M.metal2, [0, 0.15, z]);
  /* side detail & front block */
  addMesh(g, box(0.04, 0.056, 0.12), M.metal2, [0, 0.055, 0.25]);
  for (const s of [-1, 1]) addMesh(g, box(0.006, 0.022, 0.1), M.rail, [s * 0.032, 0.06, 0.07]);
  if (att.panel) for (const s of [-1, 1]) addMesh(g, box(0.008, 0.03, 0.12), att.panel.style === 'accent' ? M.accent : M.rubber, [s * 0.035, 0.05, 0.16]);
  const hgStart = 0.31;
  const brlDelta = barrelDeltaOf(att.barrel);
  const barrelLen = Math.max(0.04, 0.09 + brlDelta);
  const muzzleZ = hgStart + barrelLen;
  addMesh(g, cyl(0.011, 0.011, barrelLen + 0.08, 12), M.steel, [0, 0.058, hgStart - 0.06 + (barrelLen + 0.08) / 2], [PI / 2, 0, 0]);
  const mLen = buildMuzzle(g, M, 0.058, muzzleZ, att.muzzle ? att.muzzle.style : 'none', false);
  meta.muzzle.set(0, 0.058, muzzleZ + mLen);
  const railTop = 0.15;
  const mountZ = 0.03;
  if (att.optic) {
    const o = buildOptic(g, M, att.optic, railTop, mountZ, 1);
    meta.sight = { x: 0, y: o.sightY, z: o.sightZ, zoom: o.zoom, style: o.style, scoped: o.scoped };
  } else {
    const sightY = railTop + 0.04;
    addMesh(g, box(0.024, 0.012, 0.018), M.metal2, [0, sightY - 0.024, -0.05]);
    addMesh(g, box(0.005, 0.02, 0.012), M.metal2, [-0.011, sightY - 0.008, -0.05]);
    addMesh(g, box(0.005, 0.02, 0.012), M.metal2, [0.011, sightY - 0.008, -0.05]);
    addMesh(g, box(0.02, 0.012, 0.018), M.metal2, [0, sightY - 0.026, 0.24]);
    addMesh(g, box(0.005, 0.022, 0.008), M.metal2, [0, sightY - 0.011, 0.24]);
    meta.sight = { x: 0, y: sightY, z: -0.05, zoom: 1.15, style: null, scoped: false };
  }
  buildForegrip(g, M, att.foregrip || null, 0.032, 0.21, meta);
  if (att.tactical) buildTactical(g, M, att.tactical, -0.036, 0.06, 0.2, meta);
  if (att.cheek) addMesh(g, box(0.05, 0.02, 0.08), M.rubber, [0, 0.145, 0.09]);
  meta.gripPos.set(0, -0.03, -0.04);
  meta.forePos.set(0, -0.005, 0.17);
}

/* ══════════════ Pistol model ══════════════ */
function buildPistolModel(g, cfg, att, M, meta) {
  const bk = cfg.bulk || 1;
  const rev = cfg.revolver;
  const slideLen = (rev ? 0.2 : 0.21) * (0.95 + (bk - 1) * 0.2);
  const sw = 0.036 * bk, sh = 0.046 * bk;
  const yTop = 0.062;
  addMesh(g, box(0.034 * bk, 0.036, 0.15), rev ? M.metal2 : M.poly, [0, 0.026, 0.02]);
  addMesh(g, box(0.05 * bk, 0.012, 0.085), M.metal2, [0, -0.002, 0.085]);
  addMesh(g, box(0.038 * bk, 0.12, 0.06), M.poly, [0, -0.035, -0.028], [0.22, 0, 0]);
  addMesh(g, box(0.042 * bk, 0.02, 0.066), M.metal, [0, -0.094, -0.02], [0.22, 0, 0]);
  if (att.rearGrip) addMesh(g, box(0.03 * bk, 0.1, 0.012), att.rearGrip.style === 'rubber' ? M.rubber : M.accent, [0, -0.035, -0.064], [0.22, 0, 0]);
  addMesh(g, box(0.012, 0.01, 0.075), M.metal2, [0, -0.012, 0.048]);
  addMesh(g, box(0.008, 0.03, 0.012), M.steel, [0, 0.005, 0.048], [-0.25, 0, 0]);
  addMesh(g, box(0.036 * bk, 0.016, 0.064), M.steel, [0, -0.106, -0.012], [0.22, 0, 0]);
  /* magazine visual extension (based on capacity) */
  const cap = att.magazine && att.magazine.mods.magSet ? att.magazine.mods.magSet : cfg.gun.mag;
  if (cap > cfg.gun.mag * 1.25) {
    addMesh(g, box(0.036 * bk, 0.05 + (cap > cfg.gun.mag * 1.6 ? 0.05 : 0), 0.06), M.metal2, [0, -0.13 - (cap > cfg.gun.mag * 1.6 ? 0.04 : 0), -0.008], [0.22, 0, 0]);
  }
  let barrelY = yTop + 0.004;
  let muzzleBaseZ;
  if (rev) {
    addMesh(g, cyl(0.027 * bk, 0.027 * bk, 0.078, 14), M.metal2, [0, yTop, 0.045], [PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addMesh(g, cyl(0.004, 0.004, 0.082, 6), M.rail, [Math.cos(a) * 0.015 * bk, yTop + Math.sin(a) * 0.015 * bk, 0.045], [PI / 2, 0, 0]);
    }
    addMesh(g, box(0.008, 0.03, 0.02), M.metal, [0, yTop + 0.032, -0.03], [-0.4, 0, 0]);
    addMesh(g, cyl(0.011, 0.011, 0.17, 12), M.steel, [0, yTop + 0.004, 0.155], [PI / 2, 0, 0]);
    addMesh(g, box(0.014, 0.012, 0.16), M.metal, [0, yTop + 0.02, 0.13]);
    muzzleBaseZ = 0.245;
  } else {
    addMesh(g, box(sw, sh, slideLen), M.metal, [0, yTop, 0.035 + slideLen * 0.5 - 0.1]);
    addMesh(g, box(sw * 1.02, sh * 0.32, slideLen * 0.5), M.metal2, [0, yTop - sh * 0.25, 0.035 + slideLen * 0.2]);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      addMesh(g, box(0.003, sh * 0.62, 0.008), M.rail, [s * (sw / 2 + 0.001), yTop, 0.03 + slideLen * 0.42 - 0.1 + i * 0.016]);
    }
    addMesh(g, box(sw * 0.55, 0.014, 0.055), M.rail, [sw * 0.22, yTop + sh * 0.28, 0.035 + slideLen * 0.3]);
    addMesh(g, cyl(0.012 * bk, 0.012 * bk, 0.055, 12), M.steel, [0, barrelY, 0.035 + slideLen - 0.02], [PI / 2, 0, 0]);
    /* iron sights on slide */
    addMesh(g, box(0.026, 0.011, 0.014), M.metal2, [0, yTop + sh / 2 + 0.004, 0.035 + slideLen - 0.1]);
    addMesh(g, box(0.005, 0.008, 0.006), M.accent, [-0.009, yTop + sh / 2 + 0.012, 0.035 + slideLen - 0.1]);
    addMesh(g, box(0.005, 0.008, 0.006), M.accent, [0.009, yTop + sh / 2 + 0.012, 0.035 + slideLen - 0.1]);
    addMesh(g, box(0.006, 0.012, 0.016), M.metal2, [0, yTop + sh / 2 + 0.01, 0.035 + slideLen - 0.018]);
    muzzleBaseZ = 0.035 + slideLen + 0.035;
  }
  /* barrel attachment */
  const bStyle = att.barrel ? att.barrel.style : null;
  let brlDelta = 0;
  if (bStyle === 'pstlong') brlDelta = 0.05; else if (bStyle === 'pstshort') brlDelta = -0.025;
  if (brlDelta > 0) addMesh(g, cyl(0.011 * bk, 0.011 * bk, brlDelta + 0.03, 12), M.steel, [0, barrelY, muzzleBaseZ + brlDelta / 2 - 0.01], [PI / 2, 0, 0]);
  const mz = muzzleBaseZ + Math.max(0, brlDelta);
  const mLen = buildMuzzle(g, M, barrelY, mz, att.muzzle ? att.muzzle.style : 'none', bk > 1.1);
  meta.muzzle.set(0, barrelY, mz + mLen);
  /* optic */
  const railTopY = rev ? yTop + 0.026 : yTop + sh / 2;
  const mountZ = rev ? -0.01 : 0.04;
  if (att.optic) {
    const o = buildOptic(g, M, att.optic, railTopY + 0.002, mountZ, 0.78);
    meta.sight = { x: 0, y: o.sightY, z: o.sightZ, zoom: o.zoom, style: o.style, scoped: o.scoped };
  } else {
    meta.sight = { x: 0, y: rev ? yTop + 0.03 : yTop + sh / 2 + 0.018, z: rev ? -0.03 : 0.035 + slideLen - 0.1, zoom: 1.15, style: null, scoped: false };
  }
  /* tactical under barrel */
  if (att.tactical) {
    const zT = 0.115;
    addMesh(g, box(0.03 * bk, 0.03, 0.07), M.metal2, [0, -0.026, zT]);
    const lm = att.tactical.mods.light ? M.glowWarm : att.tactical.mods.laser === 'green' ? M.greenDot : M.redDot;
    addMesh(g, cyl(0.01, 0.01, 0.008, 10), lm, [0, -0.026, zT + 0.036], [PI / 2, 0, 0]);
    meta.laserPos = new THREE.Vector3(0, -0.026, zT + 0.04);
    meta.laserColor = att.tactical.mods.laser || null;
  }
  if (att.barrel && bStyle === 'pstlong') addMesh(g, box(0.02, 0.02, 0.03), M.metal2, [0, barrelY - 0.02, mz - 0.06]);
  meta.gripPos.set(0, -0.03, -0.03);
  meta.forePos.set(0, -0.004, 0.055);
}

/* ══════════════ Detailed tactical hands & arms (viewmodel) ══════════════ */
let HAND_TEX = null;

function makeGloveCanvas(kind) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rng = mulberry32(kind === 'palm' ? 77 : 63);
  if (kind === 'palm') {
    g.fillStyle = '#262c30';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      g.fillRect(rng() * S, rng() * S, 1.6, 1.6);
    }
    /* 橡胶防滑掌垫分区 */
    g.strokeStyle = 'rgba(0,0,0,0.42)';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 32 + i * 38;
      g.beginPath(); g.moveTo(14, y); g.lineTo(S - 14, y + 6); g.stroke();
    }
    g.strokeStyle = 'rgba(200,255,61,0.1)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const y = 38 + i * 38;
      g.beginPath(); g.moveTo(18, y); g.lineTo(S - 18, y + 5); g.stroke();
    }
    /* 防滑颗粒 */
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (let y = 20; y < S; y += 12) {
      for (let x = 16 + ((y / 12) % 2) * 6; x < S - 10; x += 12) {
        g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill();
      }
    }
  } else {
    g.fillStyle = '#262c30';
    g.fillRect(0, 0, S, S);
    /* 细腻织物噪点（避免出现横条棱纹） */
    for (let i = 0; i < 3600; i++) {
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
      const s = 0.8 + rng() * 1.4;
      g.fillRect(rng() * S, rng() * S, s, s);
    }
    /* 若隐若现的编织纹 */
    g.globalAlpha = 0.35;
    for (let i = 0; i < S; i += 6) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, i, S, 1);
      g.fillStyle = 'rgba(255,255,255,0.04)';
      g.fillRect(i, 0, 1, S);
    }
    g.globalAlpha = 1;
    /* 手背防护拼接缝线 */
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(0, 78); g.lineTo(S, 70); g.moveTo(0, 168); g.lineTo(S, 176); g.stroke();
    g.strokeStyle = 'rgba(200,220,210,0.13)';
    g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(0, 82); g.lineTo(S, 74); g.moveTo(0, 172); g.lineTo(S, 180); g.stroke();
    g.setLineDash([5, 5]);
    g.strokeStyle = 'rgba(210,230,215,0.2)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(8, 47); g.lineTo(S - 8, 47); g.stroke();
    g.beginPath(); g.moveTo(8, 208); g.lineTo(S - 8, 208); g.stroke();
    g.setLineDash([]);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeSleeveCamoTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rng = mulberry32(29);
  g.fillStyle = '#1a2018';
  g.fillRect(0, 0, S, S);
  const cols = ['#121710', '#222b1c', '#2b3222', '#0e120d', '#30322a', '#1d2519'];
  for (let i = 0; i < 100; i++) {
    g.fillStyle = cols[Math.floor(rng() * cols.length)];
    const x = rng() * S, y = rng() * S, r = 9 + rng() * 26;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      g.beginPath();
      const lobes = 4 + Math.floor(rng() * 3);
      for (let k = 0; k <= lobes; k++) {
        const a = (k / lobes) * Math.PI * 2;
        const rr = r * (0.55 + rng() * 0.6);
        const px = x + dx + Math.cos(a) * rr * 1.3;
        const py = y + dy + Math.sin(a) * rr * 0.75;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.03)';
    g.fillRect(rng() * S, rng() * S, 2, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeWatchFaceTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#04090a';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#9dff6a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 32px "SF Mono", Menlo, monospace';
  g.fillText('14:23', S / 2, S / 2 - 2);
  g.font = '600 11px "SF Mono", Menlo, monospace';
  g.fillStyle = 'rgba(157,255,106,0.72)';
  g.fillText('OPS · 07', S / 2, 32);
  g.fillStyle = 'rgba(157,255,106,0.35)';
  g.fillRect(24, 94, 80, 4);
  g.fillStyle = '#9dff6a';
  g.fillRect(24, 94, 52, 4);
  g.beginPath(); g.arc(S - 28, 28, 4, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function getHandTextures() {
  if (!HAND_TEX) {
    HAND_TEX = {
      back: makeGloveCanvas('back'),
      palm: makeGloveCanvas('palm'),
      camo: makeSleeveCamoTexture(),
      watch: makeWatchFaceTexture(),
    };
  }
  return HAND_TEX;
}

function makeHandMats() {
  const tx = getHandTextures();
  return {
    glove: new THREE.MeshStandardMaterial({ map: tx.back, color: 0xc4ccc5, roughness: 0.88, metalness: 0.03 }),
    gloveDark: new THREE.MeshStandardMaterial({ map: tx.back, color: 0x88938c, roughness: 0.9, metalness: 0.03 }),
    palm: new THREE.MeshStandardMaterial({ map: tx.palm, color: 0xaeb8b2, roughness: 0.7, metalness: 0.05 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0c0f11, roughness: 0.9, metalness: 0.03 }),
    pad: new THREE.MeshStandardMaterial({ color: 0x1e2529, roughness: 0.55, metalness: 0.34 }),
    padEdge: new THREE.MeshStandardMaterial({ color: 0x3e4a50, roughness: 0.42, metalness: 0.5 }),
    stitch: new THREE.MeshStandardMaterial({ color: 0x090b0c, roughness: 0.95, metalness: 0 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x4c5740, roughness: 0.82, metalness: 0.05 }),
    sleeve: new THREE.MeshStandardMaterial({ map: tx.camo, color: 0x8f9a8d, roughness: 0.94, metalness: 0.01 }),
    sleeveDark: new THREE.MeshStandardMaterial({ color: 0x121710, roughness: 0.92, metalness: 0.02 }),
    velcro: new THREE.MeshStandardMaterial({ color: 0x0b0e0e, roughness: 0.98, metalness: 0 }),
    watchMetal: new THREE.MeshStandardMaterial({ color: 0x252b2f, roughness: 0.42, metalness: 0.7 }),
    watchFace: new THREE.MeshBasicMaterial({ map: tx.watch }),
  };
}

const AXIS_UP = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

/* 胶囊骨骼：连接 a → b，两端自带半球关节 */
function linkCapsule(parent, a, b, r, mat, radial = 10) {
  const A = new THREE.Vector3(a[0], a[1], a[2]);
  const B = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = B.clone().sub(A);
  const len = dir.length();
  if (len < 1e-5) return null;
  const geo = new THREE.CapsuleGeometry(r, Math.max(0.001, len - r * 0.3), 4, radial);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(AXIS_UP, dir.clone().normalize());
  parent.add(m);
  return m;
}

function addSphereAt(parent, v, r, mat, ws = 10, hs = 8) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
  m.position.copy(v);
  parent.add(m);
  return m;
}

/* 单根手指：多段指骨 + 关节 + 缝线环 + 指腹/指尖防滑垫 */
function addFinger(parent, pts, r, mats, taper = 0.84) {
  r *= 0.94;
  const P3 = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const segs = P3.length - 1;
  for (let i = 0; i < segs; i++) {
    const t = i / Math.max(1, segs - 1);
    const rr = lerp(r, r * taper, t);
    linkCapsule(parent, P3[i].toArray(), P3[i + 1].toArray(), rr * 0.93, mats.glove, 10);
    if (i < segs - 1) {
      addSphereAt(parent, P3[i + 1], rr * 0.99, mats.gloveDark);
      const dir = P3[i + 1].clone().sub(P3[i]).normalize();
      /* 指节防滑块 */
      const padPos = P3[i + 1].clone().addScaledVector(dir, -rr * 0.15);
      const padMesh = new THREE.Mesh(new THREE.SphereGeometry(rr * 1.03, 10, 8), mats.pad);
      padMesh.position.copy(padPos);
      padMesh.scale.set(1.02, 0.86, 0.62);
      parent.add(padMesh);
      /* 缝线环 */
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.99, rr * 0.13, 5, 12), mats.stitch);
      ring.position.copy(P3[i + 1]).addScaledVector(dir, -rr * 0.45);
      ring.quaternion.setFromUnitVectors(AXIS_Z, dir);
      parent.add(ring);
    } else {
      /* 指尖指腹垫 */
      const dir = P3[i + 1].clone().sub(P3[i]).normalize();
      const tip = P3[i + 1].clone().addScaledVector(dir, -rr * 0.2);
      const pad = new THREE.Mesh(new THREE.SphereGeometry(rr * 0.82, 10, 8), mats.pad);
      pad.position.copy(tip);
      pad.scale.set(1.0, 1.0, 0.72);
      parent.add(pad);
      addSphereAt(parent, P3[i + 1], rr * 0.72, mats.rubber, 8, 6);
    }
  }
}

/* 将手部局部坐标点转换到枪械坐标系 */
function handPoint(hand, arr) {
  const s = hand.scale.x || 1;
  return new THREE.Vector3(arr[0] * s, arr[1] * s, arr[2] * s).applyEuler(hand.rotation).add(hand.position);
}

/* ── 右手：握持握把（食指搭在扳机上，其余三指环握，拇指扣在另一侧） ── */
function buildRightHand(g, cfg, meta, mats) {
  const gp = meta.gripPos;
  const hand = new THREE.Group();
  hand.position.copy(gp);
  hand.rotation.x = 0.28;
  hand.scale.setScalar(1.12);
  g.add(hand);
  /* 大鱼际防滑掌垫 */
  addMesh(hand, sph(0.02, 12, 10), mats.palm, [-0.026, 0.008, -0.022], [0.3, 0, 0.12], [0.72, 1.12, 0.9]);

  /* 手掌主体 + 手掌防滑垫 + 手背护板 */
  addMesh(hand, sph(0.04, 16, 12), mats.glove, [-0.036, -0.034, -0.012], [0, -0.12, 0.06], [0.5, 1.35, 0.78]);
  addMesh(hand, box(0.012, 0.074, 0.05), mats.palm, [-0.019, -0.034, -0.002], [0, -0.12, 0.06]);
  addMesh(hand, sph(0.03, 14, 10), mats.pad, [-0.05, -0.028, -0.014], [0, -0.1, 0.05], [0.24, 1.22, 0.92]);
  addMesh(hand, box(0.006, 0.05, 0.014), mats.accent, [-0.0585, -0.028, -0.014], [0, -0.1, 0.05]);
  addMesh(hand, box(0.005, 0.02, 0.02), mats.padEdge, [-0.06, -0.054, -0.014], [0, -0.1, 0.05]);
  /* 手背拼接缝线 */
  addMesh(hand, box(0.003, 0.088, 0.004), mats.stitch, [-0.0568, -0.03, -0.03], [0, -0.1, 0.05]);
  addMesh(hand, box(0.003, 0.088, 0.004), mats.stitch, [-0.0568, -0.03, 0.004], [0, -0.1, 0.05]);

  /* 指根关节护甲（四组圆角护块 + 高光棱 + 涂装短线） */
  const ky = [0.018, -0.008, -0.032, -0.054];
  for (let i = 0; i < 4; i++) {
    addMesh(hand, sph(0.016, 12, 10), mats.pad, [-0.051, ky[i] - 0.004, -0.014], [0.1, 0.05, 0.1], [0.62, 0.95, 1.08]);
    addMesh(hand, box(0.007, 0.015, 0.02), mats.padEdge, [-0.0605, ky[i] - 0.003, -0.015], [0.1, 0.05, 0.1]);
    addMesh(hand, box(0.005, 0.0035, 0.014), mats.accent, [-0.061, ky[i] + 0.0065, -0.015], [0.1, 0.05, 0.1]);
  }

  /* 食指：沿扳机护圈搭在扳机上（独立分组，用于扣扳机动画） */
  const idxG = new THREE.Group();
  idxG.position.set(-0.04, 0.02, -0.02);
  idxG.name = 'handIndexR';
  hand.add(idxG);
  addFinger(idxG, [
    [0, 0, 0],
    [-0.001, -0.003, 0.032],
    [0.012, -0.008, 0.054],
    [0.032, -0.012, 0.062],
  ], 0.0098, mats);
  hand.userData.indexGroup = idxG;

  /* 中指 / 无名指 / 小指：环绕握把前方 */
  addFinger(hand, [
    [-0.038, -0.008, -0.018],
    [-0.043, -0.011, 0.02],
    [-0.024, -0.016, 0.043],
    [0.014, -0.02, 0.045],
  ], 0.0102, mats);
  addFinger(hand, [
    [-0.036, -0.032, -0.018],
    [-0.041, -0.036, 0.016],
    [-0.023, -0.041, 0.038],
    [0.011, -0.044, 0.039],
  ], 0.0098, mats);
  addFinger(hand, [
    [-0.034, -0.054, -0.016],
    [-0.037, -0.058, 0.012],
    [-0.021, -0.062, 0.03],
    [0.007, -0.065, 0.03],
  ], 0.0088, mats);

  /* 拇指：绕向另一侧扣紧 */
  addFinger(hand, [
    [-0.032, 0.024, -0.03],
    [-0.016, 0.036, 0.006],
    [0.01, 0.035, 0.03],
    [0.032, 0.024, 0.028],
  ], 0.0118, mats, 0.8);

  /* 腕口：胶囊袖口 + 魔术贴束带 + 拉环 */
  linkCapsule(hand, [-0.031, -0.078, -0.044], [-0.026, -0.132, -0.072], 0.036, mats.glove, 14);
  const wdirR = new THREE.Vector3(0.005, -0.054, -0.028).normalize();
  const wRingR = new THREE.Mesh(new THREE.TorusGeometry(0.0375, 0.007, 6, 20), mats.velcro);
  wRingR.position.set(-0.0285, -0.106, -0.058);
  wRingR.quaternion.setFromUnitVectors(AXIS_Z, wdirR);
  hand.add(wRingR);
  addMesh(hand, box(0.03, 0.014, 0.01), mats.rubber, [-0.062, -0.106, -0.06], [0.5, 0, 0.05]);
  addMesh(hand, box(0.016, 0.0045, 0.006), mats.accent, [-0.063, -0.104, -0.066], [0.5, 0, 0.05]);
  addMesh(hand, box(0.012, 0.022, 0.012), mats.rubber, [-0.06, -0.12, -0.07], [0.5, 0, 0.05]);
  const cuffRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0055, 6, 18), mats.stitch);
  cuffRing.position.set(-0.028, -0.086, -0.04);
  cuffRing.rotation.x = 1.18;
  hand.add(cuffRing);

  return hand;
}

/* ── 左手（长枪）：托持护木 / 握把，四指从下方绕到另一侧，拇指压在左上方 ── */
function buildLeftHandRifle(g, cfg, meta, mats) {
  const fp = meta.forePos;
  const hand = new THREE.Group();
  hand.position.copy(fp);
  hand.scale.setScalar(1.12);
  g.add(hand);

  /* 手掌（托在护木左下角）+ 掌根缓冲垫 */
  addMesh(hand, sph(0.038, 16, 12), mats.glove, [0.038, 0.02, -0.006], [0, 0, 0.62], [0.95, 0.5, 1.3]);
  addMesh(hand, box(0.022, 0.013, 0.076), mats.palm, [0.048, 0.006, -0.006], [0, 0, -0.35]);
  addMesh(hand, sph(0.02, 12, 10), mats.palm, [0.052, 0.002, -0.036], [0, 0, 0.62], [0.7, 0.55, 1.0]);
  /* 手背护板（朝向画面左下） */
  addMesh(hand, sph(0.03, 14, 10), mats.pad, [0.06, 0.022, -0.004], [0, 0, 0.6], [0.42, 1.05, 1.22]);
  addMesh(hand, box(0.006, 0.03, 0.014), mats.accent, [0.073, 0.014, -0.004], [0, 0, 0.6]);
  addMesh(hand, box(0.006, 0.016, 0.018), mats.padEdge, [0.075, 0.04, -0.004], [0, 0, 0.6]);
  /* 手背拼接缝线 */
  addMesh(hand, box(0.003, 0.005, 0.086), mats.stitch, [0.0655, 0.03, -0.006], [0, 0, 0.6]);
  addMesh(hand, box(0.003, 0.005, 0.086), mats.stitch, [0.075, 0.006, -0.006], [0, 0, 0.6]);

  /* 四指：沿护木长度方向排布，自左下绕过底部扣住右侧（独立分组，用于握紧动画） */
  const fingersG = new THREE.Group();
  fingersG.name = 'handFingersL';
  hand.add(fingersG);
  const zs = [0.045, 0.018, -0.009, -0.036];
  const radii = [0.0106, 0.011, 0.0106, 0.0095];
  for (let i = 0; i < 4; i++) {
    const z = zs[i];
    const dl = i * 0.0022;
    addFinger(fingersG, [
      [0.038, 0.018 - dl, z],
      [0.018, 0.006 - dl, z + 0.002],
      [-0.018, 0.004 - dl, z + 0.003],
      [-0.04, 0.024 - dl, z + 0.002],
      [-0.036, 0.052 - dl, z],
    ], radii[i], mats);
    /* 指根圆角护甲 */
    addMesh(fingersG, sph(0.016, 12, 10), mats.pad, [0.031, 0.03 - dl, z], [0, 0, 0.5], [0.9, 0.72, 0.98]);
    addMesh(fingersG, box(0.011, 0.007, 0.016), mats.padEdge, [0.033, 0.038 - dl, z], [0, 0, 0.5]);
    addMesh(fingersG, box(0.004, 0.003, 0.012), mats.accent, [0.038, 0.03 - dl, z], [0, 0, 0.5]);
  }
  hand.userData.fingersGroup = fingersG;

  /* 拇指沿左上方伸出压在护木上 */
  addFinger(hand, [
    [0.05, 0.036, -0.05],
    [0.052, 0.07, -0.036],
    [0.042, 0.095, -0.012],
    [0.03, 0.102, 0.016],
  ], 0.012, mats, 0.8);

  /* 腕口：胶囊袖口 + 魔术贴束带 + 拉环 */
  linkCapsule(hand, [0.05, -0.002, -0.048], [0.058, -0.036, -0.078], 0.037, mats.glove, 14);
  const wdirL = new THREE.Vector3(0.008, -0.034, -0.03).normalize();
  const wRingL = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.007, 6, 20), mats.velcro);
  wRingL.position.set(0.054, -0.02, -0.064);
  wRingL.quaternion.setFromUnitVectors(AXIS_Z, wdirL);
  hand.add(wRingL);
  addMesh(hand, box(0.03, 0.014, 0.01), mats.rubber, [0.089, -0.02, -0.064], [0.4, 0, 0.62]);
  addMesh(hand, box(0.016, 0.0045, 0.006), mats.accent, [0.09, -0.018, -0.07], [0.4, 0, 0.62]);
  addMesh(hand, box(0.012, 0.022, 0.012), mats.rubber, [0.087, -0.03, -0.078], [0.4, 0, 0.62]);
  const cuffRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0055, 6, 18), mats.stitch);
  cuffRing.position.set(0.048, -0.008, -0.047);
  cuffRing.rotation.set(0.3, 0.2, 0.62);
  hand.add(cuffRing);

  return hand;
}

/* ── 左手（手枪）：包覆右手辅助握持 ── */
function buildLeftHandPistol(g, cfg, meta, mats) {
  const gp = meta.gripPos;
  const hand = new THREE.Group();
  hand.position.copy(gp);
  hand.scale.setScalar(1.0);
  g.add(hand);

  /* 手掌贴在握把左侧 + 掌根缓冲垫 */
  addMesh(hand, sph(0.038, 16, 12), mats.glove, [0.038, -0.045, -0.018], [0.18, 0.15, -0.05], [0.85, 1.28, 0.98]);
  addMesh(hand, box(0.012, 0.068, 0.052), mats.palm, [0.02, -0.04, 0.0], [0.18, 0.15, -0.05]);
  addMesh(hand, sph(0.02, 12, 10), mats.palm, [0.042, -0.072, -0.04], [0.18, 0.15, -0.05], [0.65, 0.85, 0.85]);
  addMesh(hand, sph(0.03, 14, 10), mats.pad, [0.05, -0.04, -0.02], [0.18, 0.15, -0.05], [0.34, 1.02, 1.08]);
  addMesh(hand, box(0.006, 0.034, 0.014), mats.accent, [0.066, -0.04, -0.02], [0.18, 0.15, -0.05]);
  /* 手背拼接缝线 */
  addMesh(hand, box(0.003, 0.078, 0.004), mats.stitch, [0.064, -0.04, -0.038], [0.18, 0.15, -0.05]);
  addMesh(hand, box(0.003, 0.078, 0.004), mats.stitch, [0.064, -0.04, -0.004], [0.18, 0.15, -0.05]);

  /* 四指从左侧绕到前方，叠压在右手手指外侧（独立分组，用于握紧动画） */
  const fingersG = new THREE.Group();
  fingersG.name = 'handFingersL';
  hand.add(fingersG);
  const ys = [-0.012, -0.036, -0.058, -0.078];
  const rads = [0.0102, 0.0104, 0.0098, 0.0088];
  for (let i = 0; i < 4; i++) {
    const y = ys[i];
    addFinger(fingersG, [
      [0.036, y, -0.022],
      [0.046, y - 0.002, 0.018],
      [0.02, y - 0.006, 0.05],
      [-0.014, y - 0.01, 0.05],
      [-0.036, y - 0.012, 0.026],
    ], rads[i], mats);
    addMesh(fingersG, sph(0.015, 12, 10), mats.pad, [0.044, y + 0.01, -0.004], [0, 0, -0.4], [0.86, 0.7, 1.05]);
    addMesh(fingersG, box(0.011, 0.007, 0.016), mats.padEdge, [0.047, y + 0.017, -0.004], [0, 0, -0.4]);
    addMesh(fingersG, box(0.004, 0.003, 0.012), mats.accent, [0.05, y + 0.009, -0.004], [0, 0, -0.4]);
  }
  hand.userData.fingersGroup = fingersG;

  /* 拇指沿枪身左侧前伸抵住枪身 */
  addFinger(hand, [
    [0.034, 0.018, -0.02],
    [0.042, 0.012, 0.025],
    [0.03, 0.0, 0.07],
    [0.012, -0.008, 0.092],
  ], 0.0118, mats, 0.8);

  /* 腕口：胶囊袖口 + 魔术贴束带 + 拉环 */
  linkCapsule(hand, [0.043, -0.094, -0.04], [0.048, -0.14, -0.068], 0.036, mats.glove, 14);
  const wdirP = new THREE.Vector3(0.005, -0.046, -0.028).normalize();
  const wRingP = new THREE.Mesh(new THREE.TorusGeometry(0.0375, 0.007, 6, 20), mats.velcro);
  wRingP.position.set(0.0455, -0.117, -0.054);
  wRingP.quaternion.setFromUnitVectors(AXIS_Z, wdirP);
  hand.add(wRingP);
  addMesh(hand, box(0.03, 0.014, 0.01), mats.rubber, [0.08, -0.117, -0.056], [0.3, 0, 0.05]);
  addMesh(hand, box(0.016, 0.0045, 0.006), mats.accent, [0.08, -0.115, -0.062], [0.3, 0, 0.05]);
  addMesh(hand, box(0.012, 0.022, 0.012), mats.rubber, [0.077, -0.128, -0.066], [0.3, 0, 0.05]);
  const cuffRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0055, 6, 18), mats.stitch);
  cuffRing.position.set(0.045, -0.096, -0.036);
  cuffRing.rotation.x = 1.2;
  hand.add(cuffRing);

  return hand;
}

/* ── 战术手表（左腕） ── */
function addLeftWatch(hand, compact, mats) {
  const w = new THREE.Group();
  w.position.set(compact ? 0.058 : 0.088, compact ? -0.088 : -0.052, compact ? -0.056 : -0.076);
  w.rotation.set(-0.72, 0.25, compact ? 0.35 : 0.55);
  hand.add(w);
  const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.015, 22), mats.watchMetal);
  w.add(caseM);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0198, 0.0032, 6, 22), mats.watchMetal);
  bezel.rotation.x = PI / 2; bezel.position.y = 0.0085;
  w.add(bezel);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0172, 26), mats.watchFace);
  face.rotation.x = -PI / 2;
  face.rotation.z = PI;
  face.position.y = 0.0089;
  w.add(face);
  /* 表耳与表冠 */
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 10), mats.watchMetal);
  crown.rotation.z = PI / 2; crown.position.set(0.026, 0, 0);
  w.add(crown);
  const lugGeo = new THREE.BoxGeometry(0.012, 0.008, 0.026);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lug = new THREE.Mesh(lugGeo, mats.watchMetal);
    lug.position.set(sx * 0.016, 0.001, sz * 0.021);
    w.add(lug);
  }
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.013, 0.026), mats.rubber);
  s1.position.set(0.04, -0.003, 0); w.add(s1);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.013, 0.026), mats.rubber);
  s2.position.set(-0.04, -0.003, 0); w.add(s2);
  /* 表带固定环 */
  for (const sx of [-1, 1]) {
    const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.017, 0.03), mats.velcro);
    keeper.position.set(sx * 0.052, -0.003, 0);
    w.add(keeper);
  }
  w.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
}

/* ── 作战服袖子：多段锥形袖管 + 布料褶皱 + 罗纹袖口 + 魔术贴 + 臂环 ── */
function buildSleeve(g, mats, wrist, end) {
  const axis = end.clone().sub(wrist);
  const len = axis.length();
  const dir = axis.clone().normalize();
  const pts = [
    wrist.clone(),
    wrist.clone().addScaledVector(dir, len * 0.24),
    wrist.clone().addScaledVector(dir, len * 0.5),
    wrist.clone().addScaledVector(dir, len * 0.76),
    end.clone(),
  ];
  const rad = [0.0315, 0.0355, 0.0405, 0.046, 0.052];
  for (let i = 0; i < 4; i++) {
    linkCapsule(g, pts[i].toArray(), pts[i + 1].toArray(), rad[i], mats.sleeve, 14);
    if (i > 0) addSphereAt(g, pts[i], rad[i] * 1.0, mats.sleeve, 14, 10);
  }
  /* 布料堆叠褶皱：与袖管同材质的鼓包环，避免出现竹节感 */
  for (const t of [0.3, 0.54, 0.72]) {
    const rr = lerp(0.0315, 0.052, t) * 1.01;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006, 7, 22), mats.sleeve);
    ring.position.copy(wrist).addScaledVector(dir, len * t);
    ring.quaternion.setFromUnitVectors(AXIS_Z, dir);
    g.add(ring);
  }
  /* 袖口：弹性罗纹收口 */
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0375, 0.058, 22), mats.sleeveDark);
  cuff.position.copy(wrist).addScaledVector(dir, 0.026);
  cuff.quaternion.setFromUnitVectors(AXIS_UP, dir);
  g.add(cuff);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0352, 0.0028, 5, 20), mats.sleeve);
    rib.position.copy(wrist).addScaledVector(dir, 0.008 + i * 0.017);
    rib.quaternion.setFromUnitVectors(AXIS_Z, dir);
    g.add(rib);
  }
  /* 魔术贴腕带 + 反光识别细环 + 小臂束带 */
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0072, 7, 22), mats.velcro);
  strap.position.copy(wrist).addScaledVector(dir, 0.036);
  strap.quaternion.setFromUnitVectors(AXIS_Z, dir);
  g.add(strap);
  const idBand = new THREE.Mesh(new THREE.TorusGeometry(0.0405, 0.0022, 5, 22), mats.accent);
  idBand.position.copy(wrist).addScaledVector(dir, len * 0.13);
  idBand.quaternion.setFromUnitVectors(AXIS_Z, dir);
  g.add(idBand);
  const armBand = new THREE.Mesh(new THREE.TorusGeometry(lerp(0.0315, 0.052, 0.36) * 1.025, 0.0065, 7, 22), mats.velcro);
  armBand.position.copy(wrist).addScaledVector(dir, len * 0.36);
  armBand.quaternion.setFromUnitVectors(AXIS_Z, dir);
  g.add(armBand);
}

function buildArms(g, cfg, meta, opts = {}) {
  const mats = makeHandMats();
  const compact = cfg.arch === 'pistol';
  const handScaleMul = opts.handScaleMul || 1;
  const withSleeves = opts.sleeves !== false;
  const withWatch = opts.watch !== false;

  const handR = buildRightHand(g, cfg, meta, mats);
  handR.name = 'handR';
  handR.scale.multiplyScalar(handScaleMul);
  const handL = compact
    ? buildLeftHandPistol(g, cfg, meta, mats)
    : buildLeftHandRifle(g, cfg, meta, mats);
  handL.name = 'handL';
  handL.scale.multiplyScalar(handScaleMul);

  const gp = meta.gripPos;
  const fp = meta.forePos;

  /* 手腕位置（枪械坐标系），供袖子或 NPC 手臂对接 */
  const wristR = handPoint(handR, [-0.026, -0.132, -0.078]);
  const wristL = compact
    ? handPoint(handL, [0.05, -0.136, -0.07])
    : handPoint(handL, [0.06, -0.034, -0.092]);
  meta.wristR = wristR.clone();
  meta.wristL = wristL.clone();

  if (withSleeves) {
    /* 右臂：从右腕向画面右下后方延伸 */
    const endR = gp.clone().add(new THREE.Vector3(-0.33, -0.47, -0.17));
    buildSleeve(g, mats, wristR, endR);
    /* 左臂：从左腕向画面左下后方延伸 */
    const endL = compact
      ? gp.clone().add(new THREE.Vector3(0.367, -0.403, -0.07))
      : fp.clone().add(new THREE.Vector3(0.487, -0.478, -0.454));
    buildSleeve(g, mats, wristL, endL);
  }

  /* 左腕战术手表 */
  if (withWatch) addLeftWatch(handL, compact, mats);

  /* 暴露可动画的手部节点 */
  meta.handR = handR;
  meta.handL = handL;
  meta.indexR = handR.userData.indexGroup || null;
  meta.fingersL = handL.userData.fingersGroup || null;
}

/* ══════════════ Build gun entry ══════════════ */
function buildGun(def, loadout, opts = {}) {
  const cfg = modelCfg(def);
  const att = {};
  for (const slot of slotsFor(def)) {
    const id = loadout[slot];
    if (!id) continue;
    const a = lookupAtt(def, slot, id);
    if (a) att[slot] = a;
  }
  const M = makeGunMats(cfg);
  const g = new THREE.Group();
  g.name = 'gun-' + def.id;
  const meta = {
    muzzle: new THREE.Vector3(0, 0.06, 0.6),
    sight: { x: 0, y: 0.15, z: 0, zoom: 1.15, style: null, scoped: false },
    gripPos: new THREE.Vector3(0, -0.03, -0.05),
    forePos: new THREE.Vector3(0, 0.02, 0.3),
    laserPos: null,
    laserColor: null,
  };
  if (cfg.arch === 'pistol') buildPistolModel(g, cfg, att, M, meta);
  else if (cfg.arch === 'p90') buildP90Model(g, cfg, att, M, meta);
  else buildLongGunModel(g, cfg, att, M, meta);
  if (opts.arms) buildArms(g, cfg, meta, opts.armOpts || {});
  g.userData.meta = meta;
  g.userData.cfg = cfg;
  g.userData.att = att;
  return g;
}

export {
  CATS, CAT_BY_ID, GUNS, GUN_BY_ID, ATT, ATT_BY_KEY, SLOT_META,
  slotsFor, attsFor, lookupAtt, computeStats, defaultLoadout, buildGun,
  modelCfg, famOf, clamp, lerp, pick, mulberry32,
};

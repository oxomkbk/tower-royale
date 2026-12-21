/**
 * Hero roster. Each hero = stats + growth + passive + 4 skills.
 * skill.tt: 'dir' | 'point' | 'self' | 'unit' ; skill.ai describes intent for the utility AI.
 * cast(s, u, a, lv) runs on the simulation: s = Sim, u = caster, a = aim {x,z,dx,dz,target}, lv = skill level.
 */
import { addBuff, removeBuff, damage, heal, shield, stun, root, silence, slow, knockup, getBuff, stacksOf, chainLightning } from '../sim/combat.js';

const L = (b, per) => (lv) => b + per * (lv - 1);
const PHYS = 'phys', MAG = 'magic', TRUE = 'true';
const sk = (t, name) => ({ skill: true, name });

export const HEROES = {};
const def = (h) => { HEROES[h.id] = h; h.skills.forEach((k, i) => { k.slot = i; k.owner = h.id; }); };

/* ------------------------------------------------ 凌霄 · warrior ------------------------------------------------ */
def({
  id: 'lingxiao', name: '凌霄', title: '苍龙战将', role: 'warrior', pos: ['top', 'jungle'], diff: 2, sex: 'm', color: '#35c9d6', accent: '#f4c96a',
  quote: '「枪出如龙，山河为证。」', lore: '苍澜守军最年轻的统帅，枪锋中栖息着一缕上古苍龙之魂。',
  style: '以二技能突进切入，三技能格挡关键伤害，叠满龙魂后用强化普攻收割。', rate: { dmg: 7, tank: 7, cc: 6, mob: 7 },
  melee: true, range: 2.9, baseAs: 0.92, atk: ['thrust', 'slash1', 'slash2'],
  base: { hp: 3350, mp: 560, ad: 172, armor: 110, mr: 60, ms: 6.95, hpreg: 60, mpreg: 22, critDmg: 2 }, growth: { hp: 258, mp: 62, ad: 13, armor: 22, mr: 9, as: 0.018, hpreg: 4, mpreg: 1.6 },
  build: ['b_armor', 'shadowaxe', 'frostaxe', 'witchrobe', 'piercer', 'lastwill'], spells: ['flash', 'execute'], order: [0, 1, 2],
  passive: { name: '龙魂共鸣', icon: 'dragon', desc: '技能每命中一次敌人获得 1 层龙魂，叠满 4 层后下一次普攻额外造成 80% 物理攻击伤害，并回复已损生命的 10%。',
    onSkillHit(s, u, t) { if (t.kind === 'hero' || s.rng.next() < 0.5) addBuff(s, u, { id: 'lhun', dur: 8, max: 4 }, u); },
    onAttack(s, u, t, atk) { if (stacksOf(u, 'lhun') >= 4) { removeBuff(u, 'lhun'); atk.bonus += u.s.ad * 0.8; atk.vis = 'dragonhit'; heal(s, u, u, (u.maxHp - u.hp) * 0.1); s.emit('fx', { k: 'burst', x: t.x, z: t.z, r: 2.4, c: 'lingxiao' }); } } },
  skills: [
    { name: '苍龙破', icon: 'wave', tt: 'dir', range: 10, w: 1.5, cd: L(7, -0.6), cost: 55, cast: 0.24, anim: 'slash2',
      desc: (lv) => `挥枪斩出龙形枪气，对路径上的敌人造成 ${300 + 70 * (lv - 1)}+95% 物攻的物理伤害并减速 35%。`, ai: { use: 'poke', r: 9 },
      cast_(s, u, a, lv) { s.proj(u, { dx: a.dx, dz: a.dz, speed: 24, range: 10, w: 1.5, vis: 'crescent', pierce: true, onHit: (t) => { damage(s, u, t, 300 + 70 * (lv - 1) + u.s.ad * 0.95, PHYS, sk(0, '苍龙破')); slow(s, t, 0.35, 1.5, u); } }); } },
    { name: '龙骧突', icon: 'dash', tt: 'dir', range: 7.5, w: 1.6, cd: L(11, -1), cost: 60, cast: 0.05, anim: 'dash',
      desc: (lv) => `向前突进，造成 ${220 + 60 * (lv - 1)}+80% 物攻的伤害，击飞首个命中的英雄 0.6 秒。`, ai: { use: 'engage', r: 8, escape: true },
      cast_(s, u, a, lv) { let first = true; s.dash(u, { dx: a.dx, dz: a.dz, dist: 7.5, speed: 25, r: 1.7, vis: 'dragondash', onHit: (t) => { damage(s, u, t, 220 + 60 * (lv - 1) + u.s.ad * 0.8, PHYS, sk(1, '龙骧突')); if (t.kind === 'hero' && first) { first = false; knockup(s, t, 0.6, u); return 'stop'; } if (t.kind !== 'hero') slow(s, t, 0.3, 1, u); } }); } },
    { name: '逆鳞守势', icon: 'guard', tt: 'self', range: 4.6, r: 4.6, cd: L(13, -1), cost: 70, cast: 0, anim: 'block',
      desc: (lv) => `摆出守势 1.2 秒，获得 35% 减伤与 ${350 + 110 * (lv - 1)}+8% 最大生命护盾，结束时横扫周围造成 ${260 + 70 * (lv - 1)}+70% 物攻伤害。`, ai: { use: 'peel', r: 4.4 },
      cast_(s, u, a, lv) { addBuff(s, u, { id: 'nilin', dur: 1.2, mods: { dr: 0.35 }, vis: 'guard' }, u); shield(s, u, u, 350 + 110 * (lv - 1) + u.maxHp * 0.08, 3); s.area(u, { follow: true, r: 4.6, delay: 1.2, vis: 'goldring', quietWarn: true, onHit: (t) => { damage(s, u, t, 260 + 70 * (lv - 1) + u.s.ad * 0.7, PHYS, sk(2, '逆鳞守势')); slow(s, t, 0.4, 1, u); } }); } },
    { name: '苍龙傲世', icon: 'dragonult', tt: 'dir', range: 20, w: 2.6, cd: L(48, -6), cost: 120, cast: 0.5, anim: 'ult', ult: true,
      desc: (lv) => `召唤金色苍龙咆哮而出，贯穿 20 距离，造成 ${620 + 280 * (lv - 1)}+160% 物攻伤害并击飞 0.9 秒。`, ai: { use: 'ult', r: 16, min: 2 },
      cast_(s, u, a, lv) { s.emit('shake', { x: u.x, z: u.z, p: 0.5 }); s.proj(u, { dx: a.dx, dz: a.dz, speed: 23, range: 20, w: 2.6, vis: 'dragon', pierce: true, onHit: (t) => { damage(s, u, t, 620 + 280 * (lv - 1) + u.s.ad * 1.6, PHYS, sk(3, '苍龙傲世')); knockup(s, t, 0.9, u); } }); } },
  ],
});

/* ------------------------------------------------ 月影 · assassin ------------------------------------------------ */
def({
  id: 'yueying', name: '月影', title: '无声之刃', role: 'assassin', pos: ['jungle', 'mid'], diff: 4, sex: 'f', color: '#b48bff', accent: '#dfe6ff',
  quote: '「月落时分，你已经输了。」', lore: '来自长夜之城的暗行者，双刃映着残月，只为终结乱世而出鞘。',
  style: '隐身绕后，一技能命中英雄可快速再次突进，大招收割残血后刷新。', rate: { dmg: 9, tank: 3, cc: 4, mob: 10 },
  melee: true, range: 2.3, baseAs: 1.05, atk: ['slash1', 'slash2', 'stab'],
  base: { hp: 3120, mp: 600, ad: 182, armor: 90, mr: 50, ms: 7.35, hpreg: 50, mpreg: 24, critDmg: 2 }, growth: { hp: 222, mp: 58, ad: 14, armor: 18, mr: 8, as: 0.02, hpreg: 3.5, mpreg: 1.6 },
  build: ['huntad', 'b_cdr', 'cloudblade', 'infinity', 'worldbreaker', 'lastwill'], spells: ['smite', 'flash'], order: [0, 1, 2],
  passive: { name: '蚀月', icon: 'moon', desc: '对生命低于 50% 的目标，普攻与技能额外造成 18% 伤害。', dmgMod: (u, t) => (t.hp < t.maxHp * 0.5 ? 1.18 : 1) },
  skills: [
    { name: '月华斩', icon: 'slash', tt: 'dir', range: 6.2, w: 1.5, cd: L(8, -0.7), cost: 45, cast: 0, anim: 'dash',
      desc: (lv) => `瞬步突斩，造成 ${270 + 65 * (lv - 1)}+100% 物攻伤害。命中英雄时返还 55% 冷却。`, ai: { use: 'engage', r: 6.5, escape: true },
      cast_(s, u, a, lv) { let ref = false; s.dash(u, { dx: a.dx, dz: a.dz, dist: 6.2, speed: 34, r: 1.6, vis: 'moondash', onHit: (t) => { damage(s, u, t, 270 + 65 * (lv - 1) + u.s.ad * 1.0, PHYS, sk(0, '月华斩')); if (t.kind === 'hero' && !ref) { ref = true; s.refundCd(u, 0, 0.55); } } }); } },
    { name: '残月飞刃', icon: 'knives', tt: 'dir', range: 9.5, w: 3.2, cd: L(9, -0.7), cost: 55, cast: 0.18, anim: 'throw',
      desc: (lv) => `掷出 5 枚月刃，每枚造成 ${150 + 35 * (lv - 1)}+42% 物攻伤害并减速 25%，同目标多次命中伤害衰减。`, ai: { use: 'poke', r: 8 },
      cast_(s, u, a, lv) { const hits = new Map(), b = Math.atan2(a.dz, a.dx); for (let i = -2; i <= 2; i++) { const q = b + i * 0.13; s.proj(u, { dx: Math.cos(q), dz: Math.sin(q), speed: 27, range: 9.5, w: 0.7, vis: 'knife', onHit: (t) => { const n = hits.get(t.id) || 0; hits.set(t.id, n + 1); damage(s, u, t, (150 + 35 * (lv - 1) + u.s.ad * 0.42) * (n ? 0.45 : 1), PHYS, sk(1, '残月飞刃')); slow(s, t, 0.25, 1.5, u); } }); } } },
    { name: '隐月', icon: 'stealth', tt: 'self', range: 0, cd: L(15, -1.2), cost: 60, cast: 0, anim: 'castUp',
      desc: (lv) => `隐入月影 2.6 秒并加速 ${30 + 5 * (lv - 1)}%，现身的首次普攻必定暴击并眩晕 0.6 秒。`, ai: { use: 'stealth', r: 14, escape: true },
      cast_(s, u, a, lv) { s.emit('fx', { k: 'smoke', x: u.x, z: u.z, r: 2.5, c: 'yueying' }); addBuff(s, u, { id: 'hide', dur: 2.6, flag: 'stealth', mods: { msPct: 0.3 + 0.05 * (lv - 1) }, vis: 'stealth' }, u); addBuff(s, u, { id: 'ambush', dur: 5 }, u); } },
    { name: '影月绝杀', icon: 'execute', tt: 'unit', range: 8.5, cd: L(42, -6), cost: 100, cast: 0.08, anim: 'ult', ult: true,
      desc: (lv) => `化作月光锁定一名英雄连斩五次，期间不可选中，共造成 ${420 + 180 * (lv - 1)}+155% 物攻伤害，末击附加目标已损生命 18% 的伤害。击杀则刷新。`, ai: { use: 'exec', r: 8.5 },
      cast_(s, u, a, lv) {
        const t = a.target; if (!t?.alive) return; addBuff(s, u, { id: 'moonult', dur: 0.95, flag: 'invuln', flag2: 'untarget', vis: 'vanish' }, u); u.busy = s.time + 0.95;
        const per = (420 + 180 * (lv - 1) + u.s.ad * 1.55) / 5;
        for (let i = 0; i < 5; i++) s.after(0.1 + i * 0.18, () => { if (!u.alive || !t.alive) return; const q = s.rng.range(0, 6.283); u.x = t.x + Math.cos(q) * 1.7; u.z = t.z + Math.sin(q) * 1.7; s.fixPos(u); u.dir = Math.atan2(t.x - u.x, t.z - u.z); s.emit('fx', { k: 'moonslash', x: t.x, z: t.z, a: q, r: 2.6 }); const was = t.alive; damage(s, u, t, per + (i === 4 ? (t.maxHp - t.hp) * 0.18 : 0), PHYS, sk(3, '影月绝杀')); if (was && !t.alive) s.refundCd(u, 3, 1); });
      } },
  ],
  onAttack(s, u, t, atk) { if (getBuff(u, 'ambush')) { removeBuff(u, 'ambush'); removeBuff(u, 'hide'); atk.crit = true; if (t.kind !== 'tower') stun(s, t, 0.6, u); s.emit('fx', { k: 'moonslash', x: t.x, z: t.z, a: u.dir, r: 2.2 }); } },
});

/* ------------------------------------------------ 星璃 · mage ------------------------------------------------ */
def({
  id: 'xingli', name: '星璃', title: '观星少女', role: 'mage', pos: ['mid'], diff: 2, sex: 'f', color: '#6aa8ff', accent: '#ffe9a6',
  quote: '「每一颗星，都在回应我的呼唤。」', lore: '观星台最后的弟子，能以星图牵引天外流辉。',
  style: '二技能先手定身，接一技能引爆星痕，团战在后排释放大招覆盖战场。', rate: { dmg: 9, tank: 2, cc: 7, mob: 4 },
  melee: false, range: 9, baseAs: 0.82, atk: ['cast'], proj: 'starbolt', atkMagic: 0.25,
  base: { hp: 2960, mp: 780, ad: 158, ap: 10, armor: 82, mr: 50, ms: 6.7, hpreg: 46, mpreg: 34, critDmg: 2 }, growth: { hp: 192, mp: 92, ad: 10, ap: 0, armor: 16, mr: 8, as: 0.01, hpreg: 3, mpreg: 2.6 },
  build: ['b_pen', 'echo', 'staroracle', 'voidstaff', 'moonbook', 'frostscepter'], spells: ['flash', 'heal'], order: [0, 1, 2],
  passive: { name: '星痕', icon: 'star', desc: '技能命中留下星痕，叠至 3 层时引爆，造成 180+每级 25+45% 法强的范围法术伤害。',
    onSkillHit(s, u, t) { if (!t.alive) return; const b = addBuff(s, t, { id: 'starmark', dur: 5, max: 3, vis: 'starmark' }, u); if (b && b.stacks >= 3) { removeBuff(t, 'starmark'); s.emit('fx', { k: 'starburst', x: t.x, z: t.z, r: 3 }); for (const e of s.enemiesIn(u, t.x, t.z, 3)) damage(s, u, e, 180 + 25 * u.level + u.s.ap * 0.45, MAG, { name: '星痕' }); } } },
  skills: [
    { name: '流星矢', icon: 'star', tt: 'dir', range: 12, w: 1, r: 2.4, cd: L(5.5, -0.5), cost: 60, cast: 0.2, anim: 'cast',
      desc: (lv) => `发射星辉，命中首个敌人后爆炸，造成 ${380 + 80 * (lv - 1)}+68% 法强的范围法术伤害。`, ai: { use: 'poke', r: 11.5 },
      cast_(s, u, a, lv) { s.proj(u, { dx: a.dx, dz: a.dz, speed: 23, range: 12, w: 1, vis: 'star', onHit: (t, p) => { s.emit('fx', { k: 'starburst', x: p.x, z: p.z, r: 2.4 }); for (const e of s.enemiesIn(u, p.x, p.z, 2.6)) damage(s, u, e, 380 + 80 * (lv - 1) + u.s.ap * 0.68, MAG, sk(0, '流星矢')); } }); } },
    { name: '引星阵', icon: 'runes', tt: 'point', range: 10, r: 2.9, cd: L(11, -0.9), cost: 80, cast: 0.2, anim: 'castUp',
      desc: (lv) => `在目标区域布下星阵，0.65 秒后爆发，造成 ${320 + 75 * (lv - 1)}+55% 法强伤害并眩晕 1 秒。`, ai: { use: 'cc', r: 10 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 2.9, delay: 0.65, vis: 'runes', onHit: (t) => { damage(s, u, t, 320 + 75 * (lv - 1) + u.s.ap * 0.55, MAG, sk(1, '引星阵')); stun(s, t, 1, u); } }); } },
    { name: '星幕', icon: 'barrier', tt: 'self', range: 4.2, r: 4.2, cd: L(14, -1), cost: 70, cast: 0, anim: 'block',
      desc: (lv) => `展开星幕，获得 ${380 + 90 * (lv - 1)}+50% 法强护盾与 25% 加速，并击退身边敌人。`, ai: { use: 'peel', r: 4.2, escape: true },
      cast_(s, u, a, lv) { shield(s, u, u, 380 + 90 * (lv - 1) + u.s.ap * 0.5, 3, 'shield', 'star'); addBuff(s, u, { id: 'xmhaste', dur: 2, mods: { msPct: 0.25 } }, u); s.area(u, { x: u.x, z: u.z, r: 4.2, delay: 0.05, vis: 'nova', c: 'xingli', onHit: (t) => { damage(s, u, t, 160 + 40 * (lv - 1) + u.s.ap * 0.25, MAG, sk(2, '星幕')); if (t.kind !== 'tower') knockup(s, t, 0.35, u, t.x - u.x, t.z - u.z, 3); } }); } },
    { name: '星落九天', icon: 'meteor', tt: 'point', range: 13, r: 6.2, cd: L(46, -6), cost: 140, cast: 0.45, anim: 'ult', ult: true,
      desc: (lv) => `召来流星雨轰击大片区域 3 秒，每颗造成 ${270 + 105 * (lv - 1)}+42% 法强伤害并减速，末颗巨星伤害翻倍。`, ai: { use: 'ult', r: 13, min: 2 },
      cast_(s, u, a, lv) {
        s.area(u, { x: a.x, z: a.z, r: 6.2, delay: 0.5, dur: 3, vis: 'meteorfield', every: 99 });
        for (let i = 0; i < 9; i++) { const big = i === 8, q = s.rng.range(0, 6.283), d = big ? 0 : Math.sqrt(s.rng.next()) * 4.6, x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d; s.after(0.1 + i * 0.33, () => s.area(u, { x, z, r: big ? 5 : 2.8, delay: 0.55, vis: big ? 'bigmeteor' : 'meteor', onHit: (t) => { damage(s, u, t, (270 + 105 * (lv - 1) + u.s.ap * 0.42) * (big ? 2 : 1), MAG, sk(3, '星落九天')); slow(s, t, 0.35, 1.2, u); } })); }
      } },
  ],
});

/* ------------------------------------------------ 逐光 · marksman ------------------------------------------------ */
def({
  id: 'zhuguang', name: '逐光', title: '晨曦神射', role: 'marksman', pos: ['bot'], diff: 2, sex: 'm', color: '#ffd766', accent: '#7de0a8',
  quote: '「光所至处，箭亦至。」', lore: '生于羲和神木下的猎手，弓弦由第一缕晨光纺成。',
  style: '保持距离持续输出，踏风步调整站位，远处残血交给贯日长虹。', rate: { dmg: 9, tank: 2, cc: 4, mob: 6 },
  melee: false, range: 10, baseAs: 0.95, atk: ['shoot'], proj: 'arrow',
  base: { hp: 2940, mp: 560, ad: 180, armor: 84, mr: 50, ms: 6.75, hpreg: 45, mpreg: 22, critDmg: 2 }, growth: { hp: 182, mp: 56, ad: 13, armor: 16, mr: 8, as: 0.025, hpreg: 3, mpreg: 1.5 },
  build: ['b_as', 'tempest', 'infinity', 'bloodfiend', 'piercer', 'worldbreaker'], spells: ['flash', 'heal'], order: [0, 2, 1],
  passive: { name: '追风', icon: 'wind', desc: '普攻命中使攻速提高 6%，最多 6 层。', onAttack(s, u) { addBuff(s, u, { id: 'zfeng', dur: 3.5, max: 6, mods: { as: 0.06 } }, u); } },
  skills: [
    { name: '晨光三矢', icon: 'arrows', tt: 'self', range: 10, cd: L(9, -0.8), cost: 50, cast: 0, anim: 'castUp',
      desc: (lv) => `5 秒内普攻额外造成 ${44 + 18 * (lv - 1)}+18% 物攻伤害，并向目标附近两名敌人射出分裂箭（45% 伤害）。`, ai: { use: 'buff', r: 10.5 },
      cast_(s, u, a, lv) { s.resetAttack(u); addBuff(s, u, { id: 'multishot', dur: 5, lv, vis: 'goldaura' }, u); } },
    { name: '箭雨', icon: 'rain', tt: 'point', range: 11.5, r: 3.4, cd: L(11, -0.9), cost: 65, cast: 0.2, anim: 'shoot',
      desc: (lv) => `召下光矢之雨持续 1.6 秒，共造成 ${400 + 100 * (lv - 1)}+110% 物攻伤害并减速 35%。`, ai: { use: 'poke', r: 11 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 3.4, delay: 0.35, dur: 1.6, every: 0.4, vis: 'arrowrain', onHit: (t) => { damage(s, u, t, (400 + 100 * (lv - 1) + u.s.ad * 1.1) / 4, PHYS, sk(1, '箭雨')); slow(s, t, 0.35, 0.8, u); } }); } },
    { name: '踏风步', icon: 'boots', tt: 'dir', range: 5, cd: L(10, -0.8), cost: 45, cast: 0, anim: 'roll',
      desc: (lv) => `翻滚一段距离并重置普攻，下一次普攻射程 +2.5，附加 ${130 + 45 * (lv - 1)}+45% 物攻伤害。`, ai: { use: 'reposition', r: 10, escape: true },
      cast_(s, u, a, lv) { s.dash(u, { dx: a.dx, dz: a.dz, dist: 5, speed: 19, vis: 'winddash', end: () => s.resetAttack(u) }); addBuff(s, u, { id: 'tafeng', dur: 4, lv, mods: { range: 2.5 } }, u); } },
    { name: '贯日长虹', icon: 'sunarrow', tt: 'dir', range: 46, w: 1.5, cd: L(50, -6), cost: 100, cast: 0.6, anim: 'shootult', ult: true,
      desc: (lv) => `射出横贯峡谷的光矢，对命中的首个英雄造成 ${560 + 260 * (lv - 1)}+150% 物攻伤害并眩晕 0.8–1.8 秒（随距离增加）。`, ai: { use: 'snipe', r: 34 },
      cast_(s, u, a, lv) { const sx = u.x, sz = u.z; s.proj(u, { dx: a.dx, dz: a.dz, speed: 34, range: 46, w: 1.5, vis: 'sunarrow', heroOnly: true, reveal: true, onHit: (t, p) => { const d = Math.hypot(t.x - sx, t.z - sz); s.emit('fx', { k: 'sunburst', x: t.x, z: t.z, r: 4 }); for (const e of s.enemiesIn(u, t.x, t.z, 3.6)) damage(s, u, e, (560 + 260 * (lv - 1) + u.s.ad * 1.5) * (e === t ? 1 : 0.6), PHYS, sk(3, '贯日长虹')); stun(s, t, 0.8 + Math.min(1, d / 30), u); } }); } },
  ],
  onAttack(s, u, t, atk) {
    const m = getBuff(u, 'multishot'), w = getBuff(u, 'tafeng');
    if (w) { atk.bonus += 130 + 45 * (w.lv - 1) + u.s.ad * 0.45; atk.vis = 'sunbolt'; removeBuff(u, 'tafeng'); }
    if (m) { atk.bonus += 44 + 18 * (m.lv - 1) + u.s.ad * 0.18; atk.vis = 'sunbolt'; let n = 0; for (const e of s.enemiesIn(u, t.x, t.z, 5)) if (e !== t && n++ < 2) s.homing(u, e, { vis: 'arrow', speed: 28, onHit: () => damage(s, u, e, u.s.ad * 0.45 + 25, PHYS, { noProc: true, name: '分裂箭' }) }); }
  },
});

/* ------------------------------------------------ 镇岳 · tank ------------------------------------------------ */
def({
  id: 'zhenyue', name: '镇岳', title: '不动山神', role: 'tank', pos: ['support', 'top'], diff: 1, sex: 'm', color: '#e0a34a', accent: '#8fd6b0',
  quote: '「山不动，我便不退。」', lore: '受封守护峡谷的山神后裔，背负磐石与誓言。',
  style: '冲撞先手，跳入人群击飞敌阵，为队友撑起护盾。', rate: { dmg: 4, tank: 10, cc: 9, mob: 5 },
  melee: true, range: 2.6, baseAs: 0.78, atk: ['smash', 'slash1'],
  base: { hp: 3700, mp: 600, ad: 166, armor: 140, mr: 75, ms: 6.75, hpreg: 70, mpreg: 24, critDmg: 2 }, growth: { hp: 310, mp: 60, ad: 9, armor: 27, mr: 11, as: 0.012, hpreg: 5, mpreg: 1.8 },
  build: ['b_mr', 'redlotus', 'ominous', 'witchrobe', 'bastion', 'giantsoul'], suppBuild: ['aegis', 'b_mr', 'ominous', 'witchrobe', 'redlotus', 'giantsoul'], spells: ['flash', 'stun'], order: [0, 2, 1],
  passive: { name: '磐石之躯', icon: 'rock', desc: '生命低于 45% 时获得 18% 最大生命护盾并提升 30% 双抗 5 秒，冷却 45 秒。',
    onHurt(s, u) { if (u.hp < u.maxHp * 0.45 && s.time > (u.cdP || 0)) { u.cdP = s.time + 45; shield(s, u, u, u.maxHp * 0.18, 5, 'shield', 'rock'); addBuff(s, u, { id: 'panshi', dur: 5, mods: { armorPct: 0.3 } }, u); } } },
  skills: [
    { name: '裂地重击', icon: 'quake', tt: 'dir', range: 7, w: 2, cd: L(8, -0.6), cost: 55, cast: 0.35, anim: 'smash',
      desc: (lv) => `锤击大地，直线上依次隆起岩刺，造成 ${290 + 65 * (lv - 1)}+60% 物攻+4% 最大生命的伤害并击飞 0.6 秒。`, ai: { use: 'cc', r: 6.5 },
      cast_(s, u, a, lv) { s.emit('shake', { x: u.x, z: u.z, p: 0.25 }); const hit = new Set(); for (let i = 0; i < 4; i++) s.area(u, { x: u.x + a.dx * (1.8 + i * 1.8), z: u.z + a.dz * (1.8 + i * 1.8), r: 1.9, delay: 0.05 + i * 0.08, vis: 'rockspike', quietWarn: true, onHit: (t) => { if (hit.has(t.id)) return; hit.add(t.id); damage(s, u, t, 290 + 65 * (lv - 1) + u.s.ad * 0.6 + u.maxHp * 0.04, PHYS, sk(0, '裂地重击')); knockup(s, t, 0.6, u); } }); } },
    { name: '山岳护阵', icon: 'shieldwall', tt: 'self', range: 7, r: 7, cd: L(15, -1), cost: 75, cast: 0.1, anim: 'block',
      desc: (lv) => `为自己与周围友军提供 ${300 + 90 * (lv - 1)}+6% 自身最大生命的护盾，并提高 60 双抗，持续 3 秒。`, ai: { use: 'shield', r: 7 },
      cast_(s, u, a, lv) { s.emit('fx', { k: 'wardring', x: u.x, z: u.z, r: 7 }); for (const t of s.alliesIn(u, u.x, u.z, 7)) if (t.kind === 'hero') { shield(s, u, t, 300 + 90 * (lv - 1) + u.maxHp * 0.06, 3, 'shield', 'rock'); addBuff(s, t, { id: 'shanyue', dur: 3, mods: { armor: 60, mr: 60 } }, u); } } },
    { name: '崩山撞', icon: 'charge', tt: 'dir', range: 8, w: 1.7, cd: L(13, -1), cost: 60, cast: 0.1, anim: 'charge',
      desc: (lv) => `举盾冲锋，推行命中的敌人并眩晕 0.9 秒，造成 ${240 + 60 * (lv - 1)}+50% 物攻伤害。`, ai: { use: 'engage', r: 8, escape: true },
      cast_(s, u, a, lv) { addBuff(s, u, { id: 'chargeu', dur: 0.5, flag: 'unstop' }, u); s.dash(u, { dx: a.dx, dz: a.dz, dist: 8, speed: 18, r: 1.8, vis: 'rockdash', onHit: (t) => { damage(s, u, t, 240 + 60 * (lv - 1) + u.s.ad * 0.5, PHYS, sk(2, '崩山撞')); knockup(s, t, 0.35, u, a.dx, a.dz, 2.6); stun(s, t, 0.9, u); } }); } },
    { name: '镇岳天倾', icon: 'mountain', tt: 'point', range: 9.5, r: 5.2, cd: L(56, -6), cost: 120, cast: 0.15, anim: 'leap', ult: true,
      desc: (lv) => `跃向空中砸落，造成 ${500 + 220 * (lv - 1)}+90% 物攻+6% 最大生命的伤害，击飞 1.1 秒，并留下减速 45% 的裂地 2.5 秒。`, ai: { use: 'ult', r: 9.5, min: 2 },
      cast_(s, u, a, lv) { addBuff(s, u, { id: 'leapu', dur: 0.7, flag: 'unstop' }, u); const d = Math.min(9.5, Math.hypot(a.x - u.x, a.z - u.z)); s.dash(u, { dx: a.dx, dz: a.dz, dist: d, speed: Math.max(6, d / 0.6), leap: 5, through: true, end: () => { s.emit('shake', { x: u.x, z: u.z, p: 0.8 }); s.area(u, { x: u.x, z: u.z, r: 5.2, delay: 0.02, dur: 2.5, every: 0.5, vis: 'quake', first: (t) => { damage(s, u, t, 500 + 220 * (lv - 1) + u.s.ad * 0.9 + u.maxHp * 0.06, PHYS, sk(3, '镇岳天倾')); knockup(s, t, 1.1, u); }, onHit: (t) => slow(s, t, 0.45, 0.8, u) }); } }); s.emit('warn', { x: u.x + a.dx * d, z: u.z + a.dz * d, r: 5.2, t: 0.6, team: u.team }); } },
  ],
});

/* ------------------------------------------------ 灵汐 · support ------------------------------------------------ */
def({
  id: 'lingxi', name: '灵汐', title: '沧海歌者', role: 'support', pos: ['support'], diff: 2, sex: 'f', color: '#4fe3d0', accent: '#ffc9de',
  quote: '「潮声未歇，便无人倒下。」', lore: '沧海龙宫的歌者，以潮汐为弦，抚平战场的伤痕。',
  style: '守护核心，预判给盾，大招逆转团战血线。', rate: { dmg: 4, tank: 4, cc: 6, mob: 4 },
  melee: false, range: 8.2, baseAs: 0.8, atk: ['cast'], proj: 'waterbolt', atkMagic: 0.25,
  base: { hp: 3050, mp: 820, ad: 152, ap: 10, armor: 95, mr: 60, ms: 6.8, hpreg: 52, mpreg: 38, critDmg: 2 }, growth: { hp: 210, mp: 95, ad: 8, armor: 18, mr: 9, as: 0.01, hpreg: 3.5, mpreg: 2.8 },
  build: ['sanct', 'b_cdr', 'holygrail', 'echo', 'frostscepter', 'witchrobe'], spells: ['flash', 'heal'], order: [1, 0, 2],
  passive: { name: '潮汐祝福', icon: 'wave', desc: '治疗或护盾作用于友军时，使其加速 12% 并每秒回复 1.2% 最大生命，持续 2 秒。' },
  skills: [
    { name: '水龙吟', icon: 'waterdragon', tt: 'dir', range: 11, w: 1.4, cd: L(8, -0.6), cost: 65, cast: 0.25, anim: 'cast',
      desc: (lv) => `唤出水龙冲击，造成 ${310 + 70 * (lv - 1)}+50% 法强伤害，击飞首个英雄 0.7 秒并减速其余敌人。`, ai: { use: 'cc', r: 10 },
      cast_(s, u, a, lv) { let f = true; s.proj(u, { dx: a.dx, dz: a.dz, speed: 19, range: 11, w: 1.4, vis: 'waterdragon', pierce: true, onHit: (t) => { damage(s, u, t, 310 + 70 * (lv - 1) + u.s.ap * 0.5, MAG, sk(0, '水龙吟')); if (f && t.kind === 'hero') { f = false; knockup(s, t, 0.7, u); } else slow(s, t, 0.3, 1.5, u); } }); } },
    { name: '灵泉涌', icon: 'heal', tt: 'point', range: 9, r: 3.8, cd: L(10, -0.7), cost: 90, cast: 0.15, anim: 'castUp', ally: true,
      desc: (lv) => `在目标区域涌出灵泉 3 秒，每 0.5 秒为友军回复 ${60 + 18 * (lv - 1)}+10% 法强+1% 最大生命。`, ai: { use: 'heal', r: 9 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 3.8, delay: 0.1, dur: 3, every: 0.5, vis: 'healfield', ally: true, quietWarn: true, onHit: (t) => { if (t.kind !== 'hero') return; heal(s, u, t, 60 + 18 * (lv - 1) + u.s.ap * 0.1 + t.maxHp * 0.01); addBuff(s, t, { id: 'tide', dur: 2, mods: { msPct: 0.12 }, every: 1, tick: (q, h) => heal(q, u, h, h.maxHp * 0.012, true) }, u); } }); } },
    { name: '沧浪盾', icon: 'bubble', tt: 'unit', range: 9, cd: L(9, -0.6), cost: 70, cast: 0.1, anim: 'block', ally: true,
      desc: (lv) => `为一名友军（默认自身）附上水盾，吸收 ${400 + 110 * (lv - 1)}+60% 法强伤害并加速；2.5 秒后炸裂，对周围造成 ${200 + 50 * (lv - 1)}+35% 法强伤害并减速。`, ai: { use: 'shield1', r: 9 },
      cast_(s, u, a, lv) { const t = a.target && a.target.team === u.team ? a.target : u; shield(s, u, t, 400 + 110 * (lv - 1) + u.s.ap * 0.6, 2.5, 'shield', 'water'); addBuff(s, t, { id: 'tide', dur: 2, mods: { msPct: 0.12 }, every: 1, tick: (q, h) => heal(q, u, h, h.maxHp * 0.012, true) }, u); s.area(u, { follow: t, r: 3.4, delay: 2.5, vis: 'splash', quietWarn: true, onHit: (e) => { damage(s, u, e, 200 + 50 * (lv - 1) + u.s.ap * 0.35, MAG, sk(2, '沧浪盾')); slow(s, e, 0.3, 1.2, u); } }); } },
    { name: '万流归宗', icon: 'lotus', tt: 'self', range: 11, r: 11, cd: L(60, -7), cost: 150, cast: 0.3, anim: 'ult', ult: true, ally: true,
      desc: (lv) => `海潮庇佑周围 11 距离内所有友军：净化控制，回复 ${360 + 170 * (lv - 1)}+50% 法强，3 秒内减伤 40%；敌人被减速 40%。`, ai: { use: 'teamheal', r: 11 },
      cast_(s, u, a, lv) { s.emit('fx', { k: 'tidal', x: u.x, z: u.z, r: 11 }); for (const t of s.alliesIn(u, u.x, u.z, 11)) if (t.kind === 'hero') { s.cleanse(t); heal(s, u, t, 360 + 170 * (lv - 1) + u.s.ap * 0.5); addBuff(s, t, { id: 'wanliu', dur: 3, mods: { dr: 0.4, msPct: 0.2 }, vis: 'lotus' }, u); } for (const e of s.enemiesIn(u, u.x, u.z, 11)) { slow(s, e, 0.4, 2, u); damage(s, u, e, 200 + 100 * (lv - 1) + u.s.ap * 0.3, MAG, sk(3, '万流归宗')); } } },
  ],
});

/* ------------------------------------------------ 炎凰 · mage ------------------------------------------------ */
def({
  id: 'yanhuang', name: '炎凰', title: '涅槃凤女', role: 'mage', pos: ['mid'], diff: 3, sex: 'f', color: '#ff7a3c', accent: '#ffd36b',
  quote: '「灰烬之中，自有新生。」', lore: '自南明离火中重生的凤族公主，羽扇一展便是燎原。',
  style: '利用涅槃步走位与余烬持续灼烧，大招横扫团战后排。', rate: { dmg: 10, tank: 2, cc: 5, mob: 6 },
  melee: false, range: 8.4, baseAs: 0.82, atk: ['cast'], proj: 'firebolt', atkMagic: 0.25,
  base: { hp: 2900, mp: 760, ad: 156, ap: 10, armor: 80, mr: 50, ms: 6.75, hpreg: 45, mpreg: 33, critDmg: 2 }, growth: { hp: 176, mp: 90, ad: 9, armor: 16, mr: 8, as: 0.01, hpreg: 3, mpreg: 2.5 },
  build: ['b_pen', 'torment', 'staroracle', 'voidstaff', 'echo', 'moonbook'], spells: ['flash', 'execute'], order: [0, 1, 2],
  passive: { name: '余烬', icon: 'flame', desc: '技能命中点燃目标 3 秒，每秒造成 20+每级 4+1.2% 目标最大生命的法术伤害（对野怪有上限）。',
    onSkillHit(s, u, t) { addBuff(s, t, { id: 'ember', dur: 3, every: 1, vis: 'burning', tick: (q, e) => damage(q, u, e, 20 + 4 * u.level + Math.min(e.maxHp * 0.012, e.kind === 'hero' ? 1e9 : 90), MAG, { noProc: true, name: '余烬' }) }, u); } },
  skills: [
    { name: '凤羽流火', icon: 'feathers', tt: 'dir', range: 10.5, w: 2.6, cd: L(5.5, -0.5), cost: 60, cast: 0.2, anim: 'cast',
      desc: (lv) => `扇出三道火羽，每道造成 ${285 + 58 * (lv - 1)}+50% 法强伤害，同目标后续命中 40%。`, ai: { use: 'poke', r: 10 },
      cast_(s, u, a, lv) { const hits = new Map(), b = Math.atan2(a.dz, a.dx); for (let i = -1; i <= 1; i++) { const q = b + i * 0.17; s.proj(u, { dx: Math.cos(q), dz: Math.sin(q), speed: 22, range: 10.5, w: 0.95, vis: 'fireball', pierce: true, onHit: (t) => { const n = hits.get(t.id) || 0; hits.set(t.id, 1); damage(s, u, t, (285 + 58 * (lv - 1) + u.s.ap * 0.5) * (n ? 0.4 : 1), MAG, sk(0, '凤羽流火')); } }); } } },
    { name: '焚天柱', icon: 'pillar', tt: 'point', range: 10.5, r: 2.7, cd: L(10, -0.8), cost: 80, cast: 0.18, anim: 'castUp',
      desc: (lv) => `0.6 秒后引爆火柱，造成 ${380 + 85 * (lv - 1)}+65% 法强伤害并击飞 0.8 秒。`, ai: { use: 'cc', r: 10.5 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 2.7, delay: 0.6, vis: 'firepillar', onHit: (t) => { damage(s, u, t, 380 + 85 * (lv - 1) + u.s.ap * 0.65, MAG, sk(1, '焚天柱')); knockup(s, t, 0.8, u); } }); } },
    { name: '涅槃步', icon: 'phoenixstep', tt: 'dir', range: 6, cd: L(15, -1.2), cost: 70, cast: 0, anim: 'dash',
      desc: (lv) => `化火瞬移 6 距离，回复 ${140 + 40 * (lv - 1)}+20% 法强生命，起点爆裂造成 ${200 + 50 * (lv - 1)}+35% 法强伤害。`, ai: { use: 'reposition', r: 8, escape: true },
      cast_(s, u, a, lv) { s.area(u, { x: u.x, z: u.z, r: 3, delay: 0.1, vis: 'fireburst', onHit: (t) => damage(s, u, t, 200 + 50 * (lv - 1) + u.s.ap * 0.35, MAG, sk(2, '涅槃步')) }); s.blink(u, a.dx, a.dz, 6); s.emit('fx', { k: 'fireburst', x: u.x, z: u.z, r: 2 }); heal(s, u, u, 140 + 40 * (lv - 1) + u.s.ap * 0.2); } },
    { name: '凤舞九天', icon: 'phoenix', tt: 'dir', range: 24, w: 3.4, cd: L(45, -6), cost: 140, cast: 0.5, anim: 'ult', ult: true,
      desc: (lv) => `唤出巨凤横掠 24 距离，造成 ${560 + 240 * (lv - 1)}+95% 法强伤害，沿途留下燃烧 2.5 秒的火海。`, ai: { use: 'ult', r: 18, min: 2 },
      cast_(s, u, a, lv) { s.emit('shake', { x: u.x, z: u.z, p: 0.4 }); let last = 0; s.proj(u, { dx: a.dx, dz: a.dz, speed: 17, range: 24, w: 3.4, vis: 'phoenix', pierce: true, onHit: (t) => { damage(s, u, t, 560 + 240 * (lv - 1) + u.s.ap * 0.95, MAG, sk(3, '凤舞九天')); slow(s, t, 0.3, 1.5, u); }, onMove: (p) => { if (p.gone - last > 3.2) { last = p.gone; s.area(u, { x: p.x, z: p.z, r: 2.7, delay: 0.05, dur: 2.5, every: 0.5, vis: 'firefield', quietWarn: true, onHit: (t) => damage(s, u, t, 55 + 20 * (lv - 1) + u.s.ap * 0.07, MAG, { name: '凤舞九天' }) }); } } }); } },
  ],
});

/* ------------------------------------------------ 剑尘 · swordsman ------------------------------------------------ */
def({
  id: 'jianchen', name: '剑尘', title: '御剑谪仙', role: 'assassin', pos: ['jungle', 'top'], diff: 4, sex: 'm', color: '#8fe0ff', accent: '#ffffff',
  quote: '「万剑归一，一剑破万。」', lore: '自云海仙山贬落凡尘的剑修，背后剑匣中藏着十二柄古剑。',
  style: '技能蓄剑，普攻倾泻；剑影步反复拉扯，万剑诀收割成片敌人。', rate: { dmg: 9, tank: 4, cc: 5, mob: 8 },
  melee: true, range: 2.7, baseAs: 1.0, atk: ['slash1', 'slash2', 'slash3'],
  base: { hp: 3260, mp: 620, ad: 176, armor: 95, mr: 55, ms: 7.2, hpreg: 52, mpreg: 25, critDmg: 2 }, growth: { hp: 218, mp: 60, ad: 13.5, armor: 19, mr: 8, as: 0.02, hpreg: 3.6, mpreg: 1.7 },
  build: ['huntad', 'b_cdr', 'shadowaxe', 'cloudblade', 'piercer', 'lastwill'], spells: ['smite', 'flash'], order: [0, 1, 2],
  passive: { name: '剑意', icon: 'sword', desc: '每次施放技能积蓄 2 柄飞剑（最多 6），普攻时飞剑齐出，每柄造成 32+每级 6+16% 物攻的真实伤害。',
    onCast(s, u) { addBuff(s, u, { id: 'jianyi', dur: 12, max: 6 }, u); addBuff(s, u, { id: 'jianyi', dur: 12, max: 6 }, u); },
    onAttack(s, u, t) { const n = stacksOf(u, 'jianyi'); if (!n || t.kind === 'tower') return; removeBuff(u, 'jianyi'); for (let i = 0; i < n; i++) s.after(0.04 * i, () => t.alive && s.homing(u, t, { vis: 'flysword', speed: 26, spread: (i - n / 2) * 0.6, onHit: () => damage(s, u, t, 32 + 6 * u.level + u.s.ad * 0.16, TRUE, { noProc: true, name: '剑意' }) })); } },
  skills: [
    { name: '御剑术', icon: 'sword', tt: 'dir', range: 9, w: 1.2, cd: L(7, -0.6), cost: 50, cast: 0.15, anim: 'slash2',
      desc: (lv) => `御剑疾飞而出再折返，去回各造成 ${210 + 50 * (lv - 1)}+65% 物攻伤害。`, ai: { use: 'poke', r: 8.5 },
      cast_(s, u, a, lv) { const d = (t) => damage(s, u, t, 210 + 50 * (lv - 1) + u.s.ad * 0.65, PHYS, sk(0, '御剑术')); s.proj(u, { dx: a.dx, dz: a.dz, speed: 25, range: 9, w: 1.2, vis: 'bigsword', pierce: true, onHit: d, onEnd: (p) => { if (u.alive) s.proj(u, { x: p.x, z: p.z, dx: u.x - p.x, dz: u.z - p.z, speed: 28, range: 22, w: 1.2, vis: 'bigsword', pierce: true, returnTo: u, onHit: d }); } }); } },
    { name: '剑影步', icon: 'clone', tt: 'dir', range: 5.8, cd: L(12, -1), cost: 60, cast: 0, anim: 'dash',
      desc: (lv) => `向前瞬移并在原地留下剑影，0.5 秒后剑影旋斩，造成 ${280 + 65 * (lv - 1)}+85% 物攻伤害并减速 40%。`, ai: { use: 'engage', r: 6.5, escape: true },
      cast_(s, u, a, lv) { const x = u.x, z = u.z; s.emit('fx', { k: 'clone', id: u.id, x, z, dir: u.dir }); const hit = (t) => { damage(s, u, t, 280 + 65 * (lv - 1) + u.s.ad * 0.85, PHYS, sk(1, '剑影步')); slow(s, t, 0.4, 1.2, u); }; s.blink(u, a.dx, a.dz, 5.8); s.area(u, { x, z, r: 3, delay: 0.5, vis: 'swordspin', quietWarn: true, onHit: hit }); s.area(u, { x: u.x, z: u.z, r: 2.6, delay: 0.08, vis: 'swordspin', quietWarn: true, onHit: hit }); } },
    { name: '剑阵', icon: 'formation', tt: 'point', range: 8, r: 3.6, cd: L(14, -1), cost: 70, cast: 0.18, anim: 'castUp',
      desc: (lv) => `召下剑阵 2.4 秒，首次命中沉默 0.8 秒，每 0.4 秒造成 ${80 + 20 * (lv - 1)}+20% 物攻伤害。`, ai: { use: 'cc', r: 8 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 3.6, delay: 0.4, dur: 2.4, every: 0.4, vis: 'swordfield', first: (t) => silence(s, t, 0.8, u), onHit: (t) => damage(s, u, t, 80 + 20 * (lv - 1) + u.s.ad * 0.2, PHYS, sk(2, '剑阵')) }); } },
    { name: '万剑诀', icon: 'swords', tt: 'dir', range: 13, w: 4, cd: L(46, -6), cost: 120, cast: 0.3, anim: 'ultloop', ult: true,
      desc: (lv) => `引动万剑，1.6 秒内向前方连续射出 16 柄飞剑，每柄造成 ${145 + 58 * (lv - 1)}+34% 物攻伤害，命中减速。期间免疫控制。`, ai: { use: 'ult', r: 11, min: 1 },
      cast_(s, u, a, lv) { addBuff(s, u, { id: 'wanjian', dur: 1.7, flag: 'unstop', mods: { dr: 0.25 }, vis: 'swordaura' }, u); u.busy = s.time + 1.65; const b = Math.atan2(a.dz, a.dx); for (let i = 0; i < 16; i++) s.after(i * 0.1, () => { if (!u.alive) return; const q = b + s.rng.range(-0.2, 0.2), o = s.rng.range(-2.2, 2.2); s.proj(u, { x: u.x - a.dz * o, z: u.z + a.dx * o, dx: Math.cos(q), dz: Math.sin(q), speed: 30, range: 13, w: 0.95, vis: 'ultsword', pierce: true, onHit: (t) => { damage(s, u, t, 145 + 58 * (lv - 1) + u.s.ad * 0.34, PHYS, sk(3, '万剑诀')); slow(s, t, 0.2, 0.6, u); } }); }); } },
  ],
});

/* ------------------------------------------------ 雷隼 · marksman ------------------------------------------------ */
def({
  id: 'leisun', name: '雷隼', title: '惊霆猎手', role: 'marksman', pos: ['bot'], diff: 3, sex: 'f', color: '#7a8cff', accent: '#fff07a',
  quote: '「雷声未到，胜负已分。」', lore: '驯服雷鸟的边境斥候，机关弩中封存着九天惊霆。',
  style: '叠加过载触发连锁闪电，电磁网限制敌人走位，开大招后正面碾压。', rate: { dmg: 10, tank: 2, cc: 4, mob: 6 },
  melee: false, range: 9.6, baseAs: 1.0, atk: ['shoot'], proj: 'thunderbolt',
  base: { hp: 2990, mp: 570, ad: 180, armor: 86, mr: 50, ms: 6.8, hpreg: 44, mpreg: 22, critDmg: 2 }, growth: { hp: 204, mp: 56, ad: 14.6, armor: 16, mr: 8, as: 0.03, hpreg: 3, mpreg: 1.5 },
  build: ['b_as', 'thunder', 'soulrend', 'infinity', 'piercer', 'bloodfiend'], spells: ['flash', 'purify'], order: [0, 2, 1],
  passive: { name: '过载', icon: 'bolt', desc: '每第 4 次普攻释放连锁闪电，弹射 3 个目标，造成 110+每级 16+42% 物攻的法术伤害。',
    onAttack(s, u, t) { if (t.kind === 'tower') return; u.ovl = (u.ovl || 0) + 1; if (u.ovl >= 4) { u.ovl = 0; chainLightning(s, u, t, 110 + 16 * u.level + u.s.ad * 0.42, 3); } } },
  skills: [
    { name: '穿云雷矢', icon: 'bolt', tt: 'dir', range: 12.5, w: 1.1, cd: L(7, -0.6), cost: 55, cast: 0.25, anim: 'shoot',
      desc: (lv) => `射出贯穿雷矢，造成 ${290 + 75 * (lv - 1)}+115% 物攻伤害，每穿透一人衰减 12%。`, ai: { use: 'poke', r: 12 },
      cast_(s, u, a, lv) { let n = 0; s.proj(u, { dx: a.dx, dz: a.dz, speed: 34, range: 12.5, w: 1.1, vis: 'thunderlance', pierce: true, onHit: (t) => damage(s, u, t, (290 + 75 * (lv - 1) + u.s.ad * 1.15) * Math.max(0.5, 1 - 0.12 * n++), PHYS, sk(0, '穿云雷矢')) }); } },
    { name: '天罗电网', icon: 'net', tt: 'point', range: 9.5, r: 3, cd: L(13, -1), cost: 65, cast: 0.2, anim: 'throw',
      desc: (lv) => `抛出电网，0.6 秒后展开，禁锢敌人 1.1 秒并造成 ${240 + 60 * (lv - 1)}+60% 物攻伤害。`, ai: { use: 'cc', r: 9.5 },
      cast_(s, u, a, lv) { s.area(u, { x: a.x, z: a.z, r: 3, delay: 0.6, vis: 'elecnet', onHit: (t) => { damage(s, u, t, 240 + 60 * (lv - 1) + u.s.ad * 0.6, PHYS, sk(1, '天罗电网')); root(s, t, 1.1, u); } }); } },
    { name: '闪雷步', icon: 'boots', tt: 'dir', range: 5.2, cd: L(10.5, -0.9), cost: 50, cast: 0, anim: 'dash',
      desc: (lv) => `化作电光位移 5.2 距离，4 秒内攻速提高 ${30 + 8 * (lv - 1)}%。`, ai: { use: 'reposition', r: 9.5, escape: true },
      cast_(s, u, a, lv) { s.dash(u, { dx: a.dx, dz: a.dz, dist: 5.2, speed: 30, vis: 'elecdash', end: () => s.resetAttack(u) }); addBuff(s, u, { id: 'shanlei', dur: 4, mods: { as: 0.3 + 0.08 * (lv - 1) } }, u); } },
    { name: '九霄惊霆', icon: 'thunder', tt: 'self', range: 11, cd: L(52, -6), cost: 110, cast: 0.2, anim: 'ult', ult: true,
      desc: (lv) => `6 秒内射程 +1.5、攻击 +${12 + 6 * (lv - 1)}%，每 0.7 秒降下天雷轰击附近敌人，造成 ${170 + 80 * (lv - 1)}+45% 物攻的法术伤害，优先英雄。`, ai: { use: 'ultself', r: 10 },
      cast_(s, u, a, lv) { s.emit('fx', { k: 'thundercall', x: u.x, z: u.z, r: 4 }); addBuff(s, u, { id: 'jingting', dur: 6, mods: { range: 1.5, adPct: 0.12 + 0.06 * (lv - 1) }, vis: 'thunderaura', every: 0.7, tick: (q, h) => { const L2 = q.enemiesIn(h, h.x, h.z, 10.5).filter((e) => q.canSee(h.team, e)); if (!L2.length) return; const t = L2.sort((x, y) => (y.kind === 'hero') - (x.kind === 'hero') || (x.x - h.x) ** 2 + (x.z - h.z) ** 2 - (y.x - h.x) ** 2 - (y.z - h.z) ** 2)[0]; q.emit('fx', { k: 'lightning', x: t.x, z: t.z, r: 1.8 }); for (const e of q.enemiesIn(h, t.x, t.z, 1.8)) damage(q, h, e, 170 + 80 * (lv - 1) + h.s.ad * 0.45, MAG, sk(3, '九霄惊霆')); } }, u); } },
  ],
});

/* ------------------------------------------------ 玄冥 · frost bruiser ------------------------------------------------ */
def({
  id: 'xuanming', name: '玄冥', title: '北境冰皇', role: 'warrior', pos: ['top', 'support'], diff: 3, sex: 'm', color: '#7fd4ff', accent: '#3f6bd8',
  quote: '「寒冬将至，万物臣服。」', lore: '长眠冰渊的帝王，巨镰一挥便唤来永冬。',
  style: '外圈镰刃打出最大伤害，叠满寒骨冻结目标，大招分割战场。', rate: { dmg: 7, tank: 8, cc: 8, mob: 4 },
  melee: true, range: 3.0, baseAs: 0.8, atk: ['slash1', 'slash3'],
  base: { hp: 3480, mp: 580, ad: 178, armor: 122, mr: 66, ms: 6.85, hpreg: 64, mpreg: 23, critDmg: 2 }, growth: { hp: 278, mp: 60, ad: 13, armor: 23, mr: 10, as: 0.015, hpreg: 4.4, mpreg: 1.6 },
  build: ['b_armor', 'frostaxe', 'ominous', 'witchrobe', 'shadowaxe', 'lastwill'], suppBuild: ['aegis', 'b_armor', 'ominous', 'witchrobe', 'frostaxe', 'redlotus'], spells: ['flash', 'stun'], order: [0, 1, 2],
  passive: { name: '寒骨', icon: 'snow', desc: '普攻与技能附加寒气，叠满 4 层冻结目标 0.75 秒，同一目标 6 秒内不再触发。',
    onSkillHit(s, u, t) { this.chill(s, u, t); }, onAttackHit(s, u, t) { this.chill(s, u, t); },
    chill(s, u, t) { if (!t.alive || t.kind === 'tower' || getBuff(t, 'frozencd')) return; const b = addBuff(s, t, { id: 'chillst', dur: 4, max: 4, mods: { msPct: -0.05 } }, u); if (b?.stacks >= 4) { removeBuff(t, 'chillst'); addBuff(s, t, { id: 'frozencd', dur: 6 }, u); addBuff(s, t, { id: 'frozen', dur: 0.75, flag: 'stun', cc: true, ccName: '冻结', vis: 'frozen' }, u); s.emit('fx', { k: 'icebloom', x: t.x, z: t.z, r: 1.6 }); } } },
  skills: [
    { name: '霜镰回旋', icon: 'scythe', tt: 'self', range: 4.6, r: 4.6, cd: L(7, -0.6), cost: 50, cast: 0.3, anim: 'spin',
      desc: (lv) => `挥动巨镰横扫周围，造成 ${260 + 65 * (lv - 1)}+80% 物攻伤害；外圈伤害提高 40%，每命中一名英雄回复 6% 最大生命。`, ai: { use: 'poke', r: 4.3 },
      cast_(s, u, a, lv) { s.area(u, { x: u.x, z: u.z, r: 4.6, delay: 0.02, vis: 'frostspin', quietWarn: true, onHit: (t) => { const far = Math.hypot(t.x - u.x, t.z - u.z) > 2.6; damage(s, u, t, (260 + 65 * (lv - 1) + u.s.ad * 0.8) * (far ? 1.4 : 1), PHYS, sk(0, '霜镰回旋')); if (t.kind === 'hero') heal(s, u, u, u.maxHp * 0.06); } }); } },
    { name: '冰棘', icon: 'icespike', tt: 'dir', range: 9, w: 1.6, cd: L(10, -0.8), cost: 60, cast: 0.25, anim: 'smash',
      desc: (lv) => `冰棘沿直线破土而出，造成 ${250 + 60 * (lv - 1)}+65% 物攻伤害，击飞 0.5 秒并减速 40%。`, ai: { use: 'cc', r: 8.5 },
      cast_(s, u, a, lv) { const hit = new Set(); for (let i = 0; i < 6; i++) s.area(u, { x: u.x + a.dx * (1.6 + i * 1.45), z: u.z + a.dz * (1.6 + i * 1.45), r: 1.6, delay: 0.03 + i * 0.055, vis: 'icespike', quietWarn: true, onHit: (t) => { if (hit.has(t.id)) return; hit.add(t.id); damage(s, u, t, 250 + 60 * (lv - 1) + u.s.ad * 0.65, PHYS, sk(1, '冰棘')); knockup(s, t, 0.5, u); slow(s, t, 0.4, 1.8, u); } }); } },
    { name: '玄冰甲', icon: 'icearmor', tt: 'self', range: 4, cd: L(13, -1), cost: 60, cast: 0, anim: 'block',
      desc: (lv) => `披上玄冰 3 秒，双抗 +${80 + 35 * (lv - 1)}、加速 20%，期间普攻你的敌人被减速并受到反伤。`, ai: { use: 'peel', r: 5, escape: true },
      cast_(s, u, a, lv) { addBuff(s, u, { id: 'xbjia', dur: 3, lv, mods: { armor: 80 + 35 * (lv - 1), mr: 80 + 35 * (lv - 1), msPct: 0.2 }, vis: 'icearmor' }, u); shield(s, u, u, 250 + 80 * (lv - 1) + u.maxHp * 0.06, 3, 'shield', 'ice'); } },
    { name: '永冬领域', icon: 'blizzard', tt: 'self', range: 6.5, r: 6.5, cd: L(54, -6), cost: 120, cast: 0.35, anim: 'ult', ult: true,
      desc: (lv) => `展开随身暴风雪 4 秒，每 0.5 秒造成 ${95 + 45 * (lv - 1)}+20% 物攻+1% 最大生命的法术伤害并减速，结束时冻结范围内敌人 1.1 秒。`, ai: { use: 'ult', r: 6.2, min: 2 },
      cast_(s, u, a, lv) { s.area(u, { follow: u, r: 6.5, delay: 0.1, dur: 4, every: 0.5, vis: 'blizzard', onHit: (t) => { damage(s, u, t, 95 + 45 * (lv - 1) + u.s.ad * 0.2 + u.maxHp * 0.01, MAG, { name: '永冬领域' }); slow(s, t, 0.28, 0.7, u); }, end: (z) => { if (!u.alive) return; s.emit('fx', { k: 'icebloom', x: u.x, z: u.z, r: 6.5 }); for (const t of s.enemiesIn(u, u.x, u.z, 6.5)) { damage(s, u, t, 200 + 80 * (lv - 1), MAG, sk(3, '永冬领域')); addBuff(s, t, { id: 'frozen', dur: 1.1, flag: 'stun', cc: true, ccName: '冻结', vis: 'frozen' }, u); } } }); } },
  ],
  onHurtBasic(s, u, src) { const b = getBuff(u, 'xbjia'); if (b && src.alive && src.kind !== 'tower') { slow(s, src, 0.2, 1, u, 'xbslow'); damage(s, u, src, 40 + 18 * b.lv, MAG, { noProc: true, name: '玄冰甲' }); } },
});

export const HERO_LIST = Object.values(HEROES);
export const maxSkillLevel = (slot) => (slot === 3 ? 3 : 4);

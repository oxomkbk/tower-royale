/** Match rules and global balance numbers. */
export const TICK = 1 / 30;
export const RULES = {
  waveStart: 12, waveEvery: 28, superFrom: 600,
  jungleStart: 22, riverStart: 45, dragonStart: 150, overlordStart: 450,
  goldStart: 600, goldPerSec: 3.1, xpPerSec: 2.6,
  killGold: 230, killGoldPerLevel: 14, assistShare: 0.55, shutdownPerStreak: 60, firstBlood: 120,
  towerGold: { 1: 150, 2: 190, 3: 220 }, shareRadius: 15,
  respawnBase: 6, respawnPerLevel: 1.55, respawnPerMinute: 0.9, respawnMax: 48,
  towerProtect: 0.28, plating: 240, // damage factor on a tower without friendly minions nearby
};
/** Experience required to go from level i+1 to i+2. */
export const XP = [150, 250, 360, 450, 540, 640, 750, 870, 1000, 1140, 1290, 1450, 1620, 1800];
export const MODES = {
  classic: { key: 'classic', name: '经典对战', desc: '三路五塔，摧毁敌方水晶。约 12 分钟', gold: 1, xp: 1, wave: 1, respawn: 1, startGold: 600, startLevel: 1, speed: 1, jungle: true },
  quick: { key: 'quick', name: '极速对战', desc: '经济经验加速，复活更快。约 9 分钟', gold: 2.1, xp: 2.2, wave: 0.72, respawn: 0.55, startGold: 1500, startLevel: 3, speed: 1, jungle: true, towerHp: 0.66, bossEarly: 0.5 },
  training: { key: 'training', name: '训练营', desc: '重置冷却、调整等级、生成木桩，自由练习', gold: 1, xp: 1, wave: 1, respawn: 0.3, startGold: 3000, startLevel: 1, speed: 1, jungle: true, training: true, bossEarly: 0.15 },
  spectate: { key: 'spectate', name: '观战模式', desc: '观看一场十名 AI 英雄的对决，可变速', gold: 1.25, xp: 1.25, wave: 0.9, respawn: 0.9, startGold: 800, startLevel: 1, speed: 1, jungle: true },
  custom: { key: 'custom', name: '自定义对战', desc: '自由配置阵容、难度、经济与规则', gold: 1, xp: 1, wave: 1, respawn: 1, startGold: 600, startLevel: 1, speed: 1, jungle: true },
};
/**
 * AI difficulty only touches decisions: reaction, aim, dodging, coordination. Never statistics.
 * react: seconds between decisions / aim: position error / dodge: chance to sidestep / combo: ability readiness
 */
export const DIFFICULTY = {
  novice: { key: 'novice', name: '新手', react: 0.85, aim: 2.6, dodge: 0, combo: 0.3, lasthit: 0.25, caution: 0.55, coord: 0.15, spells: 0.2, kite: 0 },
  normal: { key: 'normal', name: '普通', react: 0.5, aim: 1.5, dodge: 0.12, combo: 0.55, lasthit: 0.5, caution: 0.75, coord: 0.45, spells: 0.5, kite: 0.4 },
  hard: { key: 'hard', name: '困难', react: 0.32, aim: 0.8, dodge: 0.35, combo: 0.8, lasthit: 0.75, caution: 0.9, coord: 0.75, spells: 0.8, kite: 0.75 },
  master: { key: 'master', name: '大师', react: 0.2, aim: 0.35, dodge: 0.6, combo: 0.95, lasthit: 0.9, caution: 1, coord: 0.95, spells: 1, kite: 1 },
  legend: { key: 'legend', name: '传奇', react: 0.12, aim: 0.12, dodge: 0.82, combo: 1, lasthit: 1, caution: 1.05, coord: 1, spells: 1, kite: 1 },
};
/** Battle spells bound to D / F. */
export const SPELLS = {
  flash: { key: 'flash', name: '闪现', cd: 110, desc: '向指定方向瞬移 6 距离。', target: 'dir', range: 6, color: '#ffe27a' },
  heal: { key: 'heal', name: '治疗术', cd: 95, desc: '回复自身与附近友军 15% 最大生命，并加速 15%。', target: 'self', range: 7, color: '#7dffb0' },
  haste: { key: 'haste', name: '疾跑', cd: 80, desc: '8 秒内移动速度提高 30%。', target: 'self', color: '#8fd8ff' },
  execute: { key: 'execute', name: '斩杀', cd: 80, desc: '对附近生命最低的敌方英雄造成其已损生命 16% 的真实伤害。', target: 'self', range: 6.5, color: '#ff7a6b' },
  stun: { key: 'stun', name: '晕眩', cd: 85, desc: '眩晕身边敌人 0.9 秒并减速。', target: 'self', range: 4.6, color: '#c9a3ff' },
  purify: { key: 'purify', name: '净化', cd: 110, desc: '解除所有控制，1.5 秒内免疫控制。', target: 'self', color: '#fff6c9' },
  smite: { key: 'smite', name: '惩击', cd: 32, desc: '对附近的野怪或小兵造成大量真实伤害。', target: 'self', range: 6.5, color: '#ffb15c' },
};
export const SPELL_KEYS = Object.keys(SPELLS);
export const ROLES = { tank: '坦克', warrior: '战士', assassin: '刺客', mage: '法师', marksman: '射手', support: '辅助' };
export const POSITIONS = { top: '对抗路', jungle: '打野', mid: '中路', bot: '发育路', support: '游走' };

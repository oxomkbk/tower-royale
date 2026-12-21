/** Neutral creatures. Stats scale per minute with `grow`. */
export const MONSTERS = {
  azure: { name: '苍玉守卫', hp: 4600, ad: 150, armor: 90, mr: 60, as: 0.6, range: 2.6, ms: 5.2, r: 1.25, gold: 92, xp: 210, respawn: 75, scale: 1.55, model: 'golemAzure', buff: 'azureBuff', skill: 'slam', vis: 'stone' },
  ember: { name: '赤焰守卫', hp: 4600, ad: 160, armor: 90, mr: 60, as: 0.6, range: 2.6, ms: 5.2, r: 1.25, gold: 92, xp: 210, respawn: 75, scale: 1.55, model: 'golemEmber', buff: 'emberBuff', skill: 'slam', vis: 'fire' },
  wolf: { name: '灵月狼', hp: 1350, ad: 72, armor: 40, mr: 30, as: 0.85, range: 1.8, ms: 6.4, r: 0.7, gold: 26, xp: 56, respawn: 60, count: 3, scale: 1.1, model: 'wolf' },
  golem: { name: '古岩石魔', hp: 2450, ad: 96, armor: 120, mr: 40, as: 0.55, range: 2.2, ms: 4.8, r: 0.95, gold: 44, xp: 92, respawn: 60, count: 2, scale: 1.1, model: 'golemStone' },
  bird: { name: '玄羽灵禽', hp: 1150, ad: 66, armor: 25, mr: 50, as: 0.9, range: 5.5, ms: 6.2, r: 0.6, gold: 25, xp: 52, respawn: 60, count: 3, scale: 1, model: 'bird', proj: 'windbolt' },
  fire: { name: '离火之精', hp: 1200, ad: 70, armor: 25, mr: 50, as: 0.8, range: 5, ms: 5.6, r: 0.6, gold: 25, xp: 52, respawn: 60, count: 3, scale: 1, model: 'fire', proj: 'firebolt' },
  sprite: { name: '河川灵兽', hp: 2500, ad: 70, armor: 60, mr: 60, as: 0.6, range: 4.5, ms: 5.6, r: 0.9, gold: 72, xp: 120, respawn: 70, scale: 1.15, model: 'water', buff: 'riverBuff', proj: 'waterbolt' },
  dragon: { name: '苍穹神龙', hp: 15500, ad: 360, armor: 160, mr: 120, as: 0.5, range: 6.5, ms: 0, r: 3.1, gold: 130, xp: 260, respawn: 180, scale: 1, model: 'dragon', epic: true, skill: 'dragon', team: 'dragonBuff' },
  overlord: { name: '远古主宰', hp: 24000, ad: 480, armor: 200, mr: 150, as: 0.45, range: 4.6, ms: 0, r: 3.0, gold: 160, xp: 320, respawn: 240, scale: 1, model: 'overlord', epic: true, skill: 'overlord', team: 'overlordBuff' },
};
export const MONSTER_BUFFS = {
  azureBuff: { id: 'azureBuff', name: '苍玉之佑', dur: 80, mods: { cdr: 0.1, mpreg: 70 }, vis: 'azureBuff', desc: '冷却缩减 +10%，大幅回复法力' },
  emberBuff: { id: 'emberBuff', name: '赤焰之怒', dur: 80, mods: { dmgPct: 0.06 }, vis: 'emberBuff', desc: '伤害 +6%，普攻灼烧并减速目标' },
  riverBuff: { id: 'riverBuff', name: '河川之灵', dur: 45, mods: { msPct: 0.06, hpreg: 60 }, desc: '移速 +6%，持续回血' },
  dragonBuff: { id: 'dragonBuff', name: '神龙祝福', dur: 120, mods: { adPct: 0.1, apPct: 0.1, dmgPct: 0.05 }, vis: 'dragonBuff', desc: '双攻 +10%，伤害 +5%' },
  overlordBuff: { id: 'overlordBuff', name: '主宰之力', dur: 110, mods: { hpreg: 160, mpreg: 60, dr: 0.06 }, vis: 'overlordBuff', desc: '持续恢复，减伤 6%，三路出现主宰先锋' },
};
export const MINIONS = {
  melee: { name: '近战兵', hp: 1150, ad: 62, armor: 40, mr: 0, as: 0.8, range: 1.5, ms: 4.5, r: 0.55, gold: 44, xp: 66, grow: 115, growAd: 5 },
  ranged: { name: '法术兵', hp: 720, ad: 88, armor: 0, mr: 30, as: 0.7, range: 6.6, ms: 4.5, r: 0.5, gold: 36, xp: 56, grow: 70, growAd: 7, proj: 1 },
  siege: { name: '攻城车', hp: 1900, ad: 150, armor: 80, mr: 40, as: 0.5, range: 7.6, ms: 4.5, r: 0.85, gold: 78, xp: 96, grow: 190, growAd: 11, proj: 1 },
  super: { name: '主宰先锋', hp: 3600, ad: 230, armor: 140, mr: 100, as: 0.75, range: 2.2, ms: 4.7, r: 1.05, gold: 90, xp: 110, grow: 280, growAd: 16 },
};

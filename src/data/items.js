/**
 * Equipment. `stats` are flat additions (percent values use fractions), `from` lists build components,
 * `uniq` names a passive implemented in sim/combat.js (ITEM_PASSIVES).
 */
const I = {};
const add = (id, name, cat, cost, stats, desc = '', from = [], uniq = null) => { I[id] = { id, name, cat, cost, stats, desc, from, uniq, tier: from.length ? (from.some((f) => I[f]?.from.length) || cost > 1500 ? 3 : 2) : 1 }; };
// --- components
add('iron', '铁剑', 'ad', 250, { ad: 22 });
add('gloves', '搏击拳套', 'ad', 320, { crit: 0.08 });
add('dagger', '疾风匕', 'as', 290, { as: 0.1 });
add('fang', '吸血之牙', 'ad', 410, { lifesteal: 0.08 });
add('tome', '咒术典籍', 'ap', 300, { ap: 42 });
add('sapphire', '灵石', 'ap', 220, { mp: 300, mpreg: 6 });
add('ring', '蓝玉戒', 'cdr', 360, { cdr: 0.05, mpreg: 5 });
add('cloth', '布甲', 'armor', 230, { armor: 90 });
add('cloak', '抗魔披风', 'mr', 230, { mr: 90 });
add('ruby', '赤玉', 'hp', 300, { hp: 320 });
add('boots', '神行靴', 'ms', 250, { ms: 0.35 });
add('knife', '狩猎刃', 'jungle', 260, { jungle: 0.3 }, '对野怪伤害提高 30%，击杀野怪额外获得 20% 经验。');
add('jade', '灵玉佩', 'support', 280, { hp: 150, mpreg: 6 }, '每 10 秒为你与经济最低的队友提供 18 金币。', [], 'patron');
// --- mid
add('storm', '风暴巨剑', 'ad', 900, { ad: 78 }, '', ['iron', 'iron']);
add('warblade', '日冕', 'ad', 800, { ad: 40, hp: 320 }, '攻击使目标减速 15%。', ['iron', 'ruby'], 'chill');
add('sickle', '冷锋', 'ad', 820, { ad: 45, cdr: 0.08 }, '', ['iron', 'ring']);
add('twin', '电光匕', 'as', 800, { as: 0.22, crit: 0.08 }, '', ['dagger', 'gloves']);
add('wand', '大棒', 'ap', 820, { ap: 125 }, '', ['tome', 'tome']);
add('codex', '圣者法典', 'ap', 860, { ap: 70, cdr: 0.08 }, '', ['tome', 'ring']);
add('mail', '守护者之铠', 'armor', 780, { armor: 210 }, '', ['cloth', 'cloth']);
add('veil', '魔女斗篷', 'mr', 800, { mr: 180, hp: 220 }, '', ['cloak', 'ruby']);
add('belt', '力量腰带', 'hp', 850, { hp: 900 }, '', ['ruby', 'ruby']);
add('stalker', '巡守利斧', 'jungle', 820, { jungle: 0.35, ad: 38, ms: 0.15 }, '对野怪伤害提高 35%，击杀野怪额外获得 25% 经验。', ['knife', 'iron']);
// --- boots
add('b_as', '急速战靴', 'ms', 700, { ms: 0.75, as: 0.25 }, '', ['boots', 'dagger']);
add('b_pen', '秘法之靴', 'ms', 700, { ms: 0.75, mpen: 85 }, '', ['boots', 'sapphire']);
add('b_armor', '影忍之足', 'ms', 700, { ms: 0.75, armor: 110 }, '受到的普攻伤害减少 12%。', ['boots', 'cloth'], 'guard');
add('b_mr', '抵抗之靴', 'ms', 700, { ms: 0.75, mr: 110 }, '受到的控制时间减少 30%。', ['boots', 'cloak'], 'tenacity');
add('b_cdr', '冷静之靴', 'ms', 700, { ms: 0.75, cdr: 0.15 }, '', ['boots', 'ring']);
// --- completed: physical
add('cloudblade', '裂云长锋', 'ad', 2090, { ad: 125, cdr: 0.1, apen: 60 }, '技能命中后，2 秒内下一次普攻附加 60% 物理攻击伤害。', ['storm', 'sickle'], 'spellblade');
add('infinity', '无尽天刃', 'ad', 2140, { ad: 115, crit: 0.22, critDmg: 0.4 }, '暴击伤害提高 40%。', ['storm', 'gloves']);
add('worldbreaker', '破军', 'ad', 2950, { ad: 190 }, '对生命低于 50% 的目标伤害提高 25%。', ['storm', 'storm'], 'executioner');
add('piercer', '碎星锤', 'ad', 2100, { ad: 80, cdr: 0.1, apenPct: 0.4 }, '无视目标 40% 物理防御。', ['storm', 'sickle']);
add('bloodfiend', '泣血之刃', 'ad', 1780, { ad: 90, lifesteal: 0.24 }, '', ['storm', 'fang']);
add('tempest', '影刃流光', 'as', 2050, { as: 0.35, crit: 0.22, ms: 0.35 }, '暴击后 2 秒内攻击速度提高 25%。', ['twin', 'dagger'], 'frenzy');
add('thunder', '逐雷战弓', 'as', 1960, { as: 0.4, crit: 0.15 }, '每第 4 次普攻释放连锁闪电，造成 160+30% 物攻的法术伤害。', ['twin', 'dagger'], 'chain');
add('soulrend', '末世灵剑', 'as', 2160, { ad: 60, as: 0.3, lifesteal: 0.1 }, '普攻附加目标当前生命 7% 的物理伤害。', ['storm', 'dagger', 'fang'], 'percent');
add('frostaxe', '玄冰战斧', 'ad', 2100, { ad: 85, hp: 900, cdr: 0.1 }, '造成伤害时叠加破甲，每层降低 5% 双抗，最多 5 层。', ['warblade', 'sickle'], 'sunder');
add('shadowaxe', '暗影战斧', 'ad', 2090, { ad: 95, hp: 500, cdr: 0.15, apen: 110 }, '', ['warblade', 'sickle']);
// --- completed: magic
add('staroracle', '博学星冠', 'ap', 2300, { ap: 260, apPct: 0.25 }, '法术攻击提高 25%。', ['wand', 'wand']);
add('echo', '回响之杖', 'ap', 2100, { ap: 230, ms: 0.3 }, '技能命中触发回响，造成 60+50% 法强的范围伤害，冷却 5 秒。', ['wand', 'codex'], 'echo');
add('voidstaff', '虚空权杖', 'ap', 2110, { ap: 170, hp: 450, mpenPct: 0.42 }, '无视目标 42% 法术防御。', ['wand', 'ruby']);
add('frostscepter', '凝冰法杖', 'ap', 2020, { ap: 140, hp: 1000 }, '技能命中减速目标 22%，持续 1.5 秒。', ['wand', 'belt'], 'rylai');
add('torment', '痛苦面具', 'ap', 2040, { ap: 130, hp: 500, cdr: 0.08, mpen: 75 }, '技能命中后 2 秒内灼烧目标 7% 当前生命。', ['codex', 'ruby'], 'burn');
add('moonbook', '贤者真言', 'ap', 2990, { ap: 330, hp: 900 }, '', ['wand', 'wand', 'ruby']);
add('holygrail', '圣杯', 'ap', 1930, { ap: 150, cdr: 0.2, mpreg: 22 }, '', ['codex', 'sapphire']);
// --- completed: defence
add('thorns', '反伤刺甲', 'armor', 1840, { armor: 380, ad: 35 }, '受到普攻时反弹 15% 伤害（法术）。', ['mail', 'iron'], 'thorns');
add('ominous', '不祥征兆', 'armor', 2180, { armor: 270, hp: 1200 }, '受到普攻时，降低攻击者 25% 攻速与 10% 移速。', ['mail', 'belt'], 'omen');
add('redlotus', '红莲斗篷', 'hp', 1830, { armor: 220, hp: 1000 }, '每秒灼烧周围敌人 2% 最大生命（法术）。', ['belt', 'cloth'], 'sunfire');
add('witchrobe', '魔女法衣', 'mr', 2080, { mr: 360, hp: 1000 }, '脱战 5 秒后获得可吸收 900 法术伤害的护盾。', ['veil', 'ruby'], 'mshield');
add('giantsoul', '霸者重装', 'hp', 2070, { hp: 2000, hpreg: 60 }, '脱战后每秒回复 2.5% 最大生命。', ['belt', 'ruby'], 'regen');
add('lastwill', '贤者庇护', 'hp', 2080, { armor: 140, mr: 140 }, '受到致命伤害时复活并回复 30% 生命，冷却 100 秒。', ['cloth', 'cloak', 'ruby'], 'revive');
add('bastion', '极寒风暴', 'armor', 2100, { armor: 360, cdr: 0.2, mp: 500 }, '单次受到超过 10% 生命的伤害时，释放寒冰冲击减速周围敌人。', ['mail', 'ring'], 'nova');
// --- completed: jungle & support
add('huntad', '追猎之锋', 'jungle', 2000, { jungle: 0.45, ad: 100, cdr: 0.1, ms: 0.2, apen: 50 }, '对野怪伤害提高 45%，击杀野怪额外获得 30% 经验。', ['stalker', 'sickle']);
add('huntas', '贪婪噬咬', 'jungle', 2000, { jungle: 0.45, ad: 60, as: 0.35, lifesteal: 0.08 }, '对野怪伤害提高 45%，击杀野怪额外获得 30% 经验。', ['stalker', 'twin']);
add('aegis', '极影军团', 'support', 1700, { hp: 900, cdr: 0.12, mpreg: 12 }, '为周围友军提供光环：+60 物攻、+80 法强、+10% 攻速。', ['jade', 'belt'], 'banner');
add('sanct', '救赎之翼', 'support', 1750, { hp: 1000, armor: 120, cdr: 0.1, healPow: 0.2 }, '治疗与护盾效果提高 20%；附近友军低血量时自动获得护盾，冷却 45 秒。', ['jade', 'cloth', 'ruby'], 'savior');
add('galewing', '奔狼纹章', 'support', 1680, { hp: 700, mr: 150, cdr: 0.1 }, '周围友军移动速度提高 7%。', ['jade', 'cloak', 'ruby'], 'wolfaura');

export const ITEMS = I;
export const ITEM_LIST = Object.values(I);
export const ITEM_CATS = { ad: '物理攻击', as: '攻击速度', ap: '法术攻击', armor: '物理防御', mr: '法术防御', hp: '生命', ms: '移动', cdr: '冷却', jungle: '打野', support: '游走' };
export const STAT_NAMES = {
  hp: '最大生命', mp: '最大法力', ad: '物理攻击', ap: '法术攻击', armor: '物理防御', mr: '法术防御', as: '攻击速度', ms: '移动速度', crit: '暴击率', critDmg: '暴击效果',
  cdr: '冷却缩减', lifesteal: '物理吸血', hpreg: '每5秒回血', mpreg: '每5秒回蓝', apen: '物理穿透', mpen: '法术穿透', apenPct: '物理穿透', mpenPct: '法术穿透', apPct: '法攻加成', jungle: '打野伤害', healPow: '治疗强度',
};
const PCT = new Set(['as', 'crit', 'critDmg', 'cdr', 'lifesteal', 'apenPct', 'mpenPct', 'apPct', 'jungle', 'healPow']);
export const fmtStat = (k, v) => `+${PCT.has(k) ? Math.round(v * 100) + '%' : k === 'ms' ? Math.round(v * 50) : Math.round(v)} ${STAT_NAMES[k] || k}`;

/** Price of an item given the owned inventory ids; returns {cost, uses} where uses are inventory slots consumed. */
export function quote(id, inv) {
  const used = []; const left = inv.map((v, i) => [v, i]).filter(([v]) => v);
  const walk = (k, root) => {
    if (!root) { const f = left.findIndex(([v]) => v === k); if (f >= 0) { used.push(left[f][1]); left.splice(f, 1); return I[k].cost; } }
    return I[k].from.reduce((s, c) => s + walk(c, false), 0);
  };
  const credit = walk(id, true);
  return { cost: Math.max(0, I[id].cost - credit), uses: used };
}
/** Next affordable step towards `id`. */
export function nextStep(id, inv, gold) {
  const q = quote(id, inv); if (q.cost <= gold) return id;
  let best = null; const own = [...inv];
  const walk = (k) => { for (const c of I[k].from) { const f = own.indexOf(c); if (f >= 0) { own[f] = null; continue; } const s = quote(c, inv).cost; if (s <= gold && (!best || I[c].cost > I[best].cost)) best = c; walk(c); } };
  walk(id); return best;
}

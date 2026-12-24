/** User preferences: persisted locally, observable. */
export const PRESETS = {
  smooth: { name: '极致流畅', desc: '最低负载，适合集成显卡', res: 0.7, aa: 0, shadow: 1, ao: false, bloom: true, grass: 0.25, particles: 0.45, water: 0, env: 0, char: 1, dyn: false },
  smart: { name: '智能超清', desc: '按实测帧时间自动调节', res: 1, aa: 4, shadow: 2, ao: false, bloom: true, grass: 0.8, particles: 0.9, water: 1, env: 1, char: 2, dyn: true },
  uhd: { name: '超清画质', desc: '清晰与流畅平衡', res: 1.25, aa: 4, shadow: 2, ao: false, bloom: true, grass: 1, particles: 1, water: 1, env: 1, char: 2, dyn: false },
  extreme: { name: '极致画质', desc: '环境光遮蔽与高精度阴影', res: 1.3, aa: 4, shadow: 3, ao: true, bloom: true, grass: 1, particles: 1.2, water: 2, env: 2, char: 2, dyn: false },
  cinema: { name: '电影级画质', desc: '原生分辨率与全部效果，适合观战和强力显卡', res: 2, aa: 4, shadow: 3, ao: true, bloom: true, grass: 1, particles: 1.5, water: 2, env: 2, char: 2, dyn: false },
};
export const KEYS = {
  classic: { skill0: 'KeyQ', skill1: 'KeyW', skill2: 'KeyE', skill3: 'KeyR', spell0: 'KeyD', spell1: 'KeyF', recall: 'KeyB', focus: 'Space', board: 'Tab', lock: 'F1', shop: 'KeyP', quickbuy: 'KeyG', amove: 'KeyA', stop: 'KeyS', aa: 'KeyX', inspect: 'KeyV', sigAttack: 'Digit1', sigRetreat: 'Digit2', sigHelp: 'Digit3', sigGather: 'Digit4' },
  action: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', skill0: 'KeyQ', skill1: 'KeyE', skill2: 'KeyF', skill3: 'KeyR', spell0: 'KeyZ', spell1: 'KeyC', recall: 'KeyB', focus: 'Space', board: 'Tab', lock: 'F1', shop: 'KeyP', quickbuy: 'KeyG', aa: 'KeyX', inspect: 'KeyV', sigAttack: 'Digit1', sigRetreat: 'Digit2', sigHelp: 'Digit3', sigGather: 'Digit4' },
};
export const KEY_NAMES = { up: '向上移动', down: '向下移动', left: '向左移动', right: '向右移动', skill0: '一技能', skill1: '二技能', skill2: '三技能', skill3: '大招', spell0: '召唤师技能 1', spell1: '召唤师技能 2', recall: '回城', focus: '镜头回到英雄', board: '计分板（按住）', lock: '锁定镜头', shop: '商店', quickbuy: '快捷购买', amove: '攻击移动', stop: '停止', aa: '普通攻击', inspect: '第三人称观察（按住）', sigAttack: '信号：进攻', sigRetreat: '信号：撤退', sigHelp: '信号：请求支援', sigGather: '信号：集合' };
const DEF = { preset: 'smart', gfx: { ...PRESETS.smart }, fps: 0, theme: 'aurora', exposure: 1, scheme: 'ontouchstart' in globalThis && matchMedia('(pointer: coarse)').matches ? 'mobile' : 'classic', keys: structuredClone(KEYS), cast: 'release', zoom: 1, shake: true, flash: true, edge: true, locked: true, camSpeed: 1, dmgNum: true, names: true, diag: false, vol: { master: 0.8, music: 0.55, sfx: 0.8, env: 0.5, voice: 0.9, hero: 0.82 }, mute: false, voice: true, autoBuy: true, autoSkill: true, aimAssist: true, last: { hero: 'lingxiao', skin: 0, mode: 'classic', diff: 'normal' } };
const KEY = 'canglan.settings.v2', subs = new Set(); let S; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); S = { ...structuredClone(DEF), ...o, gfx: { ...DEF.gfx, ...o.gfx }, vol: { ...DEF.vol, ...o.vol }, last: { ...DEF.last, ...o.last }, keys: { classic: { ...KEYS.classic, ...o.keys?.classic }, action: { ...KEYS.action, ...o.keys?.action } } }; } catch { S = structuredClone(DEF); }
export const settings = S;
export function save(changed) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } for (const f of subs) f(changed); }
export const onSettings = (f) => (subs.add(f), () => subs.delete(f));
export function setPreset(k) { S.preset = k; S.gfx = { ...PRESETS[k] }; save('gfx'); }
export function resetKeys() { S.keys = structuredClone(KEYS); save('keys'); }
export const keyLabel = (c) => !c ? '—' : c.replace(/^Key|^Digit/, '').replace('Space', '空格').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt').replace('Mouse0', '左键').replace('Mouse2', '右键').replace('Escape', 'Esc');
/** Career record, built only from matches actually played on this device. */
const RK = 'canglan.records.v1'; export function records() { try { return JSON.parse(localStorage.getItem(RK) || '[]'); } catch { return []; } } export function addRecord(r) { const L = records(); L.unshift(r); try { localStorage.setItem(RK, JSON.stringify(L.slice(0, 40))); } catch { /* ignore */ } }

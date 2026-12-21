/** Builds complete line-ups. Every slot that is not the local player is openly an AI. */
import { HEROES } from '../data/heroes.js';
import { POSITIONS } from '../data/rules.js';
const POS = Object.keys(POSITIONS), IDS = Object.keys(HEROES), shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** fixed: [{team, pos, hero?}] ; returns teams[2][5] of {hero,pos}. Ten unique heroes whenever possible, matched to the lanes they can play. */
export function draft(fixed = []) {
  const slots = [0, 1].flatMap((team) => POS.map((pos) => ({ team, pos, hero: fixed.find((f) => f.team === team && f.pos === pos)?.hero || null }))); const used = new Set(slots.map((s) => s.hero).filter(Boolean)), open = slots.filter((s) => !s.hero); let best = null, bs = -1;
  for (let t = 0; t < 300 && bs < open.length; t++) { const pool = shuffle(IDS.filter((i) => !used.has(i))), pick = new Map(); let sc = 0; for (const s of shuffle([...open])) { let i = pool.findIndex((h) => HEROES[h].pos.includes(s.pos)); if (i >= 0) sc++; else i = 0; pick.set(s, pool.length ? pool.splice(i, 1)[0] : IDS[(Math.random() * IDS.length) | 0]); } if (sc > bs) { bs = sc; best = pick; } }
  for (const s of open) s.hero = best.get(s); return [0, 1].map((t) => slots.filter((s) => s.team === t).map(({ hero, pos }) => ({ hero, pos, skin: (Math.random() * 3) | 0 })));
}
export { POS, IDS };

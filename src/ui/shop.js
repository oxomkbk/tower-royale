import { el, add, btn, set } from './dom.js';
import { ITEMS, ITEM_LIST, ITEM_CATS, fmtStat, quote } from '../data/items.js';
import { itemIcon, ui } from './icons.js';
export const itemHtml = (id) => { const i = ITEMS[id]; return `<b class="gold">${i.name}</b> · ${i.cost} 金币<br>${Object.entries(i.stats).map(([k, v]) => fmtStat(k, v)).join('<br>')}${i.desc ? `<br><span class="dim">${i.desc}</span>` : ''}`; };
const bg = (id) => `style='background-image:${itemIcon(id)}'`;
const categories = { rec:'i_crown', ad:'i_sword', as:'i_bow', ap:'i_staff', armor:'i_armor', mr:'i_cloak', hp:'i_heart', ms:'i_boot', cdr:'i_gem', jungle:'i_claw', support:'i_banner' };

export class Shop {
  constructor(hud) {
    this.h = hud;
    this.u = hud.m.me;
    this.cat = 'rec';
    const r = this.root = el('div', 'shop panel pe', '', {role:'dialog', 'aria-label':'装备商店'});
    hud.root.append(r);
    const hd = el('header', '', `<i class="ico" style='background-image:${ui('shop')}'></i><h3 class="gold">装备商店</h3>`);
    this.g = el('b', 'num');
    this.auto = btn('', 'b1 sm', () => hud.toggleAutoBuy());
    add(hd, this.g, el('span', 'sp'), this.auto, btn('×', 'x', () => this.toggle(false), '关闭商店'));
    this.cats = el('div', 'cats');
    for (const [k, n] of [['rec', '推荐出装'], ...Object.entries(ITEM_CATS)]) {
      const b = btn(`<i class="ico" style='background-image:${ui(categories[k])}'></i>${n}`, '', () => {
        if (this.cat === k) return;
        this.cat = k;
        this.draw(true);
      });
      b.k = k;
      this.cats.append(b);
    }
    this.its = el('div', 'its scroll');
    this.det = el('div', 'sdet scroll');
    this.ft = el('footer');
    add(r, hd, this.cats, this.its, this.det, this.ft);
  }
  tipHtml(id) { return itemHtml(id); }
  toggle(on = !this.on, slot) {
    this.on = on;
    this.root.classList.toggle('on', on);
    this.h.app.audio?.ui('open');
    if (!on) return;
    if (slot !== undefined && this.u.items[slot]) { this.sel = this.u.items[slot]; this.slot = slot; }
    else this.slot = undefined;
    this.sel ??= this.h.next()[1] || this.u.build[0];
    this.draw();
  }
  // Reprice existing nodes. Replacing the grid during a click lost focus, scroll and double-clicks.
  refresh() {
    if (!this.on) return;
    if (this.dirty || this.inventory !== this.u.items.join(',')) return this.draw();
    const u = this.u;
    set(this.g, 'text', Math.floor(u.goldNow) + ' 金币');
    set(this.auto, 'text', u.autoBuy ? '自动购买 · 开' : '自动购买 · 关');
    set(this.auto, '.on', u.autoBuy);
    for (const b of this.its.children) set(b, '.cant', b.price > u.goldNow);
    if (!this.buyBtn) return;
    const missing = Math.max(0, Math.ceil(this.price - u.goldNow));
    this.buyBtn.disabled = missing > 0;
    set(this.buyBtn, 'text', missing ? '还差 ' + missing : '购买 · ' + this.price);
    set(this.target, 'text', this.h.want === this.sel ? '取消目标' : '设为目标');
    set(this.target, '.selected', this.h.want === this.sel);
    const goal = ITEMS[this.h.want];
    set(this.goalNote, 'text', goal ? (u.autoBuy ? '关闭自动购买后，快捷购买将优先合成' : '快捷购买优先合成') + goal.name : '');
  }
  choose(id, slot) {
    this.sel = id;
    this.slot = slot;
    for (const b of this.its.children) {
      set(b, '.on', b.item === id);
      b.setAttribute('aria-pressed', String(b.item === id));
    }
    this.details();
    this.det.scrollTop = 0;
    this.refresh();
  }
  draw(reset = false) {
    const u = this.u;
    this.dirty = false;
    this.inventory = u.items.join(',');
    for (const b of this.cats.children) {
      set(b, '.on', b.k === this.cat);
      b.setAttribute('aria-pressed', String(b.k === this.cat));
    }
    const ids = this.cat === 'rec' ? [...new Set([...u.build, ...u.build.flatMap(id => ITEMS[id].from)])] : ITEM_LIST.filter(i => i.cat === this.cat).map(i => i.id);
    const st = reset ? 0 : this.its.scrollTop;
    this.its.replaceChildren();
    for (const id of ids) {
      const price = quote(id, u.items).cost;
      const b = btn(`<i class="ico" ${bg(id)}></i><span>${ITEMS[id].name}</span><b>${price}</b>`, 'it' + (u.items.includes(id) ? ' own' : ''), () => this.choose(id));
      b.item = id;
      b.price = price;
      b.title = ITEMS[id].name + ' · 双击购买';
      b.addEventListener('dblclick', () => this.buy(id));
      this.its.append(b);
    }
    this.its.scrollTop = st;
    this.ft.innerHTML = '<span>已装备<small>选择可出售</small></span>';
    const inv = el('div', 'inv');
    u.items.forEach((x, i) => {
      const b = btn('', x ? '' : 'empty', () => { if (x) this.choose(x, i); }, x ? ITEMS[x].name : '空装备栏');
      if (x) b.style.backgroundImage = itemIcon(x);
      else b.disabled = true;
      inv.append(b);
    });
    this.ft.append(inv);
    const offset = this.det.scrollTop;
    this.choose(this.sel, this.slot);
    this.det.scrollTop = offset;
  }
  details() {
    const d = this.det, id = this.sel, u = this.u;
    d.replaceChildren();
    this.buyBtn = null;
    if (!id) return;
    const i = ITEMS[id], q = quote(id, u.items);
    d.append(el('div', 'summary', `<i class="ico" ${bg(id)}></i><div><h4>${i.name}</h4><span>${i.cost} 金币</span></div>`));
    const actions = el('div', 'actions');
    this.price = q.cost;
    this.buyBtn = btn('', 'b1 on', () => this.buy(id));
    this.target = btn('', 'b1 sm', () => {
      this.h.want = this.h.want === id ? null : id;
      this.h.toast(this.h.want ? `已将 ${i.name} 设为合成目标` : '已取消合成目标');
      this.refresh();
    });
    add(actions, this.buyBtn, this.target);
    if (this.slot !== undefined && u.items[this.slot] === id) {
      actions.append(btn(`出售 · +${Math.round(i.cost * 0.6)}`, 'b1 sm sell', () => {
        this.h.m.cmd({ t:'sell', slot:this.slot });
        this.slot = undefined;
        this.draw();
      }));
    }
    this.goalNote = el('div', 'goal-note');
    d.append(actions, this.goalNote);
    if (q.uses.length) d.append(el('div','credit', `已有组件抵扣 ${i.cost - q.cost} 金币`));
    d.append(el('div', 'statline', Object.entries(i.stats).map(([k,v])=>`<span>${fmtStat(k,v)}</span>`).join('')));
    if (i.desc) d.append(el('p', 'dim', i.desc));
    const route = (title, list) => {
      if (!list.length) return;
      d.append(el('div', 'dim tree-title', title));
      const w = el('div', 'tree');
      for (const key of list) {
        const b = btn('', 'ico' + (u.items.includes(key) ? ' have' : ''), () => this.choose(key), ITEMS[key].name);
        b.style.backgroundImage = itemIcon(key);
        w.append(b);
      }
      d.append(w);
    };
    route('合成路线', i.from);
    route('可合成', ITEM_LIST.filter(x=>x.from.includes(id)).map(x=>x.id));
  }
  buy(id) {
    if (!this.h.m.cmd({ t:'buy', id })) this.h.toast(quote(id, this.u.items).cost > this.u.goldNow ? '金币不足' : '无法购买，装备栏已满或类型重复');
    this.draw();
  }
}

export function el(tag, cls = '', html = '', attrs = {}) { const [t, id] = tag.split('#'), e = document.createElement(t || 'div'); if (id) e.id = id; if (cls) e.className = cls; if (html !== '') e.innerHTML = html; for (const k in attrs) k.startsWith('on') ? e.addEventListener(k.slice(2), attrs[k]) : e.setAttribute(k, attrs[k]); return e; }
export const add = (p, ...c) => { for (const x of c.flat()) if (x) p.append(x); return p; };
export const btn = (txt, cls, fn, title) => { const b = el('button', cls, txt, { type: 'button' }); if (title) { b.title = title; b.setAttribute('aria-label', title); } b.addEventListener('click', (e) => { document.dispatchEvent(new CustomEvent('ui-click')); fn?.(e); }); return b; };
export const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const k = (v) => (v >= 10000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v).toString());
export const bar = (v, c = '') => `<i class="bar ${c}"><b style="width:${Math.max(0, Math.min(100, v))}%"></b></i>`;
export function set(e, key, v) { const c = (e._c ??= {}); if (c[key] === v) return; c[key] = v; if (key === 'text') e.textContent = v; else if (key === 'html') e.innerHTML = v; else if (key.startsWith('.')) e.classList.toggle(key.slice(1), v); else if (key.startsWith('--')) e.style.setProperty(key, v); else e.style[key] = v; }

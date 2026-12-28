/* The wall of clippings. One rule: whatever you pick goes in the middle, what shares a clipping with it gathers around it, and it is marked
   wherever you go next, on the scan as well as in the words. Data comes from tools/build_wall.py and tools/wall_marks.py. */
(() => {
'use strict';
const D = window.WALL, C = D.clips, K = D.k, n = C.length;
const $ = i => document.getElementById(i), body = document.body;
const DPR = Math.min(devicePixelRatio || 1, 3), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wide = () => innerWidth >= 1000;
const MO = 'January February March April May June July August September October November December'.split(' ');
const date = s => MO[+s.slice(5, 7) - 1] + ' ' + +s.slice(8) + ', ' + s.slice(0, 4), num = x => x.toLocaleString('en-US');
const many = (x, w) => num(x) + ' ' + w + (x === 1 ? '' : 's');
const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
const btn = (t, f, c, l) => { const b = el('button', t, c); b.type = 'button'; if (l) b.setAttribute('aria-label', l); b.onclick = f; return b; };
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = q => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
// clip: 0 id, 1 date, 2 paper, 3 page, 4 people, 5-7 place on the sheet of small pictures, 8 files, 9 copies, 10 words
// thing: 0 name, 1 kind, 2 about, 3 clippings, 4 on the opening picture
const NAME = 0, KIND = 1, ABOUT = 2, IDS = 3, FRONT = 4;
const of = C.map(() => []); K.forEach((k, j) => k[IDS].forEach(i => of[i].push(j)));
const report = i => C[i][9] >= 0 ? 'g' + C[i][9] : i, reports = ids => new Set(ids.map(report)).size;
const size = K.map(k => reports(k[IDS])), ALL = reports(C.map((c, i) => i));
const bySlug = {}; K.forEach((k, j) => { let s = slug(k[NAME]); if (s in bySlug) s += '-' + k[KIND]; if (!(s in bySlug)) bySlug[s] = j; k.slug = s; });
const people = K.map((k, j) => j).filter(j => K[j][KIND] === 'c');
const personOf = c => c[4].map(p => K[p]); // the first things are the people executed, in the order the clippings number them

/* files */
const SRC = window.WALL_SRC || { scan: (i, f) => Promise.resolve(f), marks: i => fetch('data/wall-pos/' + C[i][0] + '.json').then(r => { if (!r.ok) throw r.status; return r.json(); }) };
let TX = null, MK = null, loading = null;
const text = () => loading || (loading = new Promise((yes, no) => { const s = el('script'); s.src = 'data/wall-text.js?v=2028a'; s.onload = () => { TX = window.WALL_TEXT.text; MK = window.WALL_TEXT.marks; yes(); }; s.onerror = () => { loading = null; no(); }; document.head.append(s); }));
const places = new Map();
const where = i => { if (!places.has(i)) places.set(i, SRC.marks(i).then(p => { const at = new Map(); for (const [part, y, h, l] of p.at) for (let q = 0; q < l.length; q += 3) at.set(l[q], [part, l[q + 1], y, l[q + 2], h]); p.word = at; return p; }).catch(() => null)); return places.get(i); };

/* a word someone typed works like any other thing */
const typed = new Map();
function search(q) {
  const key = q.toLowerCase(); if (typed.has(key)) return typed.get(key);
  const re = new RegExp('(?<![\\p{L}])' + esc(q) + (q.length > 3 ? '' : '(?![\\p{L}])'), 'giu'), hits = new Map();
  TX.forEach((t, i) => { const l = [...t.matchAll(re)].map(m => [m.index, m[0].length]); if (l.length) hits.set(i, l); });
  const k = ['“' + q + '”', 'q', '', [...hits.keys()], 0]; k.hits = hits; k.q = q; typed.set(key, k); return k;
}
const thing = k => k == null ? null : typeof k === 'string' ? search(k.slice(2)) : K[k];
function mentions(i, k) { // where a thing is named in a transcript: [start, length]
  if (k == null) return []; if (typeof k === 'string') return thing(k).hits.get(i) || [];
  const m = MK[i], l = []; for (let q = 0; q < m.length; q += 3) if (m[q + 2] === k) l.push([m[q], m[q + 1]]); return l;
}

/* where we are. Each step is one entry in the browser's history, so Back works everywhere. */
let S = { v: 'home' }, stack = [], own = true;
const hash = s => s.v === 'home' ? '#' : s.v === 'clip' ? '#clip=' + C[s.i][0] + (s.k != null ? '&' + link(s.k) : '') : '#' + link(s.k) + (s.j != null ? '&with=' + thing(s.j).slug : '');
const link = k => typeof k === 'string' ? 'find=' + encodeURIComponent(k.slice(2)) : 'follow=' + K[k].slug;
function go(s, swap) {
  s.d = swap ? S.d || 0 : (S.d || 0) + 1; if (!swap) stack.push(S);
  try { if (own) history[swap ? 'replaceState' : 'pushState'](s, '', hash(s)); } catch (_) { own = false; }
  const was = S; S = s; render(was);
}
const scroller = () => wide() || innerHeight < 500 ? $('list') : document.querySelector('main');
function keep() { if (S.v === 'web') { S.y = scroller().scrollTop; S.shown = shown; try { if (own) history.replaceState(S, '', hash(S)); } catch (_) {} } }
function back() { if (!S.d) return go({ v: 'home' }, true); if (own) history.back(); else { const was = S; S = stack.pop() || { v: 'home' }; render(was); } }
addEventListener('popstate', e => { if (e.state && e.state.v) { const was = S; stack.pop(); S = e.state; ready(S).then(() => render(was)); } else arrive(); });
const ready = s => s.v === 'home' ? Promise.resolve() : text();
const follow = (k, from) => text().then(() => { keep(); go({ v: 'web', k, path: from ? [...(S.path || []), from.k].filter((x, q, a) => x != null && x !== k && a.lastIndexOf(x) === q).slice(-6) : [] }); });
const open = (i, k = null, j = null) => text().then(() => { keep(); go({ v: 'clip', i, k, j, path: S.path || [] }); });

function arrive() {
  const h = new URLSearchParams(location.hash.slice(1)), f = h.get('follow') || h.get('person') || h.get('story'), k = f in bySlug ? bySlug[f] : h.get('find') ? 'q:' + h.get('find') : null;
  const i = h.get('clip') ? C.findIndex(c => c[0] === h.get('clip')) : -1, w = h.get('with');
  const s = i >= 0 ? { v: 'clip', i, k, j: null, path: [] } : k != null ? { v: 'web', k, j: w in bySlug ? bySlug[w] : null, path: [] } : { v: 'home' };
  ready(s).then(() => { if (typeof s.k === 'string' && !thing(s.k)[IDS].length) { s.v = 'home'; s.k = null; } go(s, true); });
}

function render(was = {}) {
  hideHints(); body.dataset.v = S.v; $('home').hidden = S.v !== 'home'; $('web').hidden = S.v === 'home' || S.v === 'clip' && (S.k == null || !wide()); $('list').hidden = S.v !== 'web'; $('paper').hidden = S.v !== 'clip';
  bar(); shut();
  if (S.v === 'home') { if (was.v !== 'home') wall(); }
  else { if (!$('web').hidden) web(was); if (S.v === 'web') { list(); const y = S.y || (was.v === 'web' && was.k === S.k ? scroller().scrollTop : 0); while (shown < (S.shown || 0)) list(true); scroller().scrollTop = y; } else paper(was); }
  if (S.v !== 'web') lastWeb = S.v === 'clip' && S.k != null ? lastWeb : null;
}
let lastWeb = null;
function bar() {
  const b = $('bar'); b.replaceChildren();
  if (S.v === 'home') { const a = el('a', '← Virginia’s Executed', 'home'); a.href = 'index.html'; b.append(a, el('span', 'Wall of clippings', 'here')); return; }
  b.append(btn('‹', back, 'bk', 'Back'));
  const p = el('nav', null, 'trail'); p.setAttribute('aria-label', 'Your trail'); p.append(btn('The wall', () => go({ v: 'home' })));
  (S.path || []).forEach((k, q) => p.append(btn(thing(k)[NAME], () => go({ v: 'web', k, path: S.path.slice(0, q) }))));
  if (S.k != null) { const c = btn(thing(S.k)[NAME], () => S.v === 'clip' ? go({ v: 'web', k: S.k, path: S.path }) : 0); if (S.v === 'web') c.setAttribute('aria-current', 'true'); c.classList.add('now'); p.append(c); }
  b.append(p); p.scrollLeft = 9999;
}

/* the opening picture: every clipping, with a few words pinned over it */
const sheet = new Image(); let tiles = [], lit = null, WW = 0, WH = 0;
sheet.onload = () => { if (S.v === 'home') wall(); }; sheet.src = 'img/wall/thumbs.webp';
const order = C.map((c, i) => i);
function wall() {
  const cv = $('wall'), st = $('stage'); WW = st.clientWidth; WH = st.clientHeight; if (!WW) return;
  cv.width = WW * DPR; cv.height = WH * DPR;
  const lay = h => { let x = 0, y = 0; const o = []; for (const i of order) { const w = C[i][7] / D.th * h; if (x + w > WW && x) { x = 0; y += h + 1; } o[i] = [x, y, w, h]; x += w + 1; } return [o, y + h]; };
  let a = 4, b = 160; for (let q = 0; q < 22; q++) { const m = (a + b) / 2; lay(m)[1] <= WH ? a = m : b = m; } tiles = lay(a)[0]; drawWall(); pin();
}
function drawWall() {
  const x = $('wall').getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.globalAlpha = 1; x.fillStyle = '#151b1f'; x.fillRect(0, 0, WW, WH); if (!sheet.complete || !sheet.naturalWidth) return;
  const put = (i, al) => { const [a, b, w, h] = tiles[i], c = C[i]; x.globalAlpha = al; x.drawImage(sheet, c[5], c[6], c[7], D.th, a, b, w, h); };
  tiles.forEach((t, i) => put(i, lit ? .16 : .5)); x.globalAlpha = 1;
  if (lit) lit.forEach(i => { const [a, b, w, h] = tiles[i]; x.globalAlpha = 1; x.fillStyle = '#f2c14e'; x.fillRect(a - 2, b - 2, w + 4, h + 4); put(i, 1); });
}
const front = K.map((k, j) => j).filter(j => K[j][FRONT]); let bag = [];
const draw = () => { if (!bag.length) { bag = front.slice(); for (let q = bag.length - 1; q > 0; q--) { const r = Math.random() * (q + 1) | 0; [bag[q], bag[r]] = [bag[r], bag[q]]; } } return bag.pop(); };
let pinned = [];
function pin(fresh) {
  const box = $('pins'), want = WW < 700 ? 9 : 16; if (fresh || pinned.length !== want) { pinned = []; if (!fresh && bag.length === 0) { draw(); bag.push(K.findIndex(k => k[NAME] === 'Potatoes')); bag = [...new Set(bag)]; } while (pinned.length < want) { const j = draw(); if (!pinned.includes(j)) pinned.push(j); } }
  box.replaceChildren(); const set = [];
  const order_ = pinned.map(j => { const b = btn(K[j][NAME], () => choose(j), 'pin'); b.style.fontSize = Math.min(27, 16 + Math.sqrt(size[j]) * 1.6) + (WW < 700 ? 0 : 3) + 'px'; b.setAttribute('aria-label', K[j][NAME] + ', ' + many(K[j][IDS].length, 'clipping')); b.onpointerenter = e => { if (e.pointerType === 'mouse') { lit = K[j][IDS]; drawWall(); } }; b.onpointerleave = e => { if (e.pointerType === 'mouse' && !busy) { lit = null; drawWall(); } }; box.append(b); return b; }).sort((a, b) => b.offsetWidth - a.offsetWidth);
  order_.forEach(b => { const w = b.offsetWidth, h = b.offsetHeight; let best = null, far = -1; for (let t = 0; t < 220; t++) { const x = 8 + Math.random() * (WW - w - 16), y = 8 + Math.random() * (WH - h - 16); let gap = 1e9; for (const s of set) { const dx = Math.max(s[0] - x - w, x - s[0] - s[2]), dy = Math.max(s[1] - y - h, y - s[1] - s[3]); gap = Math.min(gap, Math.max(dx, dy * 1.6)); } gap = Math.min(gap, 70 + Math.random() * 20); if (gap > far) { far = gap; best = [x, y, w, h]; } } set.push(best); b.style.left = best[0] + 'px'; b.style.top = best[1] + 'px'; });
}
let busy = 0;
function choose(j) { // light its clippings on the wall for a moment, then go
  if (busy) return; const wait = calm ? 0 : 620; busy = 1; lit = K[j][IDS]; drawWall(); [...$('pins').children].forEach(b => b.classList.toggle('off', b.textContent !== K[j][NAME]));
  Promise.all([text(), new Promise(y => setTimeout(y, wait))]).then(() => { busy = 0; lit = null; follow(j); }, () => { busy = 0; });
}
$('again').onclick = () => { lit = null; drawWall(); pin(true); };
$('wall').onclick = e => { const b = $('wall').getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = 0, d = 1e9; tiles.forEach(([a, c, w, h], i) => { const q = Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(c - y, 0, y - c - h)); if (q < d) { d = q; best = i; } }); open(best); };

/* below the picture: the stories, and everything there is to follow */
let index = 't';
function below() {
  const m = $('more'); m.replaceChildren(el('h2', 'Stories'), el('p', 'Short trails through the clippings, in date order.'));
  const g = el('div', null, 'cards'); K.forEach((k, j) => { if (k[KIND] !== 's') return; const b = btn(null, () => follow(j)); b.append(el('b', k[NAME]), el('span', k[ABOUT]), el('small', many(k[IDS].length, 'clipping'))); g.append(b); }); m.append(g);
  m.append(el('h2', 'Everything you can follow')); const seg = el('div', null, 'seg'), box = el('div'); m.append(seg, box);
  const put = () => {
    [...seg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === index)); box.replaceChildren(); const L = K.map((k, j) => j).filter(j => K[j][KIND] === index || index === 'p' && K[j][KIND] === 'i');
    const grid = (h, l) => { if (h) box.append(el('h3', h)); const d = el('div', null, 'go'); l.forEach(j => { const b = btn(null, () => follow(j)), s = el('span', K[j][NAME]); if (index === 'c' || index === 'p') s.append(el('i', K[j][ABOUT])); b.append(s, el('small', num(K[j][IDS].length))); d.append(b); }); box.append(d); };
    if (index === 't') [...new Set(L.map(j => K[j][ABOUT]))].forEach(h => grid(h, L.filter(j => K[j][ABOUT] === h)));
    else if (index === 'c') { const last = j => K[j][NAME].replace(/,? (Jr|Sr)\.?$/, '').split(' ').pop(); const l = L.sort((a, b) => last(a).localeCompare(last(b)) || K[a][NAME].localeCompare(K[b][NAME])); [...new Set(l.map(j => last(j)[0].toUpperCase()))].forEach(h => grid(h, l.filter(j => last(j)[0].toUpperCase() === h))); }
    else grid('', L.sort((a, b) => K[b][IDS].length - K[a][IDS].length));
  };
  [['t', 'Things'], ['c', 'People executed'], ['p', 'Officials and others'], ['l', 'Places']].forEach(([k, t]) => { const b = btn(t, () => { index = k; put(); }); b.dataset.k = k; seg.append(b); }); put();
}

/* search */
const Q = $('q'), H = $('hints'); let pick = -1;
const hideHints = () => { H.hidden = true; Q.setAttribute('aria-expanded', 'false'); pick = -1; };
function hints() {
  const q = Q.value.trim(), s = slug(q); if (s.length < 2) return hideHints();
  const l = K.map((k, j) => [j, k.slug.startsWith(s) ? 2 : ('-' + k.slug).includes('-' + s) ? 1 : 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || size[b[0]] - size[a[0]]).slice(0, 7);
  H.replaceChildren(); const row = (t, a, c, f) => { const b = btn(null, f); b.setAttribute('role', 'option'); const x = el('span', t); if (a) x.append(el('i', a)); b.append(x); if (c != null) b.append(el('small', num(c))); H.append(b); };
  l.forEach(([j]) => row(K[j][NAME], { t: '', s: 'story' }[K[j][KIND]] ?? K[j][ABOUT], K[j][IDS].length, () => { Q.value = ''; follow(j); }));
  if (q.length > 2) row('Every clipping that says “' + q + '”', '', null, () => word(q)); H.hidden = false; Q.setAttribute('aria-expanded', 'true'); pick = -1;
}
function word(q) { text().then(() => { const k = search(q); if (!k[IDS].length) { H.replaceChildren(el('p', 'No clipping says “' + q + '”. The papers may spell it another way.')); H.hidden = false; return; } Q.value = ''; Q.blur(); follow('q:' + q); }); }
Q.oninput = hints; Q.onfocus = hints; Q.onkeydown = e => { const b = [...H.querySelectorAll('button')]; if (e.key === 'Escape') hideHints(); if (H.hidden || !b.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length; b.forEach((x, i) => x.setAttribute('aria-selected', i === pick)); b[pick].scrollIntoView({ block: 'nearest' }); } };
$('find').onsubmit = e => { e.preventDefault(); const b = [...H.querySelectorAll('button')], q = Q.value.trim(); if (pick >= 0) return b[pick].click(); const j = bySlug[slug(q)]; if (j != null) { Q.value = ''; follow(j); } else if (q.length > 2) word(q); };
document.addEventListener('pointerdown', e => { if (!$('find').contains(e.target)) hideHints(); });

/* the web: the thing in the middle and what shares a clipping with it. Things that nearly always come up together, and seldom apart, go first. */
function around(k) {
  const ids = thing(k)[IDS], m = new Map(); ids.forEach(i => of[i].forEach(j => { if (j !== k) (m.get(j) || m.set(j, []).get(j)).push(i); })); const mine = reports(ids);
  return [...m].map(([j, l]) => { const s = reports(l); return { j, n: l.length, s, v: s / Math.sqrt(size[j] * mine) }; }).filter(x => size[x.j] > 1 || K[x.j][KIND] === 'c').sort((a, b) => b.v - a.v || size[b.j] - size[a.j]);
}
const MIX = { c: 'tltptcstltpti', s: 'cctclctctcpctc', else: 'ctctlsctcptltci' };
function choice(k, want, page) { // a mix of people, things and places, the closest of each first, a pageful at a time
  const all = around(k), mix = MIX[thing(k)[KIND]] || MIX.else; let left = all, out = [];
  for (let q = 0; q <= page; q++) { out = []; for (const t of mix) if (out.length < want) { const x = left.find(x => K[x.j][KIND] === t && !out.includes(x)); if (x) out.push(x); } for (const x of left) if (out.length < want && !out.includes(x)) out.push(x); left = left.filter(x => !out.includes(x)); }
  return [out, left.length];
}
let nodes = [], raf = 0, page = 0, NW = 0, NH = 0;
const net = $('net'), svg = net.querySelector('svg');
function web(was) {
  const k = S.k, same = lastWeb === k; if (!same) page = 0; lastWeb = k; say();
  const W = net.clientWidth, H_ = net.clientHeight; if (same && W === NW && H_ === NH && nodes.length && !web.again) return mark(); web.again = false; NW = W; NH = H_;
  const want = NW < 520 ? (NH < 150 ? 2 : NH < 200 ? 4 : NH < 250 ? 5 : NH < 300 ? 7 : 8) : NH < 190 ? 5 : NH < 260 ? 7 : NH < 420 ? 11 : 15; let [l, left] = choice(k, want, page); if (S.j != null && !l.some(x => x.j === S.j)) { const x = around(k).find(x => x.j === S.j); if (x) l[l.length - 1] = x; }
  const old = new Map(nodes.filter(q => !q.out).map(q => [q.k, q])), t = thing(k), start = old.get(k) || { x: NW / 2, y: NH / 2 }, next = [];
  const add = (k_, x, mid) => { let q = old.get(k_); if (q) old.delete(k_); else { q = { k: k_, x: start.x, y: start.y, a: 0, e: btn(null, null, 'node'), l: document.createElementNS('http://www.w3.org/2000/svg', 'line') }; svg.append(q.l); net.append(q.e); }
    const z = thing(k_); q.mid = mid; q.n = x ? x.n : 0; q.out = false; q.e.className = 'node' + (mid ? ' mid' : '') + (q.a ? '' : ' new'); q.e.replaceChildren(el('b', z[NAME])); const sub = mid ? '' : { t: '', s: 'story', q: '', i: z[ABOUT] }[z[KIND]] ?? z[ABOUT].split(',')[0]; if (sub) q.e.append(el('small', sub)); q.e.onclick = () => mid ? (S.v === 'clip' ? go({ v: 'web', k: S.k, path: S.path }) : S.j != null ? go({ v: 'web', k: S.k, j: null, path: S.path }, true) : 0) : S.v === 'web' && S.j === k_ ? follow(k_, S) : go({ v: 'web', k: S.k, j: k_, path: S.path }, S.v === 'web'); q.e.setAttribute('aria-label', z[NAME] + (sub ? ', ' + sub : '') + (mid ? ', in the middle' : ', ' + many(q.n, 'clipping') + ' in common')); next.push(q); return q; };
  const mid = add(k, null, true); l.forEach(x => add(x.j, x));
  old.forEach(q => { q.out = true; const dx = q.x - NW / 2, dy = q.y - NH / 2, m = Math.hypot(dx, dy) || 1; q.tx = q.x + dx / m * 120; q.ty = q.y + dy / m * 120; }); nodes = [...next, ...[...old.values()]];
  const more = $('turn') || net.appendChild(btn('', () => { page = left_ > 0 ? page + 1 : 0; web.again = true; if (S.j != null) go({ v: 'web', k: S.k, j: null, path: S.path }, true); else web({}); }, 'turn')); more.id = 'turn'; left_ = left; more.hidden = !left && !page; more.textContent = left ? 'Show others' : 'Back to the first';
  settle(mid, next.slice(1)); mark(); cancelAnimationFrame(raf); let t0 = 0;
  const step = now => { if (!t0) t0 = now; let far = 0; for (const q of nodes) { const f = calm ? 1 : .15; q.x += (q.tx - q.x) * f; q.y += (q.ty - q.y) * f; q.a += ((q.out ? 0 : 1) - q.a) * (calm ? 1 : .16); far = Math.max(far, Math.abs(q.tx - q.x) + Math.abs(q.ty - q.y), Math.abs((q.out ? 0 : 1) - q.a) * 30); place(q, mid); }
    if (far > .6 && now - t0 < 2500) raf = requestAnimationFrame(step); else { nodes.filter(q => q.out).forEach(q => { q.e.remove(); q.l.remove(); }); nodes = nodes.filter(q => !q.out); nodes.forEach(q => { q.x = q.tx; q.y = q.ty; q.a = 1; q.e.classList.remove('new'); place(q, mid); }); } };
  raf = requestAnimationFrame(step);
}
let left_ = 0;
const place = (q, m) => { q.e.style.transform = 'translate(' + (q.x - q.w / 2).toFixed(1) + 'px,' + (q.y - q.h / 2).toFixed(1) + 'px)'; q.e.style.opacity = q.a; if (q === m) { q.l.style.display = 'none'; return; } q.l.style.display = ''; q.l.setAttribute('x1', m.x); q.l.setAttribute('y1', m.y); q.l.setAttribute('x2', q.x); q.l.setAttribute('y2', q.y); q.l.style.opacity = q.a; };
function settle(mid, nb) { // on an oval, then nudged apart until none touch
  for (const q of [mid, ...nb]) { q.e.style.fontSize = ''; const lim = q.mid ? NW * .7 : NW * .47; q.w = q.e.offsetWidth; if (q.w > lim) { q.e.style.fontSize = Math.max(.72, lim / q.w) + 'em'; q.w = q.e.offsetWidth; } q.h = q.e.offsetHeight; }
  const foot = $('turn') && !$('turn').hidden ? 32 : 4; mid.tx = NW / 2; mid.ty = (NH - foot) / 2;
  if (NW < 620) { // a phone: rows of two, the outer rows drawn in so the lines have room to pass
    const L = nb.slice(), side = L.filter(q => q.w < (NW - mid.w) / 2 - 16).sort((a, b) => a.w - b.w).slice(0, nb.length % 2 ? 1 : nb.length > 8 || nb.length < 7 ? 2 : 0), rest = L.filter(q => !side.includes(q)).sort((a, b) => a.w - b.w), rows = []; while (rest.length) rows.push(rest.length > 1 ? (rows.length % 2 ? [rest.pop(), rest.shift()] : [rest.shift(), rest.pop()]) : [rest.pop()]);
    rows.forEach(r => { const sum = r.reduce((a, q) => a + q.w, 0), room = NW - 20; if (sum > room) r.forEach(q => { q.e.style.fontSize = (parseFloat(getComputedStyle(q.e).fontSize) * (room - 30 * r.length) / (sum - 30 * r.length)) + 'px'; q.w = q.e.offsetWidth; q.h = q.e.offsetHeight; }); });
    side.forEach((q, i) => { q.tx = i ? NW - q.w / 2 - 7 : q.w / 2 + 7; q.ty = mid.ty; }); const up = Math.ceil(rows.length / 2), gap = (mid.ty - mid.h / 2 - 8) / up;
    rows.forEach((r, i) => { const top = i < up, near = top ? up - i - 1 : i - up, y = top ? mid.ty - mid.h / 2 - 3 - gap * (near + .5) : mid.ty + mid.h / 2 + 3 + gap * (near + .5), sum = r.reduce((a, q) => a + q.w, 0), free = NW - 12 - sum, mids = r.length > 1 ? free * (near ? .3 : .78) : 0; let x = (NW - sum - mids) / 2 + (r.length > 1 ? (i % 2 ? 1 : -1) * Math.min(12, (free - mids) / 2) : i % 2 ? 50 : -50); r.forEach((q, z) => { q.tx = x + q.w / 2; q.ty = y + (r.length > 1 && gap > q.h + 12 ? (z ? 4 : -4) : 0); x += q.w + mids; }); });
    return;
  }
  nb.forEach((q, i) => { const a = -Math.PI / 2 + (i + .5) / nb.length * 2 * Math.PI, rx = Math.min(NW / 2 - q.w / 2 - 6, 420), ry = NH / 2 - q.h / 2 - 8; q.tx = NW / 2 + Math.cos(a) * rx; q.ty = NH / 2 + Math.sin(a) * ry; });
  const all = [mid, ...nb]; for (let z = 0; z < 600; z++) { let hit = 0; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const A = all[i], B = all[j], dx = B.tx - A.tx, dy = B.ty - A.ty, p = i ? 6 : 12, ox = (A.w + B.w) / 2 + p - Math.abs(dx), oy = (A.h + B.h) / 2 + p - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; hit = 1; if (ox < oy * .7 && (i || NW / 2 - mid.w / 2 - 26 > B.w)) { const s = (dx < 0 ? -1 : 1) * ox * .5; if (i) A.tx -= s; B.tx += s * (i ? 1 : 2); } else { const s = (dy < 0 ? -1 : 1) * oy * .52; if (i) A.ty -= s; B.ty += s * (i ? 1 : 2); } } nb.forEach(q => { q.ty = Math.max(q.h / 2 + 5, Math.min(NH - q.h / 2 - foot, q.ty)); q.tx = Math.max(q.w / 2 + 5, Math.min(NW - q.w / 2 - 5, q.tx)); }); if (!hit) break; }
}
function mark() { nodes.forEach(q => { const on = !q.mid && q.k === S.j && !q.out; q.e.classList.toggle('on', on); q.e.classList.toggle('dim', S.j != null && !on && !q.mid); q.l.setAttribute('class', on ? 'on' : S.j != null ? 'dim' : ''); q.l.style.strokeWidth = 1 + Math.min(7, q.n * .8); if (!q.mid) q.e.setAttribute('aria-pressed', on); }); }
const both = () => { const k = thing(S.k)[IDS]; if (S.j == null) return k; const o = new Set(thing(S.j)[IDS]); return k.filter(i => o.has(i)); };
function say() {
  const s = $('say'), t = thing(S.k), ids = t[IDS]; s.replaceChildren(); if (S.v === 'clip') { s.append(el('p', 'Select anything here to see which clippings it shares with ' + t[NAME] + '.')); return; } const p = el('p');
  if (S.j != null) { const o = thing(S.j), c = both().length; p.append(el('mark', t[NAME]), ' and ', el('mark', o[NAME], 'two'), c === 1 ? ' are both in this clipping.' : ' are both in these ' + num(c) + ' clippings.'); const d = el('div', null, 'act'); d.append(btn('Follow ' + o[NAME], () => follow(S.j, S), 'b f'), btn('All ' + num(ids.length), () => go({ v: 'web', k: S.k, j: null, path: S.path }, true), 'b')); s.append(p, d); return; }
  const y0 = C[ids[0]][1].slice(0, 4), y1 = C[ids[ids.length - 1]][1].slice(0, 4), cases = new Set(ids.flatMap(i => C[i][4])).size;
  p.append(el('mark', t[NAME]), t[KIND] === 's' ? '. ' + t[ABOUT] + ' ' : t[KIND] === 'c' ? ', ' + t[ABOUT] + '. ' : ': ', many(ids.length, 'clipping') + (t[KIND] !== 'c' && t[KIND] !== 's' && cases > 1 ? ' about ' + num(cases) + ' people executed' : '') + (ids.length === 1 && t[KIND] === 'c' ? '' : y0 === y1 ? ', ' + y0 : ', ' + y0 + ' to ' + y1) + '.'); s.append(p);
  if (t[NAME] === 'The traveling rope') { const d = el('div', null, 'act'); d.append(btn('Map of the ropes', ropes, 'b')); s.append(d); } else s.append(el('p', 'A line means they share a clipping. A thicker line, more clippings. Select one to see them.', 'how'));
}

/* the clippings, each as a strip of the newspaper with the word marked, and the sentence in type */
const token = (t, at) => { let c = 0; for (let q = 0; q < at; q++) if (t[q] === ' ' || t[q] === '—') c++; return c; }; // the same count as split_words in tools/wall_marks.py
function boxes(i, p, k) { // where a thing is on the scan: [part, left, top, width, height], one for each line it runs over
  const t = TX[i], out = []; if (!p) return out;
  for (const [a, len] of mentions(i, k)) { const f = token(t, a), z = token(t, a + len - 1); let L = null; const one = []; for (let w = f; w <= z; w++) { const b = p.word.get(w); if (!b) continue; if (L && L[0] === b[0] && L[2] === b[2] && b[1] > L[1] && b[1] - L[1] - L[3] < 60) L[3] = b[1] + b[3] - L[1]; else { L = b.slice(); one.push(L); } } if (one.length) { one.at = a; out.push(one); } }
  return out;
}
const inBody = (i, k) => { // a sentence says more than a headline, so use one if there is one
  const l = mentions(i, k), kind = k != null && thing(k)[KIND], t = TX[i], b = l.filter(([a, n]) => { const w = t.slice(Math.max(0, a - 50), a + n + 50), up = (w.match(/\p{Lu}/gu) || []).length, lo = (w.match(/\p{Ll}/gu) || []).length; return up < lo * (kind === 't' ? .14 : .22) && (kind !== 't' || !/^[A-Z][a-z]/.test(t.slice(a, a + n)) || a > 200); }); return b.length ? b : l;
};
function near(i) { // the pair of mentions that stand closest together
  const a = inBody(i, S.k), b = inBody(i, S.j); if (!a.length || !b.length) return [a[0] || null, b[0] || null]; let best = null, d = 1e9; for (const x of a) for (const y of b) { const q = Math.abs(x[0] - y[0]); if (q < d) { d = q; best = [x, y]; } } return best;
}
function quote(i, m, len) { // a stretch of the transcript around a mention, both things marked
  const t = TX[i]; let a = Math.max(0, m[0] - len * .5 | 0), b = Math.min(t.length, m[0] + m[1] + len * .6 | 0);
  const dot = t.slice(Math.max(0, a - 60), m[0]).search(/[.?!”"] [A-Z“"](?![\s\S]*[.?!”"] [A-Z“"])/); if (dot >= 0 && m[0] - (Math.max(0, a - 60) + dot + 2) > 12) a = Math.max(0, a - 60) + dot + 2; else if (a) a = t.indexOf(' ', a) + 1;
  if (b < t.length) { const e = t.slice(m[0] + m[1], b + 50).search(/[.?!]["”]? (?=[A-Z“"])/); b = e > 20 ? m[0] + m[1] + e + 1 : t.lastIndexOf(' ', b); if ('"”'.includes(t[b])) b++; } b = Math.max(b, m[0] + m[1]);
  const p = el('p', null, 'q'), s = [...mentions(i, S.k).map(x => [...x, '']), ...mentions(i, S.j).map(x => [...x, 'two'])].filter(x => x[0] >= a && x[0] + x[1] <= b).sort((x, y) => x[0] - y[0]); let at = a; if (a && !/[.?!”"] $/.test(t.slice(a - 2, a))) p.append('…');
  for (const [x, l, c] of s) { if (x < at) continue; p.append(t.slice(at, x), el('mark', t.slice(x, x + l), c)); at = x + l; } p.append(t.slice(at, b)); if (b < t.length && !/[.?!”"]$/.test(t.slice(0, b))) p.append('…'); return [p, a, b];
}
let shown = 0; const STEP = 20, line = []; let pumping = 0;
const seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); line.push(e.target); pump(); } }), { rootMargin: '300px' });
async function pump() { if (pumping > 1) return; const v = line.shift(); if (!v) return; pumping++; try { if (v.isConnected) await strip(v); } catch (_) { v.remove(); } pumping--; pump(); }
const load = src => new Promise((yes, no) => { const m = new Image(); m.onload = () => yes(m); m.onerror = no; m.src = src; });
async function strip(v) {
  const i = +v.dataset.i, p = await where(i), first = near(i)[0] || near(i)[1], bx = boxes(i, p, S.k), by = S.j != null ? boxes(i, p, S.j) : [], b = first && (bx.find(x => x.at === first[0]) || bx[0] || by[0]);
  if (!b) { v.remove(); return; } const lone = v.nextSibling; if (b.at !== first[0] && bx.includes(b) && lone && lone.className === 'q') { const m = mentions(i, S.k).find(x => x[0] === b.at); if (m) lone.replaceWith(quote(i, m, 130)[0]); } const [part, x, y, w, h] = b[0], W = v.clientWidth, H0 = v.clientHeight, m = await load(await SRC.scan(i, C[i][8][part])); if (!v.isConnected) return;
  const s = Math.max(W / 1000, Math.min(15 / Math.max(p.line, 2), W / 70)), ww = W / s, hh = H0 / s, x0 = Math.max(0, Math.min(1000 - ww, x + w / 2 - ww / 2)), y0 = Math.max(0, Math.min(p.tall[part] * 1000 - hh, y + h / 2 - hh / 2)), r = m.naturalWidth / 1000;
  v.width = W * DPR; v.height = H0 * DPR; const g = v.getContext('2d'); g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, v.width, v.height); g.imageSmoothingQuality = 'high'; g.scale(DPR * s, DPR * s); g.translate(-x0, -y0); g.drawImage(m, x0 * r, y0 * r, ww * r, hh * r, x0, y0, ww, hh); g.globalCompositeOperation = 'multiply';
  for (const [l, c] of [[by, '#8fd3ee'], [bx, '#ffd257']]) { g.fillStyle = c; l.forEach(q => q.forEach(z => { if (z[0] === part) g.fillRect(z[1] - p.line * .15, z[2] - z[4] * .07, z[3] + p.line * .3, z[4] * 1.14); })); } v.classList.add('ok');
}
const who = c => { const p = personOf(c); return p.length ? p.length > 2 ? p[0][NAME] + ' and ' + many(p.length - 1, 'other') : p.map(x => x[NAME]).join(' and ') : ''; };
function item(i, seenReports) {
  const c = C[i], b = btn(null, () => open(i, S.k, S.j), 'it'), h = el('span', null, 'hd'), w = who(c), t = thing(S.k); h.append(el('b', w && w !== t[NAME] ? w : c[2]), el('span', (w && w !== t[NAME] ? c[2] + ', ' : '') + date(c[1]))); b.append(h);
  if (seenReports.has(report(i))) { b.append(el('small', 'The same report, in another paper')); b.classList.add('again'); return b; } seenReports.add(report(i));
  const [x, y] = near(i); if (x || y) { const v = el('canvas'); v.dataset.i = i; b.append(v); seen.observe(v); }
  if (x) { const [q, a, z] = quote(i, x, 130); b.append(q); if (y && (y[0] < a || y[0] + y[1] > z)) b.append(quote(i, y, 90)[0]); } else if (y) b.append(quote(i, y, 130)[0]); else b.append(el('small', 'This clipping is about ' + t[NAME] + ', but the name is missing or spelled another way.'));
  return b;
}
function list(more) {
  const box = $('list'), ids = both(); if (!more) { shown = 0; box.replaceChildren(); list.seen = new Set(); line.length = 0; } const old = box.querySelector('.next'); if (old) old.remove();
  ids.slice(shown, shown + STEP).forEach(i => box.append(item(i, list.seen))); shown += STEP; if (shown < ids.length) box.append(btn('Show ' + num(Math.min(STEP, ids.length - shown)) + ' more of ' + num(ids.length), () => list(true), 'b next'));
}

/* one clipping. The thing you are following is marked on the scan. Everything else you could follow is underlined. */
const worth = k => size[k] * ({ t: .3, s: .2, c: .6 }[K[k][KIND]] || 3);
let asType = false, turn = 0;
function links(i) { // every mention in the clipping, none overlapping, the ones being followed first
  const m = MK[i], l = []; for (let q = 0; q < m.length; q += 3) if (K[m[q + 2]][KIND] !== 's' || m[q + 2] === S.k) l.push([m[q], m[q + 1], m[q + 2]]); if (typeof S.k === 'string') mentions(i, S.k).forEach(x => l.push([...x, S.k])); const rank = x => x[2] === S.k ? 0 : x[2] === S.j ? 1 : 2;
  const out = []; l.sort((a, b) => rank(a) - rank(b) || b[1] - a[1] || size[a[2]] - size[b[2]]).forEach(x => { if (!out.some(o => x[0] < o[0] + o[1] && o[0] < x[0] + x[1])) out.push(x); }); return out.sort((a, b) => a[0] - b[0]);
}
function paper(was) {
  const i = S.i, c = C[i], box = $('paper'), my = ++turn, ids = S.k != null ? both() : null, at = ids ? ids.indexOf(i) : -1; box.replaceChildren();
  const hd = el('div', null, 'ph'), tx = el('div'), w = personOf(c); tx.append(el('h2', w.length ? who(c) : c[2]), el('p', (w.length ? c[2] + ', ' : '') + date(c[1]) + (c[3] ? ', page\u00a0' + c[3] : ''))); if (w.length === 1) tx.lastChild.append(el('span', w[0][ABOUT][0].toUpperCase() + w[0][ABOUT].slice(1))); hd.append(tx);
  const sg = el('div', null, 'seg two'); [['Newspaper', false], ['Plain text', true]].forEach(([t, v]) => { const b = btn(t, () => { asType = v; paper(); }); b.setAttribute('aria-pressed', asType === v); sg.append(b); });
  const nv = el('div', null, 'nv'); if (ids && ids.length > 1 && at >= 0) { const to = d => () => go({ ...S, i: ids[(at + d + ids.length) % ids.length] }, true); nv.append(btn('‹', to(-1), 'b', 'Previous clipping'), el('span', num(at + 1) + ' of ' + num(ids.length)), btn('›', to(1), 'b', 'Next clipping')); }
  const tools = el('div', null, 'pt'); tools.append(sg, nv); const sc = el('div', null, 'sc'); box.append(hd, tools, sc);
  const L = links(i), main = L.find(x => x[2] === S.k) || L.find(x => x[2] === S.j), next = k => k === S.k ? 0 : follow(k, S.k != null ? S : null);
  if (asType) { const p = el('p', null, 'type'), t = TX[i]; let q = 0; for (const [a, len, k] of L) { p.append(t.slice(q, a)); const s = t.slice(a, a + len); if (k === S.k || k === S.j) p.append(el('mark', s, k === S.j ? 'two' : '')); else { const b = el('a', s); b.href = '#follow=' + K[k].slug; b.onclick = e => { e.preventDefault(); next(k); }; b.title = K[k][NAME]; p.append(b); } q = a + len; } p.append(t.slice(q)); sc.append(p); const m = p.querySelector('mark'); if (m) requestAnimationFrame(() => sc.scrollTop = Math.max(0, m.offsetTop - sc.clientHeight * .35)); }
  else scan(i, sc, L, main, next, my);
  const ft = el('div', null, 'ft'), have = [...new Set(L.map(x => x[2]).concat(of[i]))].filter(k => k !== S.k && k !== S.j && typeof k === 'number' && size[k] > 1).sort((a, b) => worth(a) - worth(b)); const row = el('div', null, 'row'); if (have.length) { row.append(el('span', 'Follow next')); have.slice(0, 14).forEach(k => row.append(btn(K[k][NAME], () => next(k), 'chip'))); ft.append(row); } box.append(ft);
  const end = el('div', null, 'end'), same = c[9] >= 0 ? C.map((x, q) => q).filter(q => q !== i && C[q][9] === c[9]) : []; if (same.length) { const p = el('p', 'The same report also ran in '); same.slice(0, 8).forEach((q, z) => { if (z) p.append(z === same.length - 1 ? ' and ' : ', '); p.append(btn('the ' + C[q][2].replace(/^The /, '') + ', ' + date(C[q][1]), () => go({ ...S, i: q }), 'in')); }); p.append('.'); end.append(p); } const a = el('a', 'See the source and the case file'); a.href = 'index.html#news-' + c[0]; end.append(a); sc.append(end);
}
async function scan(i, sc, L, main, next, my) {
  const c = C[i], hold = el('div', null, 'scan'), wait = el('p', 'Loading the scan…', 'wait'); sc.prepend(hold); hold.append(wait); const p = await where(i); if (my !== turn) return; const W = sc.clientWidth - 24;
  // wide enough to read: at least 11 pixels to a line of print
  const small = p ? Math.max(1, Math.min(20, (wide() ? 13 : 11.5) / (Math.max(p.line, 1.5) / 1000 * W))) : 1, cap = p ? Math.max(p.size[0] / 1.1, 360) : 9e9, wpx = Math.min(W * small, Math.max(cap, Math.min(W, cap))); hold.style.width = wpx + 'px'; wait.remove(); const parts = [];
  c[8].forEach((f, q) => { const d = el('div', null, 'part'), m = el('img'); m.alt = q ? 'The clipping, continued' : 'Scan of the clipping'; if (p) d.style.aspectRatio = '1/' + p.tall[q]; m.onload = () => d.classList.add('ok'); SRC.scan(i, f).then(s => { m.src = s; }); d.append(m); hold.append(d); parts.push(d); }); if (!p) return; let aim = null;
  for (const [a, len, k] of L) { const f = token(TX[i], a), z = token(TX[i], a + len - 1); let R = null; const rs = []; for (let w = f; w <= z; w++) { const b = p.word.get(w); if (!b) continue; if (R && R[0] === b[0] && R[2] === b[2] && b[1] > R[1]) R[3] = b[1] + b[3] - R[1]; else { R = b.slice(); rs.push(R); } }
    for (const [q, x, y, w, h] of rs) { const on = k === S.k || k === S.j, T = p.tall[q] * 1000, e = on ? el('i', null, 'hl' + (k === S.j ? ' two' : '')) : btn(null, () => next(k), 'ln', 'Follow ' + K[k][NAME]); if (!on) { e.title = K[k][NAME]; e.tabIndex = -1; } e.style.cssText = 'left:' + (x - 3) / 10 + '%;top:' + (y - h * .14) / T * 100 + '%;width:' + (w + 6) / 10 + '%;height:' + h * 1.28 / T * 100 + '%'; parts[q].append(e); if (on && (!aim || k === S.k && aim.classList.contains('two'))) aim = e; } }
  if (aim) { const z = () => { const r = aim.getBoundingClientRect(), s = sc.getBoundingClientRect(); sc.scrollTop += r.top - s.top - sc.clientHeight * .38; sc.scrollLeft += r.left + r.width / 2 - s.left - sc.clientWidth / 2; }; requestAnimationFrame(z); aim.classList.add('ping'); } else if (S.k != null && main == null) hold.before(el('p', 'This clipping is about ' + thing(S.k)[NAME] + ', but the name is missing or spelled another way.', 'nb'));
  else if (main && !aim) { // too faint to mark: go to the nearest word that could be read
    const f = token(TX[i], main[0]); let b = null; for (let d = 1; d < 60 && !b; d++) b = p.word.get(f - d) || p.word.get(f + d);
    if (b) { const T = p.tall[b[0]] * 1000, e = el('i', null, 'by'); e.style.cssText = 'left:' + Math.max(0, b[1] + b[3] / 2 - p.line * 10) / 10 + '%;top:' + (b[2] - b[4] * 2.5) / T * 100 + '%;width:' + Math.min(100, p.line * 2) + '%;height:' + b[4] * 6 / T * 100 + '%'; parts[b[0]].append(e); requestAnimationFrame(() => { const r = e.getBoundingClientRect(), s = sc.getBoundingClientRect(); sc.scrollTop += r.top - s.top - sc.clientHeight * .3; sc.scrollLeft += r.left + r.width / 2 - s.left - sc.clientWidth / 2; }); }
    hold.before(el('p', (b ? 'The print is hard to read here. The words are close to the dashed box.' : 'The print is too faint to mark.') + ' “Plain text” shows them clearly.', 'nb stay'));
  }
}

/* the ropes on a map */
const panel = $('panel'), shut = () => { if (!panel.hidden) { panel.hidden = true; } };
function ropes() {
  const x = btn('×', () => { shut(); $('say').querySelector('button').focus(); }, 'x', 'Close'), hd = el('div', null, 'hd'), mp = el('div', null, 'rmap'); hd.append(el('h2', 'The ropes'), x); const far = D.ropes.filter(r => r[3].length > 1).length;
  panel.replaceChildren(hd, el('p', num(far) + ' of these ' + D.ropes.length + ' ropes crossed a county line. Select a rope to see its route, or a name to follow that person.'), mp);
  const map = on => {
    let b = D.box.slice(); const pts = on == null ? [] : D.ropes[on][3].map(w => D.cen[w[0]]).filter(Boolean); if (pts.length) { const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), w = Math.min(b[2], Math.max(330, (x1 - x0) * 1.9, (y1 - y0) * 1.7 * b[2] / b[3])), h = w * b[3] / b[2]; b = [Math.max(0, Math.min(D.box[2] - w, (x0 + x1 - w) / 2)), Math.max(0, Math.min(D.box[3] - h, (y0 + y1 - h) / 2)), w, h]; }
    const k = b[2] / 440; let h = '<svg viewBox="' + b.join(' ') + '" role="img" aria-label="Map of the counties that shared ropes"><path d="' + D.land + '" fill="#dcd6c4" stroke="#f2eee3" stroke-width="' + .8 * k + '"/>', lab = ''; const set = [], hits = q => set.some(z => q[0] < z[2] && q[2] > z[0] && q[1] < z[3] && q[3] > z[1]); pts.forEach(p => set.push([p[0] - 5 * k, p[1] - 5 * k, p[0] + 5 * k, p[1] + 5 * k]));
    D.ropes.forEach((r, ri) => { const w = r[3]; if (ri !== on && (w.length < 2 || on != null)) return; const c = ri === on ? '#a3281a' : '#8a6a1c'; w.forEach(([f, name, q], i) => { const p = D.cen[f]; if (!p) return; if (i) { const a = D.cen[w[i - 1][0]], mx = (a[0] + p[0]) / 2 - (p[1] - a[1]) * .22, my = (a[1] + p[1]) / 2 + (p[0] - a[0]) * .22; h += '<path d="M' + a + 'Q' + mx + ' ' + my + ' ' + p + '" fill="none" stroke="' + c + '" stroke-width="' + (ri === on ? 2.6 : 2) * k + '" opacity=".9"' + (q ? ' stroke-dasharray="' + 6 * k + ' ' + 4 * k + '"' : '') + '/>'; } h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + 4.5 * k + '" fill="' + c + '"/>';
      if (ri === on && w.findIndex(z => z[0] === f) === i) { const t = (w.length > 1 ? w.map((z, j) => z[0] === f ? j + 1 : 0).filter(Boolean).join(', ') + ' ' : '') + name.replace(/ (City|County)$/, ''), L = t.length * 7.6 * k, F = 16 * k; let best = null; for (const [dx, dy] of [[9, 5], [-9, 5], [-1, -10], [-1, 22], [9, -9], [-9, -9], [9, 20], [-9, 20]]) { const x = p[0] + (dx > 1 ? dx * k : dx < -1 ? dx * k - L : -L / 2), y = p[1] + dy * k, q = [x, y - F * .8, x + L, y + F * .25]; if (x < b[0] || x + L > b[0] + b[2]) continue; if (!best) best = [x, y, q]; if (!hits(q)) { best = [x, y, q]; break; } } if (best) { set.push(best[2]); lab += '<text x="' + best[0] + '" y="' + best[1] + '" font-size="' + F + '" font-family="Ser,Georgia,serif" font-weight="600" fill="#1b2226" stroke="#e9e4d5" stroke-width="' + 4 * k + '" paint-order="stroke">' + t + '</text>'; } } }); }); mp.innerHTML = h + lab + '</svg>';
  }; map(null);
  D.ropes.forEach(([t, l, note], ri) => { const b = el('div', null, 'rp'), h = el('h3'), tb = btn(t, () => { panel.querySelectorAll('h3 button').forEach(z => z.setAttribute('aria-pressed', z === tb)); map(ri); }), row = el('div'); h.append(tb); b.append(h); l.forEach(([k, y, q]) => { const z = btn(K[k][NAME], () => follow(k, S)); z.append(el('small', y + (q ? ', probably' : ''))); row.append(z); }); b.append(row); if (note) b.append(el('p', note)); panel.append(b); }); panel.hidden = false; panel.scrollTop = 0; x.focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) panel.querySelector('.x').click(); else if (e.key === 'Escape' && S.v === 'clip') back(); else if (S.v === 'clip' && !/INPUT/.test(e.target.tagName) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const b = $('paper').querySelectorAll('.nv button'); if (b.length) b[e.key === 'ArrowLeft' ? 0 : 1].click(); } });
let rz, lw = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth === lw && S.v === 'home') return; const w = lw !== innerWidth; lw = innerWidth; if (S.v === 'home') wall(); else if (w) { nodes.forEach(q => { q.e.remove(); q.l.remove(); }); nodes = []; render({}); } else if (!$('web').hidden) { web.again = true; web({}); } }, 160); });
below(); document.fonts.ready.then(() => { wall(); arrive(); });
(window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => text().catch(() => 0));
})();

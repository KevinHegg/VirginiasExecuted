/* The wall of clippings. Three depths, and the reader decides when to go down one:
   1. Look. Slide the glass over every clipping. Stop, and read one.
   2. Notice. Choose a word, and its clippings light up on the wall.
   3. Connect. In the web of words, everything is a node and the articles are the strings between them.
   What is being followed is marked wherever it appears, on the scan as well as in the words.
   Data comes from tools/build_wall.py and tools/wall_marks.py. */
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
const spread = K.map(k => reports(k[IDS])), ALL = reports(C.map((c, i) => i));
const bySlug = {}; K.forEach((k, j) => { let s = slug(k[NAME]); if (s in bySlug) s += '-' + k[KIND]; if (!(s in bySlug)) bySlug[s] = j; k.slug = s; });
const people = K.map((k, j) => j).filter(j => K[j][KIND] === 'c');
const personOf = c => c[4].map(p => K[p]); // the first things are the people executed, in the order the clippings number them

/* files */
const SRC = window.WALL_SRC || { scan: (i, f) => Promise.resolve(f), marks: i => fetch('data/wall-pos/' + C[i][0] + '.json').then(r => { if (!r.ok) throw r.status; return r.json(); }) };
let TX = null, MK = null, loading = null;
const text = () => loading || (loading = new Promise((yes, no) => { const s = el('script'); s.src = 'data/wall-text.js?v=2029d'; s.onload = () => { TX = window.WALL_TEXT.text; MK = window.WALL_TEXT.marks; yes(); }; s.onerror = () => { loading = null; no(); }; document.head.append(s); }));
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
const hash = s => s.v === 'find' ? '#search' : s.v === 'home' ? (s.k == null ? '#' : '#' + link(s.k).replace(/^follow/, 'light') + (typeof s.k === 'string' ? '&light=1' : '')) : s.v === 'clip' ? '#clip=' + C[s.i][0] + (s.k != null ? '&' + link(s.k) : '') : '#' + link(s.k) + (s.j != null ? '&with=' + thing(s.j).slug : '');
const link = k => typeof k === 'string' ? 'find=' + encodeURIComponent(k.slice(2)) : 'follow=' + K[k].slug;
function go(s, swap) {
  s.d = swap ? S.d || 0 : (S.d || 0) + 1; if (!swap) stack.push(S);
  try { if (own) history[swap ? 'replaceState' : 'pushState'](s, '', hash(s)); } catch (_) { own = false; }
  const was = S; S = s; render(was);
}
function keep() {}
function back() { if (!S.d) return go({ v: 'home' }, true); if (own) history.back(); else { const was = S; S = stack.pop() || { v: 'home' }; render(was); } }
$('shade').onclick = () => close();
addEventListener('popstate', e => { if (e.state && e.state.v) { const was = S; stack.pop(); S = e.state; ready(S).then(() => render(was)); } else arrive(); });
const ready = s => s.k == null && s.v !== 'clip' ? Promise.resolve() : text();
const follow = (k, from) => text().then(() => { keep(); go({ v: 'web', k, path: from ? [...(S.path || []), from.k].filter((x, q, a) => x != null && x !== k && a.lastIndexOf(x) === q).slice(-6) : [] }); });
const open = (i, k = null, j = null) => text().then(() => { keep(); go({ v: 'clip', i, k, j, path: S.path || [], base: under_(S) === 'web' ? 'web' : 'home' }); });
const close = () => S.d ? back() : go({ v: under_(S), k: S.k, j: S.j, path: S.path }, true);

function arrive() {
  const h = new URLSearchParams(location.hash.slice(1)), f = h.get('light') || h.get('follow') || h.get('person') || h.get('story'), k = f in bySlug ? bySlug[f] : h.get('find') ? 'q:' + h.get('find') : null;
  const i = h.get('clip') ? C.findIndex(c => c[0] === h.get('clip')) : -1, w = h.get('with');
  const s = i >= 0 ? { v: 'clip', i, k, j: null, path: [], base: 'home' } : h.has('search') ? { v: 'find' } : k != null && (h.has('light') || h.has('story')) ? { v: 'home', k } : k != null ? { v: 'web', k, j: w in bySlug ? bySlug[w] : null, path: [] } : { v: 'home' };
  ready(s).then(() => { if (typeof s.k === 'string' && !thing(s.k)[IDS].length) { s.v = 'home'; s.k = null; } go(s, true); });
}

const under_ = s => s.v === 'clip' ? s.base || 'home' : s.v; // a clipping opens on top of the wall or the web, which stays as it was
const line_foot = v => { if ($('foot').parentNode !== $(v)) $(v).append($('foot')); }; // the moving line is under both
function render(was = {}) {
  const v = under_(S), pop = S.v === 'clip', same = under_(was) === v && was.k === S.k && was.j === S.j; hideHints(); shut(); body.dataset.v = v;
  for (const x of ['home', 'find', 'web']) $(x).hidden = v !== x; $('list').hidden = v !== 'web'; $('paper').hidden = $('shade').hidden = !pop; for (const x of ['bar', 'home', 'find', 'web', 'list']) $(x).inert = pop; bar();
  if (pop && v === 'home') at = S.i;
  if (v === 'home') { line_foot('home'); home(); } else if (v === 'find') { if (!$('more').firstChild) below(); if (!TOUCH) Q.focus(); }
  else if (!same) { line_foot('web'); foot(); say(); list(); web(was); }
  if (pop) paper(was); else if (was.v === 'clip') { turn++; $('paper').replaceChildren(); if (v === 'home') cv.focus({ preventScroll: true }); }
}
function bar() {
  const b = $('bar'), v = under_(S); b.replaceChildren(); if (v === 'find') { b.append(btn('‹', back, 'bk', 'Back')); const p = el('nav', null, 'trail'); p.append(btn('The wall', () => go({ v: 'home', k: null })), el('span', 'Search', 'now')); b.append(p); return; }
  const a = el('a', '←', 'home'), sg = el('div', null, 'seg two'); a.href = 'index.html'; a.setAttribute('aria-label', 'Back to Virginia’s Executed'); a.append(el('span', 'Virginia’s Executed'));
  [['Wall', 'home', () => go({ v: 'home', k: null })], ['Connections', 'web', connect]].forEach(([t, m, f]) => { const x = btn(t, () => { if (v !== m) f(); }); x.setAttribute('aria-pressed', v === m); sg.append(x); }); b.append(a, sg, btn('Search', () => go({ v: 'find' }), 'b go_'));
}
const connect = () => text().then(() => { if (under_(S) === 'home' && S.k != null && thing(S.k)[KIND] !== 's') return gather(); const l = at >= 0 ? links(at).map(x => x[2]).filter(k => typeof k === 'number' && K[k][KIND] !== 's' && spread[k] > 1) : [], k = S.k ?? lamp ?? l[0] ?? (at >= 0 && C[at][4][0]) ?? CUR[0][0]; go({ v: 'web', k: typeof k === 'number' && K[k][KIND] === 's' ? l[0] ?? CUR[0][0] : k, j: null, path: [] }); }); // from the wall into the web, starting with the word being read

/* the wall and the glass */
const cv = $('wall'), over = $('over'), g = cv.getContext('2d'), o = over.getContext('2d'), stage = $('stage'), read = $('read'), grip = $('grip'), tip = $('tip');
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const sheet = new Image(); sheet.onload = () => { if (under_(S) === 'home') size(true); }; sheet.src = 'img/wall/thumbs.webp';
const land = new Path2D(D.land), sheets = {}, recent = [];
function top(i) { const k = i / D.sr[1] | 0; let m = sheets[k]; if (!m) { m = sheets[k] = new Image(); m.onload = () => { m.ok = 1; if (under_(S) === 'home' && at >= 0 && (at / D.sr[1] | 0) === k) crop(); }; m.src = 'img/wall/r/' + k + '.webp'; recent.push(k); if (recent.length > 6) delete sheets[recent.shift()]; } return m; }
let W = 0, H = 0, mode = 'date', cur = [], to = [], anim = 0, marks = [], lit = null, at = -1, eye = null, mouse = null, held = false, drag = null, mapT = [1, 0, 0], touched = false, halo = null;
const off = [el('canvas'), el('canvas')];
function layout() {
  marks = []; const r = Array(n);
  if (mode === 'date') {
    const L = W < 600 ? 34 : 50, gp = W < 600 ? 1 : 2, run = h => { let x = L, y = 0, row = 0; const q = []; for (let i = 0; i < n; i++) { const w = C[i][7] / D.th * h; if (x + w > W - 4 && x > L) { x = L; y += h + gp; row++; } q[i] = [x, y, w, h, row]; x += w + gp; } return [q, y + h]; };
    let a = 4, b = 150; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; run(m)[1] <= H ? a = m : b = m; } const q = run(a)[0]; let row = -1, said = '', y0 = -99;
    q.forEach((z, i) => { if (z[4] === row) return; row = z[4]; const y = C[i][1].slice(0, 4); if (y !== said && z[1] - y0 > 15) { marks.push([L - 6, z[1] + Math.min(z[3] / 2 + 4, 14), y, 'right']); said = y; y0 = z[1]; } }); return q;
  }
  const small = W < 700, b = D.box, s = Math.min((W - 16) / b[2], H * (small ? .7 : .82) / b[3]), ox = (W - b[2] * s) / 2, q = small ? 5 : 9, oy = Math.max(6, (H - b[3] * s - (small ? 60 : 90)) * .42), heap = {}, rest = []; mapT = [s, ox, oy];
  C.forEach((c, i) => { const p = D.cen[c[11]]; if (!p) return rest.push(i); (heap[p] = heap[p] || []).push(i); });
  for (const k in heap) { const [px, py] = k.split(',').map(Number), l = heap[k], w = Math.ceil(Math.sqrt(l.length)); l.forEach((i, j) => { r[i] = [ox + px * s + (j % w - w / 2) * q, oy + py * s + ((j / w | 0) - w / 2) * q, q - 1, q - 1]; }); }
  const y = oy + b[3] * s + (small ? 20 : 32), per = Math.floor((W - 24) / q); rest.forEach((i, j) => { r[i] = [12 + j % per * q, y + (j / per | 0) * q, q - 1, q - 1]; }); marks.push([12, y - 7, num(rest.length) + ' about laws, the Board or other people', 'left']); return r;
}
function tile(x, i, al) { const a = cur[i], c = C[i], sw = Math.min(c[7], D.th * a[2] / a[3]), sh = Math.min(D.th, sw * a[3] / a[2]); x.globalAlpha = al; x.drawImage(sheet, c[5], c[6], sw, sh, a[0], a[1], a[2], a[3]); x.globalAlpha = 1; }
function ground(x) { x.setTransform(DPR, 0, 0, DPR, 0, 0); x.fillStyle = '#151b1f'; x.fillRect(0, 0, W, H); if (mode === 'place') { x.save(); x.translate(mapT[1], mapT[2]); x.scale(mapT[0], mapT[0]); x.fillStyle = '#232c31'; x.strokeStyle = '#3c484e'; x.lineWidth = .7 / mapT[0]; x.fill(land); x.stroke(land); x.restore(); } x.font = (W < 600 ? 12 : 14) + 'px Ser,Georgia,serif'; x.fillStyle = '#b3b6ad'; for (const m of marks) { x.textAlign = m[3]; x.fillText(m[2], m[0], m[1]); } }
function bake() { off.forEach((c, k) => { c.width = W * DPR; c.height = H * DPR; const x = c.getContext('2d'); ground(x); for (let i = 0; i < n; i++) tile(x, i, k ? .2 : 1); }); }
function shine(x) { if (!lit) return; x.fillStyle = '#f2c14e'; lit.forEach(i => { const a = cur[i], b = mode === 'date' ? 2 : 1; x.fillRect(a[0] - b, a[1] - b, a[2] + b * 2, a[3] + b * 2); }); lit.forEach(i => tile(x, i, 1)); }
function draw() { if (anim) { ground(g); for (let i = 0; i < n; i++) tile(g, i, lit ? .2 : 1); shine(g); return; } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off[lit ? 1 : 0], 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0); shine(g); }
const mid = i => ({ x: cur[i][0] + cur[i][2] / 2, y: cur[i][1] + cur[i][3] / 2 });
function size(force) {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || !sheet.complete || !sheet.naturalWidth) return; if (!force && w === W && h === H) { draw(); glass(); return; } W = w; H = h;
  for (const c of [cv, over]) { c.width = W * DPR; c.height = H * DPR; } to = layout(); cur = to.map(a => a.slice()); if (at >= 0) eye = mid(at); bake(); draw(); glass();
}
function arrange(m) {
  if (m === mode || anim) return; mode = m; awake(); hint(''); swap(); const from = cur.map(a => a.slice()); to = layout(); const done = () => { cur = to.map(a => a.slice()); anim = 0; if (at >= 0) eye = mid(at); bake(); draw(); glass(); }; if (calm) return done();
  const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 1100), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) cur[i][j] = from[i][j] + (to[i][j] - from[i][j]) * e; if (k < 1) { anim = requestAnimationFrame(step); draw(); o.clearRect(0, 0, over.width, over.height); } else done(); }; anim = requestAnimationFrame(step);
}
const gap = (i, x, y) => { const a = cur[i]; return Math.hypot(Math.max(a[0] - x, 0, x - a[0] - a[2]), Math.max(a[1] - y, 0, y - a[1] - a[3])); };
function under(x, y) { let b = -1, d = 1e9; for (const i of lit || C.keys()) { const q = gap(i, x, y); if (q < d) { d = q; b = i; if (!q) break; } } return d < (lit ? 60 : 30) ? b : -1; }

/* The glass. On a touch screen it hangs from a handle, so a thumb never covers what it is over. */
const AX = 40, O1 = 100, O2 = 70, R = TOUCH ? 44 : 56; let Z = 3;
const toEye = (x, y) => ({ x: Math.max(0, Math.min(W, (x - AX) / (1 - 2 * AX / W))), y: Math.max(0, Math.min(H - 3, (y - O1) / (1 - (O1 - O2) / H))) }), toGrip = e => ({ x: e.x + AX * (1 - 2 * e.x / W), y: e.y + O1 - (O1 - O2) * e.y / H });
function glass() {
  o.setTransform(DPR, 0, 0, DPR, 0, 0); o.clearRect(0, 0, W, H); if (anim || !cur.length) return; const p = eye; if (halo && !lit) { const b = mode === 'date' ? 1.5 : 1; o.fillStyle = '#f2c14e'; halo.forEach(i => { const q = cur[i]; o.fillRect(q[0] - b, q[1] - b, q[2] + b * 2, q[3] + b * 2); }); halo.forEach(i => tile(o, i, 1)); } grip.hidden = !TOUCH || !p; if (!p) return; Z = mode === 'place' ? (W < 700 ? 6 : 4.5) : TOUCH ? 3.2 : 2.5; const a = at >= 0 ? cur[at] : null;
  let fx = p.x, fy = p.y; if (a && !drag && !mouse) { fx = a[0] + a[2] / 2; fy = a[1] + a[3] / 2; } const cx = Math.max(R + 4, Math.min(W - R - 4, fx)), cy = Math.max(R + 4, Math.min(H - R - 4, fy));
  if (mode === 'date' && a) { const y = C[at][1].slice(0, 4), w = W < 600 ? 34 : 46, ty = a[1] + a[3] / 2; o.fillStyle = '#151b1f'; o.fillRect(0, ty - 20, w - 1, 40); o.fillStyle = '#f2eee3'; o.fillRect(0, ty - 10, w, 20); o.fillStyle = '#151b1f'; o.font = '600 ' + (W < 600 ? 13 : 16) + 'px Ser,Georgia,serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(y, w / 2, ty + 1); o.textBaseline = 'alphabetic'; }
  if (TOUCH) { let q = drag ? drag.q : toGrip(p); if (!drag && q.y + 30 > H) q = { x: q.x, y: p.y - O1 }; grip.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px)'; for (const [c, w] of [['#0b0f11', 11], ['#f2eee3', 6]]) { o.strokeStyle = c; o.lineWidth = w; o.lineCap = 'round'; o.beginPath(); o.moveTo(cx, cy); o.lineTo(q.x, q.y); o.stroke(); } }
  o.save(); o.beginPath(); o.arc(cx, cy, R, 0, 7); o.fillStyle = '#10161a'; o.fill(); o.clip(); o.imageSmoothingQuality = 'high'; const r = R / Z + 2;
  for (let i = 0; i < n; i++) { const q = cur[i]; if (q[0] > fx + r || q[0] + q[2] < fx - r || q[1] > fy + r || q[1] + q[3] < fy - r) continue; const c = C[i], sw = Math.min(c[7], D.th * q[2] / q[3]), sh = Math.min(D.th, sw * q[3] / q[2]), x = cx + (q[0] - fx) * Z, y = cy + (q[1] - fy) * Z, on = !lit || lit.has(i); if ((lit || halo && halo.has(i)) && on) { o.fillStyle = '#f2c14e'; o.fillRect(x - 3, y - 3, q[2] * Z + 6, q[3] * Z + 6); } o.globalAlpha = on ? 1 : .3; o.drawImage(sheet, c[5], c[6], sw, sh, x, y, q[2] * Z, q[3] * Z); o.globalAlpha = 1; }
  if (a) for (const [c, w] of [['#0b0f11', 7], ['#fff', 3]]) { o.strokeStyle = c; o.lineWidth = w; o.strokeRect(cx + (a[0] - fx) * Z - 1, cy + (a[1] - fy) * Z - 1, a[2] * Z + 2, a[3] * Z + 2); }
  o.restore(); for (const [c, w] of [['#0b0f11', 9], ['#f2eee3', held ? 6 : 4]]) { o.strokeStyle = c; o.lineWidth = w; o.beginPath(); o.arc(cx, cy, R + 2, 0, 7); o.stroke(); }
}

/* above the wall: the clipping under the glass, and once the glass stops, a sentence from it */
let rest = 0;
function show(moving) {
  clearTimeout(rest); if (at < 0) return; const c = C[at], w = who(c), p = personOf(c); let v = read.querySelector('#top');
  if (!v) { read.replaceChildren(); const t = el('button', null, 'tt'); t.id = 'name'; t.type = 'button'; t.onclick = () => into(); v = btn(null, () => into(), '', 'Read this clipping'); v.id = 'top'; v.append(el('canvas')); const q = el('p', null, 'tale'); q.id = 'tale'; const w_ = el('div', null, 'with'); w_.id = 'with'; read.append(t, v, q, w_); pulls(v); }
  const t = $('name'); t.replaceChildren(el('b', w || c[2]), el('span', (innerWidth < 700 ? date(c[1]).replace(/^(\w{3})\w{2,}/, '$1') : date(c[1])) + (mode === 'place' && p.length && p[0][ABOUT].includes(', ') ? ', ' + p[0][ABOUT].split(', ')[1] : '') + (w ? ', ' + c[2] : '')), el('em', 'Read it')); if (wide() && p.length === 1) t.children[1].append(el('br'), p[0][ABOUT][0].toUpperCase() + p[0][ABOUT].slice(1)); crop();
  const q = $('tale'); q.classList.add('wait'); $('with').classList.add('wait'); halo = null; if (moving) rest = setTimeout(tale, 130); else tale();
}
function crop() {
  const v = $('top') && $('top').querySelector('canvas'); if (!v) return; const m = top(at), [w, h, own] = D.strip[at], c = C[at]; if (v.of !== at) { v.of = at; v.hidden = false; $('top').querySelectorAll('img').forEach(x => x.remove()); } v.width = w; v.height = h; const x = v.getContext('2d'); if (m.ok) x.drawImage(m, 0, at % D.sr[1] * D.sr[0], w, h, 0, 0, w, h); else x.drawImage(sheet, c[5], c[6], c[7], D.th, 0, 0, w, w * D.th / c[7]); v.style.width = Math.min(v.parentNode.clientWidth, Math.max(240, own / 1.5)) + 'px'; top(Math.min(n - 1, at + D.sr[1]));
}
const RARE = k => (K[k][KIND] === 't' ? (K[k][FRONT] ? 1.7 : 1) : .12) / Math.pow(spread[k], .55);
const CUR = D.curios, curio = k => CUR.find(c => c[0] === k);
function best(i) { // where to begin reading: the words of a story if one uses this clipping, or else the sentence with the least usual things in it
  if (S.k != null) { const o_ = curio(S.k); if (o_ && o_[2] === i) return [o_[3], o_[4]]; const l = inBody(i, S.k); if (l.length) return l[0]; } const m = MK[i], l = []; for (let q = 0; q < m.length; q += 3) { if (K[m[q + 2]][KIND] === 's') return [m[q], m[q + 1]]; l.push([m[q], m[q + 1], m[q + 2]]); }
  const t = TX[i], plain = ([a, z]) => { const w = t.slice(Math.max(0, a - 50), a + z + 50); return (w.match(/\p{Lu}/gu) || []).length < (w.match(/\p{Ll}/gu) || []).length * .2; }; let b = null, v = 0; for (const x of l) { const s = l.reduce((a, y) => a + (Math.abs(y[0] - x[0]) < 70 ? RARE(y[2]) : 0), 0) * (plain(x) ? 1 : .35); if (s > v) { v = s; b = x; } } return b;
}
const word_ = (t, k) => { const a = el('a', t, 'w'); a.href = '#light=' + K[k].slug; a.title = 'Light up ' + K[k][NAME]; a.onclick = e => { e.preventDefault(); light(k); }; return a; };
let lamp = null; // the one word whose other clippings are lit on the wall
const lampOf = (m, l) => { const ok = k => typeof k === 'number' && K[k][KIND] !== 's' && spread[k] > 1; return m && ok(m[2]) && l.includes(m[2]) ? m[2] : l.filter(ok).sort((a, b) => RARE(b) - RARE(a))[0] ?? null; };
function tale() {
  const q = $('tale'), i = at; if (!q || i < 0) return; if (!TX) { text().then(() => { if (at === i && under_(S) === 'home') tale(); }); return; } const t = TX[i], m = best(i), room = wide() ? 330 : innerHeight < 620 ? 78 : 118, before = S.k != null && !wide() ? 34 : Math.min(90, room * .5 | 0); let a = 0, z;
  if (m) { const lo = Math.max(0, m[0] - before), s = stops(t.slice(lo, m[0]) + 'A').pop(); a = s ? lo + s[1] : lo ? t.indexOf(' ', lo) + 1 : 0; if (a > m[0]) a = m[0]; }
  z = Math.min(t.length, a + room); if (z < t.length) { const s = stops(t.slice(a, z + 12)).pop(), e = s ? a + s[0] : 0; z = e > a + room * .5 && (!m || e >= m[0] + Math.min(m[1], 40)) ? e : t.lastIndexOf(' ', z); }
  q.replaceChildren(); q.classList.remove('wait'); let c = a; if (a && !/[.?!”"] $/.test(t.slice(a - 2, a))) q.append('…'); const L = S.k != null && K[S.k] && K[S.k][KIND] === 's' ? mentions(i, S.k).map(x => [...x, S.k]) : links(i); const odd = L.filter(x => x[0] >= a && x[0] < z), few = odd.filter(x => x[2] === S.k || 'tc'.includes(K[x[2]][KIND])).sort((x, y) => RARE(y[2]) - RARE(x[2])).slice(0, wide() ? 4 : 2), some = new Set(few.length ? few : odd.slice(0, 1));
  lamp = lit ? null : lampOf(m, [...some].map(x => x[2])); linked(i, [...some].map(x => x[2])); for (const x of L) { const [p, len, k] = x; if (!some.has(x) && k !== S.k || p < c || p >= z) continue; const e = Math.min(p + len, z); q.append(t.slice(c, p)); const y = k === S.k ? el('mark', t.slice(p, e)) : word_(t.slice(p, e), k); if (k === lamp) y.classList.add('lamp'); q.append(y); c = e; } q.append(t.slice(c, z)); if (z < t.length && !/[.?!]["”]?$/.test(t.slice(0, z))) q.append('…');
  if (wide()) whole(i);
}
async function whole(i) { // a wide screen has room for the clipping itself, in place of the strip
  if (D.strip[i][2] > 1500) return; const m = await SRC.scan(i, C[i][8][0]).then(load).catch(() => null), v = $('top'); if (!m || at !== i || !v) return; m.alt = ''; v.querySelectorAll('img').forEach(x => x.remove()); v.firstChild.hidden = true; v.append(m);
}
function linked(i, said) { // the words in this clipping that would gather round it, and on the wall every other clipping they lead to
  const w = $('with'), l = [...new Set([...said, ...links(i).map(x => x[2]), ...of[i]])].filter(k => typeof k === 'number' && k !== S.k && spread[k] > 1 && K[k][KIND] !== 's' && !personOf(C[i]).slice(0, 2).includes(K[k])).sort((a, b) => worth(a) - worth(b));
  w.classList.remove('wait'); w.scrollLeft = 0; if (lamp == null && !lit && l.length) lamp = l[0]; const rest_ = l.filter(k => k !== lamp && !said.includes(k)).slice(0, 7), others = lamp == null ? 0 : K[lamp][IDS].length - 1;
  w.replaceChildren(...rest_.map(k => word_(K[k][NAME], k))); if (lamp != null) { const a = word_(K[lamp][NAME], lamp); a.classList.add('lamp'); a.append(el('small', num(others) + (others === 1 ? ' other' : ' others'))); w.prepend(a); }
  halo = lamp == null || lit ? null : new Set(K[lamp][IDS].filter(q => q !== i)); glass();
}
function readAt(i, moving) { if (i < 0 || i === at) return; at = i; show(moving); }
const into = () => { if (at >= 0) open(at, S.k); };
function pulls(e) { // drag the strip down to open the clipping
  let y0 = null; e.addEventListener('pointerdown', x => { y0 = x.clientY; }); e.addEventListener('pointermove', x => { if (y0 != null && x.clientY - y0 > 36) { y0 = null; into(); } }); for (const u of ['pointerup', 'pointercancel']) e.addEventListener(u, () => { y0 = null; }); }
const tell = () => { if (at < 0) return; const c = C[at]; $('live').textContent = (who(c) || c[2]) + '. ' + c[2] + ', ' + date(c[1]) + '. ' + (TX ? $('tale').textContent : ''); };

/* light a word up without leaving the wall */
const light = (k, i) => text().then(() => { const o_ = curio(k); at = i ?? (S.v === 'clip' || at >= 0 && thing(k)[IDS].includes(at) ? at : o_ ? o_[2] : at); go({ v: 'home', k }); });
const row = () => [...lit].sort((a, b) => a - b);
function step(d) { const l = row(), k = l.indexOf(at); at = l[(k + d + l.length) % l.length]; eye = mid(at); mouse = null; held = true; hint(''); show(); glass(); foot(); tell(); }
/* Under the wall, a line of odd things goes slowly by. Each leads to one clipping. A finger stops it. */
let line_ = null, x0 = 0, idle = 0, tuned = null;
function tune(f) { // the line keeps moving, but what comes next is what shares articles with the chosen word
  const e = [...f.children], n_ = line_.length, o_ = e[0].offsetLeft, seen_ = []; let first = -1; for (let q = 0; q < e.length; q++) { const l = e[q].offsetLeft - o_; if (l + e[q].offsetWidth <= x0) continue; if (l >= x0 + f.clientWidth || seen_.includes(line_[q % n_])) break; if (first < 0) first = q; seen_.push(line_[q % n_]); }
  if (first < 0) return; const tie = new Map(around(S.k).map(x => [x.j, x.v])), after = [...line_.slice(first % n_), ...line_.slice(0, first % n_)].filter(x => !seen_.includes(x)), next_ = after.filter(x => tie.has(x.k) && x.k !== S.k).sort((a, b) => tie.get(b.k) - tie.get(a.k)).slice(0, 12);
  x0 -= e[first].offsetLeft - o_; line_ = [...seen_, ...next_, ...after.filter(x => !next_.includes(x))];
}
function foot() {
  const f = $('foot'); cancelAnimationFrame(raf_);
  if (S.k == null || under_(S) === 'web') { f.className = 'line'; if (!line_) { const l = CUR.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]), p = l.findIndex(c => K[c[0]][NAME] === 'Potatoes'); l.unshift(...l.splice(p, 1)); line_ = l.map(c => { const e = [0, 1].map(q => { const b = btn(null, () => { idle = 0; under_(S) === 'web' ? c[0] !== S.k && follow(c[0], S) : light(c[0], c[2]); }, 'cu'); b.append(el('b', K[c[0]][NAME]), el('span', c[1])); if (q) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } return b; }); return { k: c[0], e }; }); }
    const lay = () => { f.replaceChildren(...line_.map(x => x.e[0]), ...line_.map(x => x.e[1])); f.scrollLeft = x0; }; lay(); if (S.k != null && S.k !== tuned && f.clientWidth) { tuned = S.k; tune(f); lay(); } if (!calm) raf_ = requestAnimationFrame(roll); return; }
  const l = row(), k = l.indexOf(at), t = el('div', null, 'nm'), one = el('div', null, 'r1'); f.className = 'on'; t.append(el('b', thing(S.k)[NAME]), el('span', num(k + 1) + ' of ' + num(l.length))); one.append(btn('×', () => go({ v: 'home' }), 'b sq', 'Show every clipping'), t); if (l.length > 1) one.append(btn('‹', () => step(-1), 'b sq', 'Previous one'), btn('›', () => step(1), 'b sq', 'Next one'));
  f.replaceChildren(one);
}
let raf_ = 0, last_ = 0;
function roll(t) { const f = $('foot'); if (!f.classList.contains('line') || !'home web'.includes(S.v)) return; const dt = Math.min(60, t - (last_ || t)); last_ = t; if (t > idle) { x0 += dt * .052; const half = f.scrollWidth / 2; if (x0 >= half) x0 -= half; f.scrollLeft = x0; } else x0 = f.scrollLeft; raf_ = requestAnimationFrame(roll); }
for (const e of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'focusin', 'pointerenter']) $('foot').addEventListener(e, () => { idle = performance.now() + (e === 'pointerenter' ? 4000 : 3500); }, { passive: true });
function gather() { // the lit clippings draw together, and the web opens where they meet
  const k = S.k; if (anim || k == null) return; if (calm) return void follow(k); const l = row().map(i => [i, cur[i].slice()]), cx = W / 2, cy = H * .3, t0 = performance.now(); hint(''); anim = 1; grip.hidden = true; o.clearRect(0, 0, over.width, over.height); const keep_ = lit;
  const f = t => { const q = Math.min(1, (t - t0) / 520), e = q * q * (3 - 2 * q); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(off[1], 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = 'rgba(16,22,26,' + e * .9 + ')'; g.fillRect(0, 0, W, H); l.forEach(([i, a]) => { cur[i] = [a[0] + (cx - a[2] / 2 - a[0]) * e, a[1] + (cy - a[3] / 2 - a[1]) * e, a[2], a[3]]; }); lit = keep_; shine(g); if (q < 1) requestAnimationFrame(f); else { l.forEach(([i, a]) => { cur[i] = a; }); anim = 0; follow(k); } }; requestAnimationFrame(f);
}
function hint(t) { tip.textContent = t || ''; tip.hidden = !t; tip.classList.toggle('up', !!eye && eye.y > H * .4); } // never under the handle
function swap() { const b = $('swap'); b.textContent = mode === 'date' ? 'By place' : 'By date'; b.onclick = () => arrange(mode === 'date' ? 'place' : 'date'); }
function home() {
  swap();   clearTimeout(rest); const t = thing(S.k); lit = t ? new Set(t[IDS]) : null; held = !!lit; mouse = null; if (lit && !lit.has(at)) at = (curio(S.k) || [])[2] ?? row()[0]; halo = null; foot(); size(); if (at >= 0) eye = cur.length ? mid(at) : null; show(); glass();
  if (t) { const o_ = curio(S.k); hint(S.v === 'clip' ? '' : t[KIND] === 's' ? t[ABOUT] : o_ && o_[2] === at ? o_[1] : ''); } else if (touched) hint('');
  if (at < 0) begin();
}
/* On arrival the glass moves by itself for a while, so nobody has to be told what it does. Any touch stops it. */
let tour = 0;
function begin() {
  if (!cur.length) size(true); if (!cur.length) return void setTimeout(() => { if (under_(S) === 'home' && at < 0) begin(); }, 150);
  const l = []; K.forEach(k => { if (k[KIND] === 's') l.push(...k[IDS]); }); const next = () => l[Math.random() * l.length | 0]; at = next(); eye = mid(at); show(); glass();
  hint((TOUCH ? 'Slide the handle. Stop anywhere to read.' : 'Move over the wall to read. Click to hold, click again to open.') + ' The papers use racist language and describe violence.');
  if (calm) return; let hops = 0;
  const hop = () => { if (touched || S.v !== 'home' || S.k != null || anim || hops++ > 7) return; const a = { ...eye }, i = next(), b = mid(i), t0 = performance.now(); drag = null;
    const go_ = t => { if (touched || S.v !== 'home' || S.k != null) return; const q = Math.min(1, (t - t0) / 1700), e = q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2; eye = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; if (q < 1) { const j = under(eye.x, eye.y); if (j >= 0) readAt(j, true); drift(); tour = requestAnimationFrame(go_); } else { at = i; show(); glass(); tour = setTimeout(hop, 5200); } }; tour = requestAnimationFrame(go_); }; tour = setTimeout(hop, 4200);
}
const drift = () => { mouse = eye; glass(); mouse = null; };
const awake = () => { if (touched) return; touched = true; if (S.k == null) hint(''); };
const at_ = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
function grab(e) { awake(); const p = at_(e); if (!eye) eye = { x: p.x, y: p.y }; const t = toEye(p.x, p.y); drag = { q: p, rx: eye.x - t.x, ry: eye.y - t.y, d: 0, sx: p.x, sy: p.y, moved: false, grip: e.currentTarget === grip }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} }
function pull(e) { if (!drag) return; const p = at_(e); drag.d += Math.hypot(p.x - drag.q.x, p.y - drag.q.y); drag.q = p; if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 7) drag.moved = true; if (!drag.moved) return; hint(''); const t = toEye(p.x, p.y), k = Math.exp(-drag.d / 70); eye = { x: Math.max(0, Math.min(W, t.x + drag.rx * k)), y: Math.max(0, Math.min(H - 3, t.y + drag.ry * k)) }; readAt(under(eye.x, eye.y), true); glass(); }
function drop(e) { if (!drag) return; const q = drag; drag = null; if (!q.moved && !q.grip) { if (at >= 0 && Math.hypot(q.sx - eye.x, q.sy - eye.y) < R) return into(); const i = under(q.sx, q.sy); if (i >= 0) { at = i; show(); } } else if (!q.moved && q.grip) { glass(); return into(); } if (at >= 0) eye = mid(at); glass(); if (S.k != null) foot(); }
for (const x of [grip, cv]) { x.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && x === cv) return; grab(e); e.preventDefault(); }); x.addEventListener('pointermove', pull); x.addEventListener('pointerup', drop); x.addEventListener('pointercancel', () => { drag = null; glass(); }); }
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; awake(); if (held) return; mouse = eye = at_(e); readAt(under(eye.x, eye.y), true); glass(); });
cv.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') return; const p = at_(e), i = under(p.x, p.y); if (held && i === at) return into(); if (i < 0) return; at = i; held = true; mouse = null; eye = mid(at); show(); glass(); if (S.k != null) foot(); });
cv.onpointerleave = e => { if (e.pointerType === 'mouse' && !held && at >= 0) { mouse = null; eye = mid(at); glass(); } };
cv.onkeydown = e => { awake(); const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); if (lit) return step(d); at = Math.max(0, Math.min(n - 1, at + d)); eye = mid(at); mouse = null; show(); glass(); tell(); } else if (e.key === 'Enter') { e.preventDefault(); into(); } else if (e.key === 'Escape') { if (S.k != null) go({ v: 'home' }); else held = false; } };

/* the search page: the stories, and everything there is to follow. Choosing one lights it up on the wall. */
let index = 't';
function below() {
  const m = $('more'); m.replaceChildren(el('h2', 'Stories'), el('p', 'Short trails through the clippings.'));
  const g = el('div', null, 'cards'); K.forEach((k, j) => { if (k[KIND] !== 's') return; const b = btn(null, () => light(j)); b.append(el('b', k[NAME]), el('span', k[ABOUT]), el('small', many(k[IDS].length, 'clipping'))); g.append(b); }); m.append(g);
  const cl = el('div', null, 'cloud'), odd = K.map((k, j) => j).filter(j => K[j][KIND] === 't' && (K[j][FRONT] || curio(j))).map(j => [Math.random(), j]).sort((a, b) => a[0] - b[0]).map(x => x[1]); odd.forEach(j => { const b = btn(K[j][NAME], () => light(j)); b.style.fontSize = (17 + Math.min(24, Math.sqrt(spread[j]) * 3.4)).toFixed(1) + 'px'; if (curio(j)) b.className = 'c'; b.setAttribute('aria-label', K[j][NAME] + ', ' + many(K[j][IDS].length, 'clipping')); cl.append(b); });
  m.prepend(el('h2', 'Odd things'), el('p', 'Ordinary words that turn up in terrible places. The bigger the word, the more clippings.'), cl);
  m.append(el('h2', 'Everything you can follow')); const seg = el('div', null, 'seg'), box = el('div'); m.append(seg, box);
  const put = () => {
    [...seg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === index)); box.replaceChildren(); const L = K.map((k, j) => j).filter(j => K[j][KIND] === index || index === 'p' && K[j][KIND] === 'i');
    const grid = (h, l) => { if (h) box.append(el('h3', h)); const d = el('div', null, 'go'); l.forEach(j => { const b = btn(null, () => light(j)), s = el('span', K[j][NAME]); if (index === 'c' || index === 'p') s.append(el('i', K[j][ABOUT])); b.append(s, el('small', num(K[j][IDS].length))); d.append(b); }); box.append(d); };
    if (index === 't') [...new Set(L.map(j => K[j][ABOUT]))].forEach(h => grid(h, L.filter(j => K[j][ABOUT] === h)));
    else if (index === 'c') { const last = j => K[j][NAME].replace(/,? (Jr|Sr)\.?$/, '').split(' ').pop(); const l = L.sort((a, b) => last(a).localeCompare(last(b)) || K[a][NAME].localeCompare(K[b][NAME])); [...new Set(l.map(j => last(j)[0].toUpperCase()))].forEach(h => grid(h, l.filter(j => last(j)[0].toUpperCase() === h))); }
    else grid('', L.sort((a, b) => K[b][IDS].length - K[a][IDS].length));
  };
  [['t', 'Things'], ['c', 'People executed'], ['p', 'Officials and others'], ['l', 'Places']].forEach(([k, t]) => { const b = btn(t, () => { index = k; put(); }); b.dataset.k = k; seg.append(b); }); put();
}

/* search */
const Q = $('q'), HB = $('hints'); let pick = -1;
const hideHints = () => { HB.hidden = true; Q.setAttribute('aria-expanded', 'false'); pick = -1; };
function hints() {
  const q = Q.value.trim(), s = slug(q); if (s.length < 2) return hideHints();
  const l = K.map((k, j) => [j, k.slug.startsWith(s) ? 2 : ('-' + k.slug).includes('-' + s) ? 1 : 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || spread[b[0]] - spread[a[0]]).slice(0, 7);
  HB.replaceChildren(); const row = (t, a, c, f) => { const b = btn(null, f); b.setAttribute('role', 'option'); const x = el('span', t); if (a) x.append(el('i', a)); b.append(x); if (c != null) b.append(el('small', num(c))); HB.append(b); };
  l.forEach(([j]) => row(K[j][NAME], { t: '', s: 'story' }[K[j][KIND]] ?? K[j][ABOUT], K[j][IDS].length, () => { Q.value = ''; light(j); }));
  if (q.length > 2) row('Every clipping that says “' + q + '”', '', null, () => word(q)); HB.hidden = false; Q.setAttribute('aria-expanded', 'true'); pick = -1;
}
function word(q) { text().then(() => { const k = search(q); if (!k[IDS].length) { HB.replaceChildren(el('p', 'No clipping says “' + q + '”. The papers may spell it another way.')); HB.hidden = false; return; } Q.value = ''; Q.blur(); light('q:' + q); }); }
Q.oninput = hints; Q.onfocus = hints; Q.onkeydown = e => { const b = [...HB.querySelectorAll('button')]; if (e.key === 'Escape') hideHints(); if (HB.hidden || !b.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length; b.forEach((x, i) => x.setAttribute('aria-selected', i === pick)); b[pick].scrollIntoView({ block: 'nearest' }); } };
$('seek').onsubmit = e => { e.preventDefault(); const b = [...HB.querySelectorAll('button')], q = Q.value.trim(); if (pick >= 0) return b[pick].click(); const j = bySlug[slug(q)]; if (j != null) { Q.value = ''; light(j); } else if (q.length > 2) word(q); };
document.addEventListener('pointerdown', e => { if (!$('seek').contains(e.target)) hideHints(); });

/* the web: the thing in the middle and what shares a clipping with it. Things that nearly always come up together, and seldom apart, go first. */
function around(k) {
  const ids = thing(k)[IDS], m = new Map(); ids.forEach(i => of[i].forEach(j => { if (j !== k) (m.get(j) || m.set(j, []).get(j)).push(i); })); const mine = reports(ids);
  return [...m].map(([j, l]) => { const s = reports(l); return { j, n: l.length, s, v: s / Math.sqrt(spread[j] * mine) }; }).filter(x => spread[x.j] > 1 || K[x.j][KIND] === 'c').sort((a, b) => b.v - a.v || spread[b.j] - spread[a.j]);
}
/* The web of words. Every word, name and place is a node, and the articles are the strings between them.
   Choose a node and its closest neighbors spring out of it. The ones you came through stay, so the web grows into your own path.
   D3's force engine moves it: everything can be pulled, and springs back. */
const F = window.d3, net = $('net'), world = $('world'), ropes_ = $('strings'), rx = ropes_.getContext('2d'), nodes = new Map(), beads = new Map();
const TYPE = { t: 'thing', c: 'person', p: 'official', i: 'official', l: 'place' }, HUE = { thing: '#f2c14e', person: '#f2eee3', official: '#b9b7ab', place: '#9fd49a' };
const TURN = { t: 'tctltctp', c: 'tltptltt', l: 'ctctptct', p: 'cltclpct', s: 'ctclctct' }, show_ = { thing: true, person: true, place: true };
let cam = { x: 0, y: 0, z: 1 }, free = false, NW = 0, NH = 0, sim = null, strings = [], more_ = 0, left_ = 0, tick_ = 0;
const allowed = k => K[k][KIND] !== 's' && show_[TYPE[K[k][KIND]] === 'official' ? 'person' : TYPE[K[k][KIND]]];
function kin(k, want) { // the closest things of each kind, taken in turn
  const self = typeof k === 'string' ? slug(k.slice(2)) : '', all = around(k).filter(x => allowed(x.j) && K[x.j].slug !== self), mix = TURN[thing(k)[KIND]] || TURN.t, out = [], left = all.slice();
  for (let q = 0; out.length < want && left.length; q++) { const t = mix[q % mix.length], x = left.find(x => K[x.j][KIND] === t || t === 'p' && K[x.j][KIND] === 'i') || left[0]; out.push(x); left.splice(left.indexOf(x), 1); }
  return [out, left.length];
}
const shared = (a, b) => { const s = new Set(thing(b)[IDS]); return thing(a)[IDS].filter(i => s.has(i)); };
function web(was) {
  const fresh = under_(was) !== 'web' || !nodes.size; if (was.k !== S.k) more_ = 0; NW = net.clientWidth; NH = net.clientHeight; if (!NW || !NH) return;
  const DPR_ = DPR; ropes_.width = NW * DPR_; ropes_.height = NH * DPR_; if (fresh && !nodes.size) cam = { x: 0, y: 0, z: NW < 600 ? .8 : 1 };
  const f = S.k, trail = [...(S.path || []).filter(k => k !== f).slice(-5), f], seenK = new Map(), room = (NW < 600 ? NH < 300 ? 5 : NH < 380 ? 6 : 8 : 12) + more_ * 6; strings = [];
  const tie = (a, b, kind) => { if (a === b || strings.some(l => l.a === a && l.b === b || l.a === b && l.b === a)) return; const ids = shared(a, b); if (ids.length) strings.push({ a, b, ids, s: reports(ids), kind }); };
  const [mine, left] = kin(f, room); left_ = left; if (S.j != null && !mine.some(x => x.j === S.j)) mine.push({ j: S.j });
  seenK.set(f, 'focus'); mine.forEach(x => { seenK.set(x.j, 'near'); tie(f, x.j, 'near'); });
  trail.slice(0, -1).reverse().forEach((k, q) => { if (!seenK.has(k)) seenK.set(k, 'trail'); else if (k !== f) seenK.set(k, 'near trail'); if (q < 4) kin(k, q ? 2 : 4)[0].forEach(x => { if (!seenK.has(x.j)) seenK.set(x.j, 'far'); tie(k, x.j, 'far'); }); });
  trail.forEach((k, q) => { if (q) tie(trail[q - 1], k, 'path'); });
  // strings between the others, where they come up together more than by chance
  const l = [...seenK.keys()], count = {}, cross = []; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { if (l[a] === f || l[b] === f) continue; const s = shared(l[a], l[b]).length; if (s) cross.push([s / Math.sqrt(thing(l[a])[IDS].length * thing(l[b])[IDS].length), l[a], l[b]]); }
  cross.sort((a, b) => b[0] - a[0]).forEach(([v, a, b]) => { if (v > .16 && (count[a] || 0) < 2 && (count[b] || 0) < 2) { count[a] = (count[a] || 0) + 1; count[b] = (count[b] || 0) + 1; tie(a, b, 'cross'); } });
  const from = nodes.get(f) || nodes.get(was.k) || { x: 0, y: 0 }; let turn_ = Math.random() * 6;
  seenK.forEach((role, k) => { let q = nodes.get(k); if (!q || q.out) { if (q) q.e.remove(); const t = thing(k), e = btn(null, null, 'node ' + (TYPE[t[KIND]] || 'thing')); e.append(el('b', t[NAME]), el('small', num(t[IDS].length))); turn_ += 2.4; const p = role === 'far' || role === 'trail' ? from : nodes.get(f) || from; q = { k, e, x: p.x + Math.cos(turn_) * 24, y: p.y + Math.sin(turn_) * 24, vx: 0, vy: 0, a: 0 }; if (k === f && !nodes.size) q.x = q.y = 0; e.onclick = ev => { if (!ev.detail) press(q); }; world.append(e); nodes.set(k, q); }
    q.out = false; q.role = role; q.e.className = 'node ' + (TYPE[thing(k)[KIND]] || 'thing') + ' ' + role + (S.j === k ? ' on' : ''); q.e.setAttribute('aria-current', role === 'focus'); q.e.setAttribute('aria-label', thing(k)[NAME] + ', ' + many(thing(k)[IDS].length, 'clipping')); });
  nodes.forEach((q, k) => { if (!seenK.has(k)) q.out = true; q.w = q.e.offsetWidth; q.h = q.e.offsetHeight; });
  beads.forEach((b, id) => { if (!strings.some(l => l.id_ === id)) { b.remove(); beads.delete(id); } }); beads.forEach(b => b.remove()); beads.clear();
  // a place for each neighbor on an oval the shape of the space, so the web fills it. They are drawn to it, not fixed there.
  const c_ = nodes.get(f), ring = [...nodes.values()].filter(q => !q.out && q.role.startsWith('near')), big = 1 + Math.max(0, ring.length - 8) * .055, ox = (NW > 700 ? 250 : 135) * big, oy = Math.max(80 * big * big, Math.min(ox * 2, ((ox * 2 + 150) * (NH - 58) / (NW - 16) - 36) / 2)), ang = q => Math.atan2((q.y - c_.y) / oy, (q.x - c_.x) / ox);
  ring.map(q => [ang(q), q]).sort((a, b) => a[0] - b[0]).forEach(([a, q], i, l) => { const t = l[0][0] + i * Math.PI * 2 / l.length; q.slot = [Math.cos(t) * ox, Math.sin(t) * oy]; });
  strings.forEach(l => { l.source = nodes.get(l.a); l.target = nodes.get(l.b); const near = l.kind === 'near' || l.kind === 'path' && (l.a === f || l.b === f); l.near = near; const span = (l.source.w + l.target.w) * .33; l.rest = near ? 74 + span : l.kind === 'cross' ? 120 + span : 74 + span; if (NW > 700) l.rest *= 1.4; if (near) { const q = l.a === f ? l.target : l.source; if (q.slot) l.rest = Math.hypot(...q.slot); } if (near) { const o = l.a === f ? l.b : l.a, b = btn(null, null, 'bead' + (S.j === o ? ' on' : ''), many(l.ids.length, 'article') + ' with ' + thing(f)[NAME] + ' and ' + thing(o)[NAME]); b.append(num(l.ids.length)); b.onclick = ev => { if (!ev.detail) pair(o); }; b.o = o; l.bead = b; world.append(b); beads.set(o, b); } });
  const live = [...nodes.values()].filter(q => !q.out); [...nodes.values()].filter(q => q.out).forEach(q => { q.e.classList.add('gone'); setTimeout(() => { if (q.out) { q.e.remove(); if (nodes.get(q.k) === q) nodes.delete(q.k); } }, 350); });
  if (sim) sim.stop(); const tall = NH > NW * .85, focus = nodes.get(f);
  sim = F.forceSimulation(live).velocityDecay(.24).alphaDecay(.026).alphaMin(.004).force('string', F.forceLink(strings).distance(l => l.rest).strength(l => l.near ? .5 : l.kind === 'cross' ? .025 : .32).iterations(2))
    .force('apart', F.forceManyBody().strength(q => q === focus ? -900 : q.role === 'far' ? -260 : -480).distanceMax(520)).force('x', F.forceX(focus.x * .5).strength(tall ? .075 : .02)).force('y', F.forceY(focus.y * .5).strength(tall ? .02 : .075)).force('slot', al => ring.forEach(q => { if (q.fx != null) return; q.vx += (focus.x + q.slot[0] - q.x) * .3 * al; q.vy += (focus.y + q.slot[1] - q.y) * .3 * al; })).force('touch', touch_(live)).stop();
  free = false; if (calm) { for (let q = 0; q < 320; q++) sim.tick(); fit(1); live.forEach(q => { q.a = 1; }); paint(); } else run(); head();
}
function touch_(l) { // words are wide, so they push apart as boxes, not circles
  const f = al => { for (let z = 0; z < 2; z++) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x + b.vx - a.x - a.vx, dy = b.y + b.vy - a.y - a.vy, gap = a.role === 'focus' || b.role === 'focus' ? 42 : 9, ox = (a.w + b.w) / 2 + gap - Math.abs(dx), oy = (a.h + b.h) / 2 + gap - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; const wa = a.role === 'focus' ? .15 : .5, wb = b.role === 'focus' ? .15 : .5; if (ox < oy) { const p = (dx < 0 ? -ox : ox) * .7; a.vx -= p * wa; b.vx += p * wb; } else { const p = (dy < 0 ? -oy : oy) * .7; a.vy -= p * wa; b.vy += p * wb; } } }; return f;
}
function run() { cancelAnimationFrame(tick_); const step = () => { if (under_(S) !== 'web') return; if (sim.alpha() > .004) sim.tick(); const still = fit(.09); let on = sim.alpha() > .004 || !still || !!held_; nodes.forEach(q => { const t = q.out ? 0 : 1; q.a += (t - q.a) * .16; if (Math.abs(t - q.a) > .02) on = true; }); paint(); if (on) tick_ = requestAnimationFrame(step); }; tick_ = requestAnimationFrame(step); }
const stir = a => { sim.alpha(Math.max(sim.alpha(), a)); run(); };
function fit(e) { // the view follows the chosen word and what is tied to it, until a finger moves it
  if (free) return true; const l = [...nodes.values()].filter(q => !q.out && q.role !== 'far' && q.role !== 'trail'); if (!l.length) return true; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of l) { x0 = Math.min(x0, q.x - q.w / 2); x1 = Math.max(x1, q.x + q.w / 2); y0 = Math.min(y0, q.y - q.h / 2); y1 = Math.max(y1, q.y + q.h / 2); }
  const top_ = 48, low = 10, z = Math.max(.5, Math.min(1.15, (NW - 16) / (x1 - x0), (NH - top_ - low) / (y1 - y0))), t = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (top_ - low) / 2 / z, z }; const d = Math.abs(t.x - cam.x) + Math.abs(t.y - cam.y) + Math.abs(t.z - cam.z) * 200; for (const c of 'xyz') cam[c] += (t[c] - cam[c]) * e; return d < .8;
}
function paint() {
  $('reset').hidden = !free || !!(held_ && held_.q);
  world.style.transform = 'translate(' + NW / 2 + 'px,' + NH / 2 + 'px) scale(' + cam.z + ') translate(' + -cam.x + 'px,' + -cam.y + 'px)';
  nodes.forEach(q => { q.e.style.transform = 'translate(' + (q.x - q.w / 2).toFixed(1) + 'px,' + (q.y - q.h / 2).toFixed(1) + 'px)'; q.e.style.opacity = q.a.toFixed(2); });
  const x = rx, X = v => (v - cam.x) * cam.z + NW / 2, Y = v => (v - cam.y) * cam.z + NH / 2; x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, NW, NH); x.lineCap = 'round'; const live = [...nodes.values()].filter(q => !q.out), put = [];
  for (const l of strings) { const a = l.source, b = l.target, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, pull = Math.max(.4, Math.min(1.35, l.rest / len)), slack = Math.max(0, l.rest * 1.06 - len) * .55 + Math.min(9, Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy)) * .8, nx = -dy / len, ny = dx / len, s = (l.a > l.b ? 1 : -1) * slack, mx = (a.x + b.x) / 2 + nx * s, my = (a.y + b.y) / 2 + ny * s, o = l.a === S.k ? l.b : l.a, on = l.near && S.j === o;
    x.strokeStyle = on ? '#8fd3ee' : l.near || l.kind === 'path' ? '#f2c14e' : '#8c989d'; x.globalAlpha = Math.min(a.a, b.a) * (on ? 1 : l.near ? S.j != null ? .35 : .85 : l.kind === 'path' ? .7 : l.kind === 'far' ? .45 : .28); x.lineWidth = Math.max(.8, (on ? 3 : 1.1) + Math.sqrt(l.s) * (l.kind === 'cross' ? .3 : .75)) * pull * Math.max(.6, cam.z);
    x.beginPath(); x.moveTo(X(a.x), Y(a.y)); x.quadraticCurveTo(X(mx), Y(my), X(b.x), Y(b.y)); x.stroke();
    if (l.bead) { const at_ = t => [(1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * mx + t * t * b.x, (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * my + t * t * b.y], clear = ([px, py]) => Math.min(live.reduce((c, q) => Math.min(c, Math.max(Math.abs(px - q.x) - q.w / 2, Math.abs(py - q.y) - q.h / 2) - (q.role === 'focus' ? 7 : 0)), 99), ...put.map(b => Math.max(Math.abs(px - b[0]) - 14, Math.abs(py - b[1]) - 16))); let best_ = at_(.5), c = -99; for (const t of [.5, .44, .56, .38, .62, .32, .68, .26, .74, .8]) { const p = at_(t), z = clear(p); if (z > c + 1) { c = z; best_ = p; } if (c > 13) break; } put.push(best_); l.bead.style.transform = 'translate(' + (best_[0] - 13).toFixed(1) + 'px,' + (best_[1] - 15).toFixed(1) + 'px)'; l.bead.style.opacity = Math.min(a.a, b.a) * (c < 2 ? .0 : 1); l.bead.style.pointerEvents = c < 2 ? 'none' : ''; } }
  x.globalAlpha = 1;
}
/* fingers and mouse */
let held_ = null; const down = new Map(); let pinch = null;
const spot = e => { const b = net.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, into_ = ([x, y]) => [(x - NW / 2) / cam.z + cam.x, (y - NH / 2) / cam.z + cam.y];
const press = q => { if (q.k === S.k) { if (left_) { more_++; const was = { ...S }; web(was); } } else follow(q.k, S); }, pair = o => go({ ...S, j: S.j === o ? null : o }, true);
net.addEventListener('pointerdown', e => { if (e.target.closest('.over')) return; const p = spot(e); down.set(e.pointerId, p); if (down.size === 2) { const [a, b] = [...down.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; if (held_ && held_.q) { held_.q.fx = held_.q.fy = null; } held_ = null; free = true; return; }
  const n_ = e.target.closest('.node'), b = e.target.closest('.bead'), q = n_ && [...nodes.values()].find(x => x.e === n_); held_ = { p, q, b, moved: false, id: e.pointerId, cam: { ...cam } }; });
net.addEventListener('pointermove', e => { if (!down.has(e.pointerId)) return; const p = spot(e); down.set(e.pointerId, p); if (pinch && down.size === 2) { const [a, b] = [...down.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoom(m, pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d); return; } const h = held_; if (!h || h.id !== e.pointerId) return;
  if (!h.moved && Math.hypot(p[0] - h.p[0], p[1] - h.p[1]) > 6) { h.moved = true; try { net.setPointerCapture(e.pointerId); } catch (_) {} if (h.q) { h.q.e.classList.add('held'); sim.alphaTarget(.28); } free = true; } if (!h.moved) return; if (h.q) { [h.q.fx, h.q.fy] = into_(p); stir(.28); } else { cam.x = h.cam.x - (p[0] - h.p[0]) / cam.z; cam.y = h.cam.y - (p[1] - h.p[1]) / cam.z; if (sim.alpha() <= .004) paint(); } });
for (const t of ['pointerup', 'pointercancel']) net.addEventListener(t, e => { if (!down.delete(e.pointerId)) return; if (down.size < 2) pinch = null; const h = held_; if (!h || h.id !== e.pointerId) return; held_ = null; if (h.moved) { if (h.q) { h.q.e.classList.remove('held'); h.q.fx = h.q.fy = null; sim.alphaTarget(0); if (h.q.role !== 'far' && h.q.role !== 'trail') free = false; stir(.35); } return; } if (t === 'pointercancel') return; if (h.b) pair(h.b.o); else if (h.q) press(h.q); else if (S.j != null) pair(S.j); });
const zoom = (m, z) => { const [a, b] = into_(m); cam.z = Math.max(.22, Math.min(2.4, z)); cam.x = a - (m[0] - NW / 2) / cam.z; cam.y = b - (m[1] - NH / 2) / cam.z; free = true; paint(); };
$('reset').onclick = () => { free = false; if (calm) { fit(1); paint(); } else run(); };
net.addEventListener('wheel', e => { e.preventDefault(); zoom(spot(e), cam.z * Math.exp(-e.deltaY * .0016)); }, { passive: false });
/* around the edge: which kinds to show, and a way back to all of it */
function head() {
  const k = $('kinds'); k.replaceChildren(); [['thing', 'Things'], ['person', 'People'], ['place', 'Places']].forEach(([t, x]) => { const b = btn(x, () => { if (show_[t] && Object.values(show_).filter(Boolean).length < 2) return; show_[t] = !show_[t]; web({ ...S }); }, t); b.setAttribute('aria-pressed', show_[t]); k.append(b); });
  $('back').replaceChildren(btn('← Wall', () => go({ v: 'home', k: null }), 'mv towall', 'Back to the wall'));
  const m = $('else_'); m.replaceChildren(); if (S.j != null) m.append(btn('×', () => pair(S.j), 'sq', 'Show all of ' + thing(S.k)[NAME])); else { if (thing(S.k)[NAME] === 'The traveling rope') m.append(btn('Map', ropes, 'mv')); if (left_) m.append(btn('More', () => press({ k: S.k }), 'mv more_', 'More words')); }
}
const both = () => { const k = thing(S.k)[IDS]; if (S.j == null) return k; const o = new Set(thing(S.j)[IDS]); return k.filter(i => o.has(i)); };
function say() {
  const p = $('what'); p.replaceChildren(el('mark', thing(S.k)[NAME])); if (S.j != null) p.append(el('span', '+'), el('mark', thing(S.j)[NAME], 'two')); const c = both().length, q = el('span', '(' + num(c) + ')'); q.setAttribute('aria-label', many(c, 'article')); p.append(q);
}

// where sentences end in a piece of text: [where the stop is, where the next one begins]. “Mr.” and initials do not end one.
const stops = t => [...t.matchAll(/(\S*)[.?!]["”]? +(?=[A-Z“"])/g)].filter(m => !/(^|[^\w])(Mr|Mrs|Dr|Drs|Rev|St|Jr|Sr|Gov|Col|Capt|Gen|Lieut|Sergt|Serg|Hon|Prof|No|Va|Wm|Geo|Chas|Jas|Jno|[A-Z])$/.test(m[1])).map(m => [m.index + m[1].length + (/^.["”]/.test(m[0].slice(m[1].length)) ? 2 : 1), m.index + m[0].length]);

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
  const lo = Math.max(0, a - 60), first = stops(t.slice(lo, m[0]) + 'A').pop(); if (first) a = lo + first[1]; else if (a) a = t.indexOf(' ', a) + 1;
  if (len < 100 && m[0] + m[1] - a > 56) a = Math.min(m[0], t.indexOf(' ', Math.max(a, m[0] - 30)) + 1); // a slip shows two lines, so the word has to be in them
  if (b < t.length) { const e = stops(t.slice(m[0] + m[1], b + 50)).find(x => x[0] > 20); b = e ? m[0] + m[1] + e[0] : t.lastIndexOf(' ', b); } b = Math.max(b, m[0] + m[1]);
  const p = el('p', null, 'q'), s = [...mentions(i, S.k).map(x => [...x, '']), ...mentions(i, S.j).map(x => [...x, 'two'])].filter(x => x[0] >= a && x[0] + x[1] <= b).sort((x, y) => x[0] - y[0]); let at = a; if (a && !/[.?!”"] $/.test(t.slice(a - 2, a))) p.append('…');
  for (const [x, l, c] of s) { if (x < at) continue; p.append(t.slice(at, x), el('mark', t.slice(x, x + l), c)); at = x + l; } p.append(t.slice(at, b)); if (b < t.length && !/[.?!”"]$/.test(t.slice(0, b))) p.append('…'); return [p, a, b];
}
let shown = 0; const STEP = 20, line = []; let pumping = 0;
const seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); line.push(e.target); pump(); } }), { rootMargin: '300px' });
async function pump() { if (pumping > 1) return; const v = line.shift(); if (!v) return; pumping++; try { if (v.isConnected) await strip(v); } catch (_) { v.remove(); } pumping--; pump(); }
const load = src => new Promise((yes, no) => { const m = new Image(); m.onload = () => yes(m); m.onerror = no; m.src = src; });
async function strip(v) {
  const i = +v.dataset.i, p = await where(i), first = near(i)[0] || near(i)[1], bx = boxes(i, p, S.k), by = S.j != null ? boxes(i, p, S.j) : [], b = first && (bx.find(x => x.at === first[0]) || bx[0] || by[0]);
  if (!b) { v.remove(); return; } const lone = v.nextSibling; if (b.at !== first[0] && bx.includes(b) && lone && lone.className === 'q') { const m = mentions(i, S.k).find(x => x[0] === b.at); if (m) lone.replaceWith(quote(i, m, wide() ? 130 : 78)[0]); } const [part, x, y, w, h] = b[0], W = v.clientWidth, H0 = v.clientHeight, m = await load(await SRC.scan(i, C[i][8][part])); if (!v.isConnected) return;
  const s = Math.max(W / 1000, Math.min(15 / Math.max(p.line, 2), W / 70)), ww = W / s, hh = H0 / s, x0 = Math.max(0, Math.min(1000 - ww, x + w / 2 - ww / 2)), y0 = Math.max(0, Math.min(p.tall[part] * 1000 - hh, y + h / 2 - hh / 2)), r = m.naturalWidth / 1000;
  v.width = W * DPR; v.height = H0 * DPR; const g = v.getContext('2d'); g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, v.width, v.height); g.imageSmoothingQuality = 'high'; g.scale(DPR * s, DPR * s); g.translate(-x0, -y0); g.drawImage(m, x0 * r, y0 * r, ww * r, hh * r, x0, y0, ww, hh); g.globalCompositeOperation = 'multiply';
  for (const [l, c] of [[by, '#8fd3ee'], [bx, '#ffd257']]) { g.fillStyle = c; l.forEach(q => q.forEach(z => { if (z[0] === part) g.fillRect(z[1] - p.line * .15, z[2] - z[4] * .07, z[3] + p.line * .3, z[4] * 1.14); })); } v.classList.add('ok');
}
const who = c => { const p = personOf(c); return p.length ? p.length > 2 ? p[0][NAME] + ' and ' + many(p.length - 1, 'other') : p.map(x => x[NAME]).join(' and ') : ''; };
function item(i, seenReports) {
  const c = C[i], b = btn(null, () => open(i, S.k, S.j), 'it'), h = el('span', null, 'hd'), w = who(c), t = thing(S.k); h.append(el('b', w && w !== t[NAME] ? w : c[2]), el('span', (w && w !== t[NAME] ? c[2] + ', ' : '') + date(c[1]))); b.append(h);
  if (seenReports.has(report(i))) { b.append(el('small', 'The same report, in another paper')); b.classList.add('again'); return b; } seenReports.add(report(i));
  const [x, y] = near(i); if (x || y) { const v = el('canvas'); v.dataset.i = i; b.append(v); seen.observe(v); }
  if (x) { const [q, a, z] = quote(i, x, wide() ? 130 : 78); b.append(q); if (y && (y[0] < a || y[0] + y[1] > z)) b.append(quote(i, y, 90)[0]); } else if (y) b.append(quote(i, y, 130)[0]); else b.append(el('small', 'This clipping is about ' + t[NAME] + ', but the name is missing or spelled another way.'));
  return b;
}
function list(more) { // the articles on the string, folded. Tap one to open it.
  const box = $('list'); let ids = both(); const c = curio(S.k); if (!more) { shown = 0; box.replaceChildren(); list.seen = new Set(); line.length = 0; box.scrollLeft = 0; box.scrollTop = 0; list.first = ids.includes(at) ? at : c && ids.includes(c[2]) ? c[2] : null; } if (list.first != null) ids = [list.first, ...ids.filter(i => i !== list.first)]; const old = box.querySelector('.next'); if (old) old.remove();
  ids.slice(shown, shown + STEP).forEach(i => box.append(item(i, list.seen))); shown += STEP; if (shown < ids.length) box.append(btn(num(Math.min(STEP, ids.length - shown)) + ' more', () => list(true), 'b next'));
}

/* one clipping. The thing you are following is marked on the scan. Everything else you could follow is underlined. */
const worth = k => spread[k] * ({ t: .3, s: .2, c: .6 }[K[k][KIND]] || 3);
function lower(e) { // drag the heading down to put the clipping away
  let y0 = null, d = 0; const box = $('paper'); e.addEventListener('pointerdown', x => { if (x.target.closest('button')) return; y0 = x.clientY; d = 0; try { e.setPointerCapture(x.pointerId); } catch (_) {} }); e.addEventListener('pointermove', x => { if (y0 == null) return; d = Math.max(0, x.clientY - y0); box.style.transform = 'translateY(' + d + 'px)'; });
  for (const u of ['pointerup', 'pointercancel']) e.addEventListener(u, () => { if (y0 == null) return; y0 = null; box.style.transform = ''; if (d > 80) close(); });
}
let asType = false, turn = 0;
function links(i) { // every mention in the clipping, none overlapping, the ones being followed first
  const m = MK[i], l = []; for (let q = 0; q < m.length; q += 3) if (K[m[q + 2]][KIND] !== 's' || m[q + 2] === S.k) l.push([m[q], m[q + 1], m[q + 2]]); if (typeof S.k === 'string') mentions(i, S.k).forEach(x => l.push([...x, S.k])); const rank = x => x[2] === S.k ? 0 : x[2] === S.j ? 1 : 2;
  const out = []; l.sort((a, b) => rank(a) - rank(b) || b[1] - a[1] || spread[a[2]] - spread[b[2]]).forEach(x => { if (!out.some(o => x[0] < o[0] + o[1] && o[0] < x[0] + x[1])) out.push(x); }); return out.sort((a, b) => a[0] - b[0]);
}
function paper(was) {
  const i = S.i, c = C[i], box = $('paper'), my = ++turn, ids = S.k != null ? both() : null, k_ = ids ? ids.indexOf(i) : -1, fresh = was && was.v !== 'clip'; box.replaceChildren(); box.classList.toggle('rise', !!fresh); box.scrollTop = 0;
  const hd = el('div', null, 'ph'), tx = el('div'), w = personOf(c); tx.append(el('h2', w.length ? who(c) : c[2]), el('p', (w.length ? c[2] + ', ' : '') + date(c[1]) + (c[3] ? ', page\u00a0' + c[3] : ''))); if (w.length === 1) tx.lastChild.append(el('span', w[0][ABOUT][0].toUpperCase() + w[0][ABOUT].slice(1))); hd.append(tx, btn('×', close, 'x', 'Close')); lower(hd);
  const sg = el('div', null, 'tabs'); sg.setAttribute('role', 'tablist'); [['Newspaper', false], ['Transcription', true]].forEach(([t, v]) => { const b = btn(t, () => { asType = v; paper(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', asType === v); sg.append(b); });
  const sc = el('div', null, 'sc'), nv = el('div', null, 'nv'), shutter = btn('Close', close, 'pill'); if (ids && ids.length > 1 && k_ >= 0) { const to = d => () => go({ ...S, i: ids[(k_ + d + ids.length) % ids.length] }, true); nv.append(btn('‹', to(-1), 'b sq', 'Previous clipping'), el('span', num(k_ + 1) + ' of ' + num(ids.length)), btn('›', to(1), 'b sq', 'Next clipping')); } nv.append(shutter);
  box.append(hd, sg, sc); if (fresh) shutter.focus({ preventScroll: true });
  const L = links(i), main = L.find(x => x[2] === S.k) || L.find(x => x[2] === S.j), next = k => k === S.k ? 0 : S.base === 'web' ? follow(k, S) : light(k); // on the wall a word lights up, in the web it goes to the middle
  if (asType) { const p = el('p', null, 'type'), t = TX[i]; let q = 0; for (const [a, len, k] of L) { p.append(t.slice(q, a)); const s = t.slice(a, a + len); if (k === S.k || k === S.j) p.append(el('mark', s, k === S.j ? 'two' : '')); else { const b = el('a', s); b.href = '#follow=' + K[k].slug; b.onclick = e => { e.preventDefault(); next(k); }; b.title = K[k][NAME]; p.append(b); } q = a + len; } p.append(t.slice(q)); sc.append(p); const m = p.querySelector('mark'); if (m) requestAnimationFrame(() => sc.scrollTop = Math.max(0, m.offsetTop - sc.clientHeight * .35)); }
  else scan(i, sc, L, main, next, my);
  const ft = el('div', null, 'ft'), have = [...new Set(L.map(x => x[2]).concat(of[i]))].filter(k => k !== S.k && k !== S.j && typeof k === 'number' && spread[k] > 1).sort((a, b) => worth(a) - worth(b)); const row = el('div', null, 'row'); if (have.length) { row.append(el('span', 'Also here')); have.slice(0, 14).forEach(k => row.append(btn(K[k][NAME], () => next(k), 'chip'))); ft.append(row); } ft.append(nv); box.append(ft);
  const end = el('div', null, 'end'), same = c[9] >= 0 ? C.map((x, q) => q).filter(q => q !== i && C[q][9] === c[9]) : []; if (same.length) { const p = el('p', 'The same report also ran in '); same.slice(0, 8).forEach((q, z) => { if (z) p.append(z === same.length - 1 ? ' and ' : ', '); p.append(btn('the ' + C[q][2].replace(/^The /, '') + ', ' + date(C[q][1]), () => go({ ...S, i: q, k: S.k != null && thing(S.k)[IDS].includes(q) ? S.k : null, j: null }, true), 'in')); }); p.append('.'); end.append(p); } const a = el('a', 'See the source and the case file'); a.href = 'index.html#news-' + c[0]; end.append(a); sc.append(end);
}
async function scan(i, sc, L, main, next, my) {
  const c = C[i], hold = el('div', null, 'scan'), wait = el('p', 'Loading the scan…', 'wait'); sc.prepend(hold); hold.append(wait); const p = await where(i); if (my !== turn) return; const W = sc.clientWidth - 24;
  // wide enough to read: at least 11 pixels to a line of print
  const small = p ? Math.max(1, Math.min(20, (wide() ? 13 : 11.5) / (Math.max(p.line, 1.5) / 1000 * W))) : 1, cap = p ? Math.max(p.size[0] / 1.1, 360) : 9e9, wpx = Math.min(W * small, Math.max(cap, Math.min(W, cap))); hold.style.width = wpx + 'px'; wait.remove(); const parts = [];
  c[8].forEach((f, q) => { const d = el('div', null, 'part'), m = el('img'); m.alt = q ? 'The clipping, continued' : 'Scan of the clipping'; if (p) d.style.aspectRatio = '1/' + p.tall[q]; m.onload = () => d.classList.add('ok'); SRC.scan(i, f).then(s => { m.src = s; }); d.append(m); hold.append(d); parts.push(d); }); if (!p) return; let aim = null;
  for (const [a, len, k] of L) { const f = token(TX[i], a), z = token(TX[i], a + len - 1); let R = null; const rs = []; for (let w = f; w <= z; w++) { const b = p.word.get(w); if (!b) continue; if (R && R[0] === b[0] && R[2] === b[2] && b[1] > R[1]) R[3] = b[1] + b[3] - R[1]; else { R = b.slice(); rs.push(R); } }
    for (const [q, x, y, w, h] of rs) { const on = k === S.k || k === S.j, T = p.tall[q] * 1000, e = on ? el('i', null, 'hl' + (k === S.j ? ' two' : '')) : btn(null, () => next(k), 'ln', K[k][NAME]); if (!on) { e.title = K[k][NAME]; e.tabIndex = -1; } e.style.cssText = 'left:' + (x - 3) / 10 + '%;top:' + (y - h * .14) / T * 100 + '%;width:' + (w + 6) / 10 + '%;height:' + h * 1.28 / T * 100 + '%'; parts[q].append(e); if (on && (!aim || k === S.k && aim.classList.contains('two'))) aim = e; } }
  if (aim) { const z = () => { const r = aim.getBoundingClientRect(), s = sc.getBoundingClientRect(); sc.scrollTop += r.top - s.top - sc.clientHeight * .38; sc.scrollLeft += r.left + r.width / 2 - s.left - sc.clientWidth / 2; }; requestAnimationFrame(z); aim.classList.add('ping'); } else if (S.k != null && main == null) hold.before(el('p', 'This clipping is about ' + thing(S.k)[NAME] + ', but the name is missing or spelled another way.', 'nb'));
  else if (main && !aim) { // too faint to mark: go to the nearest word that could be read
    const f = token(TX[i], main[0]); let b = null; for (let d = 1; d < 60 && !b; d++) b = p.word.get(f - d) || p.word.get(f + d);
    if (b) { const T = p.tall[b[0]] * 1000, e = el('i', null, 'by'); e.style.cssText = 'left:' + Math.max(0, b[1] + b[3] / 2 - p.line * 10) / 10 + '%;top:' + (b[2] - b[4] * 2.5) / T * 100 + '%;width:' + Math.min(100, p.line * 2) + '%;height:' + b[4] * 6 / T * 100 + '%'; parts[b[0]].append(e); requestAnimationFrame(() => { const r = e.getBoundingClientRect(), s = sc.getBoundingClientRect(); sc.scrollTop += r.top - s.top - sc.clientHeight * .3; sc.scrollLeft += r.left + r.width / 2 - s.left - sc.clientWidth / 2; }); }
    hold.before(el('p', (b ? 'The print is hard to read here. The words are close to the dashed box.' : 'The print is too faint to mark.') + ' “Transcription” shows them clearly.', 'nb stay'));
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
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) panel.querySelector('.x').click(); else if (e.key === 'Escape' && S.v === 'clip') close(); else if (S.v === 'clip' && !/INPUT/.test(e.target.tagName) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const b = $('paper').querySelectorAll('.nv button'); if (b.length) b[e.key === 'ArrowLeft' ? 0 : 1].click(); } });
let rz, lw = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const w = lw !== innerWidth; lw = innerWidth; if (under_(S) === 'home') { foot(); size(true); show(); } else if (under_(S) === 'web') { web({ ...S }); if (w) list(); } }, 160); });
document.fonts.ready.then(arrive);
text().catch(() => 0);
})();

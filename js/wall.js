/* The wall of clippings. Three depths, and the reader decides when to go down one:
   1. Look. Slide the glass over every clipping. Stop, and read one.
   2. Connect. Tap the handle: the clipping goes to the middle, and the others that share something with it fly into groups around it.
   3. Read. Tap again to open the clipping.
   A word can also be lit up on the wall, or put in the middle itself.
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
const text = () => loading || (loading = new Promise((yes, no) => { const s = el('script'); s.src = 'data/wall-text.js?v=2029a'; s.onload = () => { TX = window.WALL_TEXT.text; MK = window.WALL_TEXT.marks; yes(); }; s.onerror = () => { loading = null; no(); }; document.head.append(s); }));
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
const hash = s => s.v === 'find' ? '#search' : s.v === 'near' ? (s.c != null ? '#near=' + C[s.c][0] : '#' + link(s.k)) + (typeof s.w === 'number' ? '&with=' + K[s.w].slug : '') : s.v === 'web' ? '#list=1&' + link(s.k) + (typeof s.j === 'number' ? '&with=' + K[s.j].slug : '') : s.v === 'home' ? (s.k == null ? '#' : '#' + link(s.k).replace(/^follow/, 'light') + (typeof s.k === 'string' ? '&light=1' : '')) : s.v === 'clip' ? '#clip=' + C[s.i][0] + (s.k != null ? '&' + link(s.k) : '') : '#' + link(s.k) + (s.j != null ? '&with=' + thing(s.j).slug : '');
const link = k => typeof k === 'string' ? 'find=' + encodeURIComponent(k.slice(2)) : 'follow=' + K[k].slug;
function go(s, swap) {
  s.d = swap ? S.d || 0 : (S.d || 0) + 1; if (!swap) stack.push(S);
  try { if (own) history[swap ? 'replaceState' : 'pushState'](s, '', hash(s)); } catch (_) { own = false; }
  const was = S; S = s; render(was);
}
const scroller = () => document.querySelector('main');
function keep() { if (S.v === 'web') { S.y = scroller().scrollTop; S.shown = shown; try { if (own) history.replaceState(S, '', hash(S)); } catch (_) {} } }
function back() { if (!S.d) return go({ v: 'home' }, true); if (own) history.back(); else { const was = S; S = stack.pop() || { v: 'home' }; render(was); } }
$('shade').onclick = () => close();
addEventListener('popstate', e => { if (e.state && e.state.v) { const was = S; stack.pop(); S = e.state; ready(S).then(() => render(was)); } else arrive(); });
const ready = s => s.k == null && s.v !== 'clip' && s.v !== 'near' ? Promise.resolve() : text();
const middle = s => under_(s) !== 'near' && s.v !== 'web' ? null : s.c != null ? { c: s.c } : { k: s.v === 'clip' ? s.nk : s.k }, sameMid = (a, b) => a && b && a.c === b.c && a.k === b.k;
const gather = (c, k) => text().then(() => { keep(); const now = middle(S), to = { c: c ?? undefined, k: c == null ? k : undefined }, path = (now ? [...(S.path || []), now] : []).filter((x, q, a) => !sameMid(x, to) && !a.slice(q + 1).some(y => sameMid(x, y))).slice(-6); go({ v: 'near', c: c ?? null, k: c == null ? k : null, w: null, g: 0, path }); });
const follow = k => gather(null, k), asList = (k, j = null) => { keep(); go({ v: 'web', k, j, path: S.path || [] }); };
const open = (i, k = null, j = null) => text().then(() => { keep(); const b = under_(S); go({ v: 'clip', i, k, j, path: S.path || [], base: b === 'find' ? 'home' : b, c: S.c, nk: S.k, w: S.w, g: S.g }); });
const close = () => S.d ? back() : go({ ...S, v: under_(S), k: S.base === 'near' ? S.nk : S.k }, true);

function arrive() {
  const h = new URLSearchParams(location.hash.slice(1)), f = h.get('light') || h.get('follow') || h.get('near') || h.get('person') || h.get('story'), k = f in bySlug ? bySlug[f] : h.get('find') ? 'q:' + h.get('find') : null;
  const i = h.get('clip') ? C.findIndex(c => c[0] === h.get('clip')) : -1, w = h.get('with'), c = h.get('near') ? C.findIndex(q => q[0] === h.get('near')) : -1, wk = w in bySlug ? bySlug[w] : null;
  const s = i >= 0 ? { v: 'clip', i, k, j: null, path: [], base: 'home' } : h.has('search') ? { v: 'find' } : k != null && (h.has('light') || h.has('story')) ? { v: 'home', k } : c >= 0 || k != null && !h.has('list') ? { v: 'near', c: c >= 0 ? c : null, k: c >= 0 ? null : k, w: wk, g: 0, path: [] } : k != null ? { v: 'web', k, j: wk, path: [] } : { v: 'home' };
  ready(s).then(() => { if (typeof s.k === 'string' && !thing(s.k)[IDS].length || s.v === 'near' && !ties(s).length) { s.v = s.c != null ? 'clip' : 'home'; if (s.c != null) { s.i = s.c; s.base = 'home'; s.c = null; } s.k = null; } go(s, true); });
}

const under_ = s => s.v === 'clip' ? s.base || 'home' : s.v; // a clipping opens on top of the wall or the web, which stays as it was
const onWall = () => 'home near'.includes(under_(S)), mids = s => under_(s) !== 'near' ? '' : JSON.stringify([middle(s), s.g || 0]);
function render(was = {}) {
  const v = under_(S), pop = S.v === 'clip', same = under_(was) === v && was.k === S.k && was.j === S.j; hideHints(); shut(); body.dataset.v = v;
  $('home').hidden = !onWall(); for (const x of ['find', 'web']) $(x).hidden = v !== x; $('list').hidden = v !== 'web'; $('paper').hidden = $('shade').hidden = !pop; for (const x of ['bar', 'home', 'find', 'web', 'list']) $(x).inert = pop; bar();
  if (pop && v === 'home') at = S.i; if (pop && knot && knot.all.has(S.i)) at = S.i;
  if (v === 'home') home(); else if (v === 'near') { if (!pop || !knot || mids(was) !== mids(S)) weave(was); } else if (v === 'find') { if (!$('more').firstChild) below(); if (!TOUCH) Q.focus(); }
  else if (!same) { say(); list(); const y = S.y || 0; while (shown < (S.shown || 0)) list(true); scroller().scrollTop = y; }
  if (pop) paper(was); else if (was.v === 'clip') { turn++; $('paper').replaceChildren(); if (onWall()) cv.focus({ preventScroll: true }); }
}
const called = m => m.c != null ? (who(C[m.c]) || C[m.c][2]) + ', ' + C[m.c][1].slice(0, 4) : thing(m.k)[NAME];
function bar() {
  const b = $('bar'); b.replaceChildren();
  if (under_(S) === 'home') {
    const a = el('a', '←', 'home'), sg = el('div', null, 'seg two'); a.href = 'index.html'; a.setAttribute('aria-label', 'Back to Virginia’s Executed'); a.append(el('span', 'Virginia’s Executed'));
    [['By date', 'date'], ['By place', 'place']].forEach(([t, m]) => { const x = btn(t, () => arrange(m)); x.setAttribute('aria-pressed', mode === m); sg.append(x); }); b.append(a, el('span', 'Wall of clippings', 'here'), sg, btn('Search', () => go({ v: 'find' }), 'b go_')); return;
  }
  b.append(btn('‹', back, 'bk', 'Back'));
  const p = el('nav', null, 'trail'); p.setAttribute('aria-label', 'Your trail'); p.append(btn('The wall', () => go({ v: 'home', k: null }))); if (S.v === 'find') p.append(el('span', 'Search', 'now'));
  (S.path || []).forEach((x, q) => p.append(btn(called(x), () => go({ v: 'near', c: x.c ?? null, k: x.k ?? null, w: null, g: 0, path: S.path.slice(0, q) }))));
  const m = middle(S); if (m) { const c = btn(called(m), () => 0); c.setAttribute('aria-current', 'true'); c.classList.add('now'); p.append(c); }
  b.append(p); p.scrollLeft = 9999;
}

/* the wall and the glass */
const cv = $('wall'), over = $('over'), g = cv.getContext('2d'), o = over.getContext('2d'), stage = $('stage'), read = $('read'), grip = $('grip'), tip = $('tip');
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const sheet = new Image(); sheet.onload = () => { if (onWall()) size(true); }; sheet.src = 'img/wall/thumbs.webp';
const land = new Path2D(D.land), sheets = {}, recent = [];
function top(i) { const k = i / D.sr[1] | 0; let m = sheets[k]; if (!m) { m = sheets[k] = new Image(); m.onload = () => { m.ok = 1; if (!onWall()) return; if (at >= 0 && (at / D.sr[1] | 0) === k) crop(); if (knot && !anim && S.c != null && (S.c / D.sr[1] | 0) === k) draw(); }; m.src = 'img/wall/r/' + k + '.webp'; recent.push(k); if (recent.length > 6) delete sheets[recent.shift()]; } return m; }
let W = 0, H = 0, mode = 'date', cur = [], to = [], anim = 0, marks = [], lit = null, at = -1, eye = null, mouse = null, held = false, drag = null, mapT = [1, 0, 0], touched = false, halo = null;
const off = [el('canvas'), el('canvas')];
function layout() {
  if (knot) return knit(); return wallPlaces();
}
function wallPlaces() {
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
function draw() { if (knot) return paint(); if (anim) { ground(g); for (let i = 0; i < n; i++) tile(g, i, lit ? .2 : 1); shine(g); return; } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off[lit ? 1 : 0], 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0); shine(g); }
const mid = i => ({ x: cur[i][0] + cur[i][2] / 2, y: cur[i][1] + cur[i][3] / 2 });
function size(force) {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || !sheet.complete || !sheet.naturalWidth) return; if (!force && w === W && h === H) { draw(); glass(); return; } W = w; H = h;
  for (const c of [cv, over]) { c.width = W * DPR; c.height = H * DPR; } to = layout(); cur = to.map(a => a.slice()); if (at >= 0) eye = mid(at); if (!knot) bake(); draw(); glass();
}
function arrange(m) {
  if (m === mode || anim) return; mode = m; awake(); hint(''); bar(); const from = cur.map(a => a.slice()); to = layout(); const done = () => { cur = to.map(a => a.slice()); anim = 0; if (at >= 0) eye = mid(at); bake(); draw(); glass(); }; if (calm) return done();
  const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 1100), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) cur[i][j] = from[i][j] + (to[i][j] - from[i][j]) * e; if (k < 1) { anim = requestAnimationFrame(step); draw(); o.clearRect(0, 0, over.width, over.height); } else done(); }; anim = requestAnimationFrame(step);
}
const gap = (i, x, y) => { const a = cur[i]; return Math.hypot(Math.max(a[0] - x, 0, x - a[0] - a[2]), Math.max(a[1] - y, 0, y - a[1] - a[3])); };
function under(x, y) { let b = -1, d = 1e9; for (const i of lit || C.keys()) { const q = gap(i, x, y); if (q < d) { d = q; b = i; if (!q) break; } } return d < (knot ? 110 : lit ? 60 : 30) ? b : -1; }

/* The glass. On a touch screen it hangs from a handle, so a thumb never covers what it is over. */
const AX = 40, O1 = 100, O2 = 70, R = TOUCH ? 44 : 56; let Z = 3;
const toEye = (x, y) => ({ x: Math.max(0, Math.min(W, (x - AX) / (1 - 2 * AX / W))), y: Math.max(0, Math.min(H - 3, (y - O1) / (1 - (O1 - O2) / H))) }), toGrip = e => ({ x: e.x + AX * (1 - 2 * e.x / W), y: e.y + O1 - (O1 - O2) * e.y / H });
function glass() {
  o.setTransform(DPR, 0, 0, DPR, 0, 0); o.clearRect(0, 0, W, H); if (anim || !cur.length) return; const p = eye; if (halo && !lit && !knot) { const b = mode === 'date' ? 1.5 : 1; o.fillStyle = '#f2c14e'; halo.forEach(i => { const q = cur[i]; o.fillRect(q[0] - b, q[1] - b, q[2] + b * 2, q[3] + b * 2); }); halo.forEach(i => tile(o, i, 1)); } grip.hidden = !TOUCH || !p; if (!p) return; if (knot && knot.rest && !drag && at >= 0) return resting(); Z = knot ? Math.max(1.6, Math.min(3, 54 / knot.t)) : mode === 'place' ? (W < 700 ? 6 : 4.5) : TOUCH ? 3.2 : 2.5; const a = at >= 0 ? cur[at] : null;
  let fx = p.x, fy = p.y; if (a && !drag && !mouse) { fx = a[0] + a[2] / 2; fy = a[1] + a[3] / 2; } const cx = Math.max(R + 4, Math.min(W - R - 4, fx)), cy = Math.max(R + 4, Math.min(H - R - 4, fy));
  if (mode === 'date' && a && !knot) { const y = C[at][1].slice(0, 4), w = W < 600 ? 34 : 46, ty = a[1] + a[3] / 2; o.fillStyle = '#151b1f'; o.fillRect(0, ty - 20, w - 1, 40); o.fillStyle = '#f2eee3'; o.fillRect(0, ty - 10, w, 20); o.fillStyle = '#151b1f'; o.font = '600 ' + (W < 600 ? 13 : 16) + 'px Ser,Georgia,serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(y, w / 2, ty + 1); o.textBaseline = 'alphabetic'; }
  if (TOUCH) { let q = drag ? drag.q : toGrip(p); if (!drag && q.y + 30 > H) q = { x: q.x, y: p.y - O1 }; grip.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px)'; for (const [c, w] of [['#0b0f11', 11], ['#f2eee3', 6]]) { o.strokeStyle = c; o.lineWidth = w; o.lineCap = 'round'; o.beginPath(); o.moveTo(cx, cy); o.lineTo(q.x, q.y); o.stroke(); } }
  o.save(); o.beginPath(); o.arc(cx, cy, R, 0, 7); o.fillStyle = '#10161a'; o.fill(); o.clip(); o.imageSmoothingQuality = 'high'; const r = R / Z + 2;
  for (let i = 0; i < n; i++) { if (knot && !knot.all.has(i)) continue; const q = cur[i]; if (q[0] > fx + r || q[0] + q[2] < fx - r || q[1] > fy + r || q[1] + q[3] < fy - r) continue; const c = C[i], sw = Math.min(c[7], D.th * q[2] / q[3]), sh = Math.min(D.th, sw * q[3] / q[2]), x = cx + (q[0] - fx) * Z, y = cy + (q[1] - fy) * Z, on = !lit || lit.has(i); if ((lit || halo && halo.has(i)) && on) { o.fillStyle = knot ? edge(i) : '#f2c14e'; o.fillRect(x - 3, y - 3, q[2] * Z + 6, q[3] * Z + 6); } o.globalAlpha = on ? 1 : .3; if (knot) { o.fillStyle = '#cfcabc'; o.fillRect(x, y, q[2] * Z, q[3] * Z); } const st = knot && i === knot.mid ? top(i) : null; if (st && st.ok) { const z = D.strip[i], rt = q[2] / q[3], u = Math.min(z[0], z[1] * rt); o.drawImage(st, 0, i % D.sr[1] * D.sr[0], u, u / rt, x, y, q[2] * Z, q[3] * Z); } else o.drawImage(sheet, c[5], c[6], sw, sh, x, y, q[2] * Z, q[3] * Z); o.globalAlpha = 1; }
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
const why = i => knot ? (S.w != null && S.w !== S.k && knot.why.has(i) && knot.why.get(i).includes(S.w) ? [S.w] : knot.why.get(i) || []) : []; // what a clipping shares with the one in the middle
const key = i => S.k != null ? S.k : why(i)[0] ?? null;
function best(i) { // where to begin reading: the words of a story if one uses this clipping, or else the sentence with the least usual things in it
  const kk = key(i); if (kk != null) { const o_ = curio(kk); if (o_ && o_[2] === i) return [o_[3], o_[4]]; const l = inBody(i, kk); if (l.length) return l[0]; } const m = MK[i], l = []; for (let q = 0; q < m.length; q += 3) { if (K[m[q + 2]][KIND] === 's') return [m[q], m[q + 1]]; l.push([m[q], m[q + 1], m[q + 2]]); }
  const t = TX[i], plain = ([a, z]) => { const w = t.slice(Math.max(0, a - 50), a + z + 50); return (w.match(/\p{Lu}/gu) || []).length < (w.match(/\p{Ll}/gu) || []).length * .2; }; let b = null, v = 0; for (const x of l) { const s = l.reduce((a, y) => a + (Math.abs(y[0] - x[0]) < 70 ? RARE(y[2]) : 0), 0) * (plain(x) ? 1 : .35); if (s > v) { v = s; b = x; } } return b;
}
const word_ = (t, k) => { const a = el('a', t, 'w'); a.href = '#light=' + K[k].slug; a.title = 'Light up ' + K[k][NAME]; a.onclick = e => { e.preventDefault(); knot ? follow(k) : light(k); }; return a; };
let lamp = null; // the one word whose other clippings are lit on the wall
const lampOf = (m, l) => { const ok = k => typeof k === 'number' && K[k][KIND] !== 's' && spread[k] > 1; return m && ok(m[2]) && l.includes(m[2]) ? m[2] : l.filter(ok).sort((a, b) => RARE(b) - RARE(a))[0] ?? null; };
function tale() {
  const q = $('tale'), i = at; if (!q || i < 0) return; if (!TX) { text().then(() => { if (at === i && onWall()) tale(); }); return; } const t = TX[i], m = best(i), kk = key(i), mine = new Set(S.k != null ? [S.k] : why(i)), room = wide() ? 330 : innerHeight < 620 || knot ? 78 : 118, before = kk != null && !wide() ? 34 : Math.min(90, room * .5 | 0); let a = 0, z;
  if (m) { const lo = Math.max(0, m[0] - before), s = stops(t.slice(lo, m[0]) + 'A').pop(); a = s ? lo + s[1] : lo ? t.indexOf(' ', lo) + 1 : 0; if (a > m[0]) a = m[0]; }
  z = Math.min(t.length, a + room); if (z < t.length) { const s = stops(t.slice(a, z + 12)).pop(), e = s ? a + s[0] : 0; z = e > a + room * .5 && (!m || e >= m[0] + Math.min(m[1], 40)) ? e : t.lastIndexOf(' ', z); }
  q.replaceChildren(); q.classList.remove('wait'); let c = a; if (a && !/[.?!”"] $/.test(t.slice(a - 2, a))) q.append('…'); const L = S.k != null && K[S.k] && K[S.k][KIND] === 's' ? mentions(i, S.k).map(x => [...x, S.k]) : links(i); const odd = L.filter(x => x[0] >= a && x[0] < z), few = odd.filter(x => mine.has(x[2]) || 'tc'.includes(K[x[2]][KIND])).sort((x, y) => RARE(y[2]) - RARE(x[2])).slice(0, wide() ? 4 : 2), some = new Set(few.length ? few : odd.slice(0, 1));
  lamp = kk == null && !lit ? lampOf(m, [...some].map(x => x[2])) : null; linked(i, [...some].map(x => x[2])); for (const x of L) { const [p, len, k] = x; if (!some.has(x) && !mine.has(k) || p < c || p >= z) continue; const e = Math.min(p + len, z); q.append(t.slice(c, p)); const y = mine.has(k) ? el('mark', t.slice(p, e)) : word_(t.slice(p, e), k); if (k === lamp) y.classList.add('lamp'); q.append(y); c = e; } q.append(t.slice(c, z)); if (z < t.length && !/[.?!]["”]?$/.test(t.slice(0, z))) q.append('…');
  if (wide()) whole(i);
}
async function whole(i) { // a wide screen has room for the clipping itself, in place of the strip
  if (D.strip[i][2] > 1500) return; const m = await SRC.scan(i, C[i][8][0]).then(load).catch(() => null), v = $('top'); if (!m || at !== i || !v) return; m.alt = ''; v.querySelectorAll('img').forEach(x => x.remove()); v.firstChild.hidden = true; v.append(m);
}
function linked(i, said) { // the words in this clipping that would gather round it, and on the wall every other clipping they lead to
  if (knot) { const w = $('with'); w.classList.remove('wait'); return status(); } const w = $('with'), l = [...new Set([...said, ...links(i).map(x => x[2]), ...of[i]])].filter(k => typeof k === 'number' && k !== S.k && spread[k] > 1 && K[k][KIND] !== 's' && !personOf(C[i]).slice(0, 2).includes(K[k])).sort((a, b) => worth(a) - worth(b));
  w.classList.remove('wait'); w.scrollLeft = 0;
  if (lamp == null && !lit && l.length) lamp = l[0]; const rest_ = l.filter(k => k !== lamp && !said.includes(k)).slice(0, 7), others = lamp == null ? 0 : K[lamp][IDS].length - 1;
  w.replaceChildren(...rest_.map(k => word_(K[k][NAME], k))); if (lamp != null) { const a = word_(K[lamp][NAME], lamp); a.classList.add('lamp'); a.append(el('small', num(others) + (others === 1 ? ' other' : ' others'))); w.prepend(a); }
  halo = lamp == null || lit ? null : new Set(K[lamp][IDS].filter(q => q !== i)); glass();
}
function readAt(i, moving) { if (i < 0 || i === at) return; at = i; show(moving); }
const into = () => { if (at >= 0) open(at, key(at), knot && S.k != null && S.w != null && why(at).includes(S.w) ? S.w : null); };
const deeper = () => { if (at < 0) return; if (knot) return into(); text().then(() => ties({ c: at }).length ? gather(at) : into()); }; // a tap goes one step down: the wall, what connects, the clipping
function pulls(e) { // drag the strip down to open the clipping
  let y0 = null; e.addEventListener('pointerdown', x => { y0 = x.clientY; }); e.addEventListener('pointermove', x => { if (y0 != null && x.clientY - y0 > 36) { y0 = null; into(); } }); for (const u of ['pointerup', 'pointercancel']) e.addEventListener(u, () => { y0 = null; }); }
const tell = () => { if (at < 0) return; const c = C[at]; $('live').textContent = (who(c) || c[2]) + '. ' + c[2] + ', ' + date(c[1]) + '. ' + (TX ? $('tale').textContent : ''); };

/* light a word up without leaving the wall */
const light = (k, i) => text().then(() => { const o_ = curio(k); at = i ?? (S.v === 'clip' || at >= 0 && thing(k)[IDS].includes(at) ? at : o_ ? o_[2] : at); go({ v: 'home', k }); });
const row = () => [...lit].sort((a, b) => a - b);
function step(d) { picked = false; const l = row(), k = l.indexOf(at); at = l[(k + d + l.length) % l.length]; eye = mid(at); mouse = null; held = true; hint(''); show(); glass(); foot(); tell(); }
/* Under the wall, a line of odd things goes slowly by. Each leads to one clipping. A finger stops it. */
let line_ = null, x0 = 0, idle = 0;
const web_ = () => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 26 26'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<g stroke="currentColor" stroke-width="1.8"><path d="M13 13 4 5M13 13 22 6M13 13 24 17M13 13 11 24M13 13 2 16"/></g><g fill="currentColor"><circle cx="13" cy="13" r="4.6"/><circle cx="4" cy="5" r="2.4"/><circle cx="22" cy="6" r="2.4"/><circle cx="23.4" cy="17" r="2.4"/><circle cx="11" cy="23.4" r="2.4"/><circle cx="2.6" cy="16" r="2.4"/></g>'; return e; };
function foot() {
  const f = $('foot'); cancelAnimationFrame(raf_); if (knot) { nearFoot(f); return; }
  if (S.k == null) { f.className = 'line'; if (!line_) { const l = CUR.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]), p = l.findIndex(c => K[c[0]][NAME] === 'Potatoes'); l.unshift(...l.splice(p, 1)); line_ = [...l, ...l].map((c, q) => { const b = btn(null, () => light(c[0], c[2]), 'cu'); b.append(el('b', K[c[0]][NAME]), el('span', c[1])); if (q >= l.length) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } return b; }); } f.replaceChildren(...line_); f.scrollLeft = x0; if (!calm) raf_ = requestAnimationFrame(roll); return; }
  const l = row(), k = l.indexOf(at), t = el('div', null, 'nm'), one = el('div', null, 'r1'); f.className = 'on'; t.append(el('b', thing(S.k)[NAME]), el('span', num(k + 1) + ' of ' + num(l.length))); one.append(btn('×', () => go({ v: 'home' }), 'b sq', 'Show every clipping'), t); if (l.length > 1) one.append(btn('‹', () => step(-1), 'b sq', 'Previous one'), btn('›', () => step(1), 'b sq', 'Next one'));
  const y = btn(null, () => follow(S.k), 'b y'); y.append(web_(), el('span', 'See the connections')); f.replaceChildren(one, y);
}
let raf_ = 0, last_ = 0;
function roll(t) { const f = $('foot'); if (!f.classList.contains('line') || S.v !== 'home') return; const dt = Math.min(60, t - (last_ || t)); last_ = t; if (t > idle) { x0 += dt * .052; const half = f.scrollWidth / 2; if (x0 >= half) x0 -= half; f.scrollLeft = x0; } else x0 = f.scrollLeft; raf_ = requestAnimationFrame(roll); }
for (const e of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'focusin', 'pointerenter']) $('foot').addEventListener(e, () => { idle = performance.now() + (e === 'pointerenter' ? 4000 : 9000); }, { passive: true });
function hint(t) { tip.textContent = t || ''; tip.hidden = !t; tip.classList.toggle('up', !!eye && eye.y > H * .4); } // never under the handle
function home() {
  clearTimeout(rest); if (anim) { cancelAnimationFrame(anim); anim = 0; } const from = knot && cur.length ? { cur: cur.map(a => a.slice()), all: knot.all, top: stage.getBoundingClientRect().top } : null; if (knot) { knot = null; tags.replaceChildren(); W = 0; } dress(); const t = thing(S.k); lit = t ? new Set(t[IDS]) : null; held = !!lit; mouse = null; if (lit && !lit.has(at)) at = (curio(S.k) || [])[2] ?? row()[0]; halo = null; foot(); size(); if (at >= 0) eye = cur.length ? mid(at) : null; show(); glass(); if (from) flyHome(from);
  if (t) { const o_ = curio(S.k); hint(S.v === 'clip' ? '' : t[KIND] === 's' ? t[ABOUT] : o_ && o_[2] === at ? o_[1] : ''); } else if (touched) hint('');
  if (at < 0) begin();
}
/* On arrival the glass moves by itself for a while, so nobody has to be told what it does. Any touch stops it. */
let tour = 0;
function begin() {
  if (!cur.length) size(true); if (!cur.length) return void setTimeout(() => { if (under_(S) === 'home' && at < 0) begin(); }, 150);
  const l = []; K.forEach(k => { if (k[KIND] === 's') l.push(...k[IDS]); }); const next = () => l[Math.random() * l.length | 0]; at = next(); eye = mid(at); show(); glass();
  hint((TOUCH ? 'Slide the handle and stop anywhere to read. Tap it to see what connects.' : 'Move over the wall to read. Click to hold, click again to see what connects.') + ' The papers use racist language and describe violence.');
  if (calm) return; let hops = 0;
  const hop = () => { if (touched || S.v !== 'home' || S.k != null || anim || hops++ > 7) return; const a = { ...eye }, i = next(), b = mid(i), t0 = performance.now(); drag = null;
    const go_ = t => { if (touched || S.v !== 'home' || S.k != null) return; const q = Math.min(1, (t - t0) / 1700), e = q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2; eye = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; if (q < 1) { const j = under(eye.x, eye.y); if (j >= 0) readAt(j, true); drift(); tour = requestAnimationFrame(go_); } else { at = i; show(); glass(); tour = setTimeout(hop, 5200); } }; tour = requestAnimationFrame(go_); }; tour = setTimeout(hop, 4200);
}
const drift = () => { mouse = eye; glass(); mouse = null; };
const awake = () => { if (touched) return; touched = true; if (S.k == null) hint(''); };
const at_ = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
function grab(e) { awake(); const p = at_(e); if (!eye) eye = { x: p.x, y: p.y }; const t = toEye(p.x, p.y); drag = { q: p, rx: eye.x - t.x, ry: eye.y - t.y, d: 0, sx: p.x, sy: p.y, moved: false, grip: e.currentTarget === grip }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} }
function pull(e) { if (!drag) return; const p = at_(e); drag.d += Math.hypot(p.x - drag.q.x, p.y - drag.q.y); drag.q = p; if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 7) { drag.moved = true; if (knot) knot.rest = false; } if (!drag.moved) return; hint(''); const t = toEye(p.x, p.y), k = Math.exp(-drag.d / 70); eye = { x: Math.max(0, Math.min(W, t.x + drag.rx * k)), y: Math.max(0, Math.min(H - 3, t.y + drag.ry * k)) }; readAt(under(eye.x, eye.y), true); glass(); }
function drop(e) { if (!drag) return; const q = drag; drag = null; if (!q.moved && !q.grip) { if (at >= 0 && !(knot && knot.rest) && Math.hypot(q.sx - eye.x, q.sy - eye.y) < R) return deeper(); const i = under(q.sx, q.sy); if (i >= 0) { at = i; if (knot) knot.rest = false; show(); } } else if (!q.moved && q.grip) { glass(); return deeper(); } if (at >= 0) eye = mid(at); picked = false; glass(); if (lit) foot(); }
for (const x of [grip, cv]) { x.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && x === cv) return; grab(e); e.preventDefault(); }); x.addEventListener('pointermove', pull); x.addEventListener('pointerup', drop); x.addEventListener('pointercancel', () => { drag = null; glass(); }); }
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; awake(); if (held) return; if (knot) knot.rest = false; mouse = eye = at_(e); readAt(under(eye.x, eye.y), true); glass(); });
cv.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') return; const p = at_(e), i = under(p.x, p.y); if (held && i === at) return deeper(); if (i < 0) return; at = i; held = true; picked = false; if (knot) knot.rest = false; mouse = null; eye = mid(at); show(); glass(); if (lit) foot(); });
cv.onpointerleave = e => { if (e.pointerType === 'mouse' && !held && at >= 0) { mouse = null; eye = mid(at); glass(); } };
cv.onkeydown = e => { awake(); const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); if (lit) return step(d); at = Math.max(0, Math.min(n - 1, at + d)); eye = mid(at); mouse = null; show(); glass(); tell(); } else if (e.key === 'Enter') { e.preventDefault(); deeper(); } else if (e.key === 'Escape') { if (knot) back(); else if (S.k != null) go({ v: 'home' }); else held = false; } };

/* What connects. One clipping, or one word, sits in the middle. Around it are up to six things it shares (eight on a wide screen) with other clippings,
   each with those clippings under its name. A clipping that shares two or more of them has a blue edge and sits between them.
   It is the wall in a third arrangement, so the same handle, glass and reading panel work here. */
let knot = null, picked = false; const tags = $('tags'), few = () => wide() ? 8 : stage.clientHeight < 335 ? 4 : 6;
function ties(s) { // everything the middle shares with other clippings: [thing, clippings], the best first. No two with the same clippings.
  if (s.c == null) { const all = new Set(thing(s.k)[IDS]); let l = around(s.k).filter(x => typeof s.k !== 'string' || K[x.j].slug !== slug(s.k.slice(2))).map(x => [x.j, K[x.j][IDS].filter(i => all.has(i))]); return mixed(l, MIX[thing(s.k)[KIND]] || MIX.else); }
  const i = s.c, me = C[i][4], all_ = [...new Set([...me, ...of[i]])].filter(k => K[k][KIND] !== 's').map(k => [k, K[k][IDS].filter(q => q !== i && !(C[i][9] >= 0 && C[q][9] === C[i][9]))]).filter(x => x[1].length), l = all_.some(x => x[1].length < 120) ? all_.filter(x => x[1].length < 120) : all_; // “Richmond” joins nearly everything, so it says little
  return mixed([...l.filter(x => me.includes(x[0])).sort((a, b) => a[1].length - b[1].length), ...l.filter(x => !me.includes(x[0])).sort((a, b) => worth(a[0]) - worth(b[0]))], 'cttttplttptlt', new Set(me));
}
function mixed(l, mix, first) { // a turn for each kind, so people, things and places all have a chance
  const out = [], seen_ = new Set(), left = l.filter(([k, q]) => { const s = q.join(); if (seen_.has(s) && !(first && first.has(k))) return false; seen_.add(s); return true; });
  const take = x => { out.push(x); left.splice(left.indexOf(x), 1); }; if (first) left.filter(x => first.has(x[0])).slice(0, 2).forEach(take);
  // a thing whose clippings are mostly here already, like the county of the same case, waits for a later page
  const have = new Set(), stale = x => { let c = 0; x[1].forEach(i => { if (have.has(i)) c++; }); return x[1].length > 1 && c / x[1].length > .45; }; out.forEach(x => x[1].forEach(i => have.add(i)));
  if (first) { const late = []; for (let q = out.length; left.length && out.length < 40; q++) { const x = left.find(x => K[x[0]][KIND] === mix[q % mix.length] && x[1].length < 60) || left[0]; if (stale(x) && out.length < few()) { late.push(x); left.splice(left.indexOf(x), 1); q--; continue; } take(x); x[1].forEach(i => have.add(i)); if (out.length === few()) left.unshift(...late.splice(0)); } return [...out, ...late, ...left]; }
  for (let q = out.length; left.length; q++) take(left.find(x => K[x[0]][KIND] === mix[q % mix.length] && (x[1].length < 60 || !first)) || left[0]); return out;
}
const edge = i => i === knot.mid ? '#ffffff' : (knot.why.get(i) || []).length > 1 ? '#8fd3ee' : '#f2c14e';
function knotOf() { // choose the things for this page and sort the clippings under them
  const all = ties(S), want = few(), pages = Math.ceil(all.length / want), g_ = pages ? (S.g || 0) % pages : 0, mine = all.slice(g_ * want, (g_ + 1) * want), why_ = new Map();
  mine.forEach(([k, l]) => l.forEach(i => (why_.get(i) || why_.set(i, []).get(i)).push(k)));
  const ids = S.c == null ? thing(S.k)[IDS] : [], mid_ = S.c ?? -1, t0 = mid_ >= 0 ? +new Date(C[mid_][1]) : 0;
  const g = mine.map(([k, l]) => ({ k, all: l, l: mid_ >= 0 ? l.slice().sort((a, b) => Math.abs(+new Date(C[a][1]) - t0) - Math.abs(+new Date(C[b][1]) - t0)) : even(l) }));
  knot = { mid: mid_, g, why: why_, pages, lone: even(ids.filter(i => !why_.has(i))), total: mid_ >= 0 ? why_.size : ids.length, all: new Set(), t: 20, lines: [], rest: true };
}
const even = l => { const o = [], m = l.length; for (let step = Math.max(1, m >> 4), a = 0; a < step; a++) for (let q = a; q < m; q += step) o.push(l[q]); return o; }; // from across the years, not only the first of them
function knit() { // where everything goes
  const base = wallPlaces().map(a => a.slice(0, 4)); marks = []; const small = W < 700, G = knot.g, m = G.length, P = 5, B = small ? 5 : 8, labels = new Map();
  tags.replaceChildren(); const put = (k, mid) => { const b = btn(null, () => mid ? pickOut(null) : pickOut(k), 'tag' + (mid ? ' mid' : '')); b.append(el('b', thing(k)[NAME])); b.append(el('small', num(mid ? knot.total : G.find(x => x.k === k).all.length))); if (!mid) { b.setAttribute('aria-pressed', S.w === k); } tags.append(b); labels.set(k, b); return b; };
  const head = S.c == null ? put(S.k, true) : null; if (head) { head.style.maxWidth = Math.min(W * .37, 330) + 'px'; for (let f = small ? 20 : 26; f > 14 && head.firstChild.scrollWidth > head.firstChild.clientWidth + 1; f--) head.style.fontSize = f + 'px'; } const cw = head ? head.offsetWidth + 6 : small ? 84 : 150, ch = head ? head.offsetHeight + 4 : small ? 56 : 100, mw = Math.max(cw, small ? 92 : 170);
  const spots = small ? ['tl', 'tr', 'bl', 'br', 'l', 'r'] : ['tl', 'tr', 'bl', 'br', 'l', 'r', 't', 'b'], use = spots.slice(0, m), third = use.includes('t'), gap = Math.max(small ? 16 : 22, H * .055), sideW = (W - mw) / 2 - B - 6, midH = Math.max(ch + 18, m > 4 ? H * .27 : H * .2), rowH = (H - midH) / 2 - gap - 3, colW = third ? (W - B * 4) / 3 : (W - B * 3) / 2, cy = H / 2;
  const area = { tl: [B, 3, colW, rowH, 0, 0], tr: [W - B - colW, 3, colW, rowH, 1, 0], bl: [B, H - 3 - rowH, colW, rowH, 0, 1], br: [W - B - colW, H - 3 - rowH, colW, rowH, 1, 1], l: [B, cy - midH / 2, sideW, midH, 0, .5], r: [W - B - sideW, cy - midH / 2, sideW, midH, 1, .5], t: [B * 2 + colW, 3, colW, rowH, .5, 0], b: [B * 2 + colW, H - 3 - rowH, colW, rowH, .5, 1] };
  // the wide places go to the things with the most clippings
  const order = G.map((x, q) => q).sort((a, b) => G[b].l.length - G[a].l.length), seat = []; order.forEach((q, z) => { seat[q] = use[z]; }); near_(seat);
  G.forEach((x, q) => { const b = put(x.k), a = area[seat[q]]; b.style.maxWidth = a[2] - P * 2 + 'px'; x.a = a; if (b.scrollWidth > b.clientWidth + 1 || b.firstChild.scrollWidth > b.firstChild.clientWidth + 1) b.classList.add('two'); x.lw = b.offsetWidth; x.T = b.offsetHeight + (b.classList.contains('two') ? 5 : 3); });
  const wOf = (i, t) => Math.max(t * .55, Math.min(t * 1.7, C[i][7] / D.th * t));
  const flow = (l, t, w) => { const o = []; let x = 0, y = 0, far = 0; for (const i of l) { const z = wOf(i, t); if (x && x + z > w) { x = 0; y += t + 2; } o.push([i, x, y, z]); x += z + 2; far = Math.max(far, x - 2); } return [o, o.length ? y + t : 0, far]; };
  let two = [...knot.why].filter(x => x[1].length > 1).sort((a, b) => b[1].length - a[1].length || a[0] - b[0]).map(x => x[0]).slice(0, small ? (H < 330 ? 5 : 10) : 22), r, t, apart; const lo = small ? 14 : 20, hi = small ? 44 : 78;
  for (let go_ = 0; go_ < 30; go_++) {
    apart = new Set(two); const lists = G.map(x => x.l.filter(i => !apart.has(i) && (knot.why.get(i)[0] === x.k || knot.why.get(i).length < 2 || homeOf(i) === x.k) && homeOf(i) === x.k));
    for (t = hi; t > lo; t--) if (G.every((x, q) => x.T + flow(lists[q], t, x.a[2] - P * 2)[1] + P <= x.a[3])) break;
    r = base.slice(); knot.all = new Set(); knot.t = t; knot.over = [];
    G.forEach((x, q) => { const [ax, ay, aw, ah, px, py] = x.a; let [o, h, w] = flow(lists[q], t, aw - P * 2), cut = 0; const room = ah - x.T - P; if (h > room) { const k = o.filter(z => z[2] + t <= room), lastY = k.length ? k[k.length - 1][2] : 0; while (k.length && k[k.length - 1][2] === lastY && k[k.length - 1][1] + k[k.length - 1][3] > aw - P * 2 - 34) k.pop(); cut = o.length - k.length; h = k.length ? lastY + t : 0; const e = k[k.length - 1]; o = k; w = aw - P * 2; x.more = [cut, e ? e[1] + e[3] + 5 : 0, (e ? e[2] : 0) + t / 2]; } else x.more = null;
      const bw = Math.min(aw, Math.max(w, x.lw) + P * 2), bh = x.T + (h ? h + P : 3); x.b = [ax + (aw - bw) * (px === .5 ? .5 : px ? .92 : .08), ay + (ah - bh) * (py === .5 ? .5 : py ? .8 : .2), bw, bh];
      const off_ = Math.max(0, 0); o.forEach(([i, X, Y, w_]) => { r[i] = [x.b[0] + P + X + off_, x.b[1] + x.T + Y, w_, t]; knot.all.add(i); }); });
    // the middle, and under a word in the middle the clippings that share nothing else shown here
    const cx = W / 2; knot.box = [cx - cw / 2, cy - ch / 2, cw, ch]; knot.tail = null; if (head) { const q = flow(knot.lone, Math.min(t, 20), Math.max(cw, mw - 6)), room = Math.max(0, midH - ch - 4), tt = Math.min(t, 20), k = q[0].filter(z => z[2] + tt <= room); const y0 = cy - midH / 2 + (k.length ? 0 : (midH - ch) / 2); knot.box[1] = k.length ? y0 : cy - ch / 2; const rows = {}; k.forEach(z => { rows[z[2]] = Math.max(rows[z[2]] || 0, z[1] + z[3]); }); k.forEach(([i, X, Y, w_]) => { r[i] = [cx - rows[Y] / 2 + X, knot.box[1] + ch + 4 + Y, w_, tt]; knot.all.add(i); }); if (k.length) knot.tail = [cx - Math.max(cw, mw) / 2, knot.box[1], Math.max(cw, mw), ch + 4 + k[k.length - 1][2] + tt]; }
    else { r[knot.mid] = knot.box.slice(); knot.all.add(knot.mid); knot.box[3] += 0; }
    // a clipping that shares two things looks for free room between them
    const solid = [...G.map(x => x.b), knot.tail || [knot.box[0], knot.box[1], knot.box[2], knot.box[3]], ...(TOUCH && !head && small ? [[cx - 32, cy, 64, ch / 2 + 66]] : [])], bt = Math.min(hi, t * 1.2), no = []; for (const i of two) { const w_ = wOf(i, bt), my = G.filter(x => knot.why.get(i).includes(x.k)).map(x => x.b), tx = my.reduce((a, b) => a + b[0] + b[2] / 2, 0) / my.length, ty = my.reduce((a, b) => a + b[1] + b[3] / 2, 0) / my.length; let bst = null, low = 1e9;
      for (let y = 3; y + bt < H - 3; y += 5) for (let x = 4; x + w_ < W - 4; x += 5) { if (solid.some(b => x - 5 < b[0] + b[2] && x + w_ + 5 > b[0] && y - 5 < b[1] + b[3] && y + bt + 5 > b[1])) continue; const d = Math.hypot(x + w_ / 2 - tx, y + bt / 2 - ty); if (d < low) { low = d; bst = [x, y, w_, bt]; } }
      if (bst) { solid.push(bst); r[i] = bst; knot.all.add(i); } else no.push(i); }
    if (!no.length) break; two = two.filter(i => !no.includes(i));
  }
  if (!knot.all.size) { const i = thing(S.k)[IDS][0]; r[i] = [W / 2 - 10, knot.box[1] + knot.box[3] + 3, 20, lo]; knot.all.add(i); } // no room for any: at least the first
  knot.apart = apart; const c = [W / 2, knot.box[1] + knot.box[3] / 2], close_ = (b, x, y) => [Math.max(b[0] + 6, Math.min(b[0] + b[2] - 6, x)), Math.max(b[1] + 4, Math.min(b[1] + b[3] - 4, y))]; knot.lines = []; G.forEach(x => knot.lines.push([...c, ...close_(x.b, ...c), x.k, -1, x.all.length]));
  apart.forEach(i => { const q = r[i]; if (!knot.all.has(i)) return; const p = [q[0] + q[2] / 2, q[1] + q[3] / 2]; knot.why.get(i).forEach(k => knot.lines.push([...p, ...close_(G.find(x => x.k === k).b, ...p), k, i])); });
  G.forEach(x => { const b = labels.get(x.k); b.style.transform = 'translate(' + (x.b[0] + P).toFixed(1) + 'px,' + (x.b[1] + 1).toFixed(1) + 'px)'; }); if (head) head.style.transform = 'translate(' + (W / 2 - head.offsetWidth / 2).toFixed(1) + 'px,' + (knot.box[1] + 1).toFixed(1) + 'px)';
  return r;
}
const homeOf = i => { const l = knot.why.get(i); return l.length < 2 ? l[0] : l.reduce((a, b) => knot.g.find(x => x.k === b).all.length < knot.g.find(x => x.k === a).all.length ? b : a); }; // the smallest group it is in
function near_(seat) { // things that share clippings sit next to each other, as far as the seats allow
  const G = knot.g, at_ = { tl: [0, 0], t: [1, 0], tr: [2, 0], l: [0, 1], r: [2, 1], bl: [0, 2], b: [1, 2], br: [2, 2] }, pull_ = (a, b) => { let c = 0; for (const [, l] of knot.why) if (l.length > 1 && l.includes(G[a].k) && l.includes(G[b].k)) c++; return c; }, m = G.length, p = G.map((_, a) => G.map((_, b) => a === b ? 0 : pull_(a, b)));
  const wide_ = z => z === 'l' || z === 'r', cost = () => { let c = 0; for (let a = 0; a < m; a++) { c += wide_(seat[a]) ? G[a].l.length * .35 : 0; for (let b = a + 1; b < m; b++) if (p[a][b]) { const u = at_[seat[a]], v = at_[seat[b]]; c += p[a][b] * Math.hypot(u[0] - v[0], u[1] - v[1]); } } return c; };
  let now = cost(); for (let z = 0; z < 6; z++) { let better = false; for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) { [seat[a], seat[b]] = [seat[b], seat[a]]; const c = cost(); if (c < now - 1e-6) { now = c; better = true; } else [seat[a], seat[b]] = [seat[b], seat[a]]; } if (!better) break; }
}
function drawKnot(v) { // v: how far the lines and frames have come in, 0 to 1
  const x = g, w = S.w != null && S.w !== S.k ? S.w : null, on = k => w == null || k === w; x.setTransform(DPR, 0, 0, DPR, 0, 0); x.globalAlpha = 1; x.fillStyle = '#10161a'; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  for (const [a, b, c, d, k, i, m] of knot.lines) { const y = i < 0 ? on(k) : w == null || knot.why.get(i).includes(w); x.globalAlpha = v * (y ? i < 0 ? .75 : .6 : .12); x.strokeStyle = i < 0 ? '#f2c14e' : '#8fd3ee'; x.lineWidth = i < 0 ? Math.min(5, 1.4 + Math.sqrt(m) * .5) : 1.3; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  knot.g.forEach(q => { const b = q.b; x.globalAlpha = v; x.fillStyle = '#1e282e'; x.strokeStyle = w === q.k ? '#f2c14e' : '#3c494f'; x.lineWidth = w === q.k ? 2 : 1; x.beginPath(); x.roundRect(b[0], b[1], b[2], b[3], 7); x.fill(); x.stroke(); if (q.more) { x.globalAlpha = v * (on(q.k) ? 1 : .3); x.fillStyle = '#c9ccc2'; x.font = '13.5px Ser,Georgia,serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('+' + num(q.more[0]), b[0] + 5 + q.more[1], b[1] + q.T + q.more[2]); x.textBaseline = 'alphabetic'; } });
}
function chips(a_) { // the clippings themselves
  const w = S.w != null && S.w !== S.k ? S.w : null; knot.all.forEach(i => { if (i === knot.mid) return; const q = cur[i], b = (knot.why.get(i) || []).length > 1 ? 2 : 1.2; g.globalAlpha = a_(i) * (w == null || (knot.why.get(i) || []).includes(w) ? 1 : .16); g.fillStyle = edge(i); g.fillRect(q[0] - b, q[1] - b, q[2] + b * 2, q[3] + b * 2); const al = g.globalAlpha; tile(g, i, al); g.globalAlpha = 1; });
  const i = knot.mid; if (i < 0) return; const q = cur[i], m = top(i), z = D.strip[i], rt = q[2] / q[3], sw = Math.min(z[0], z[1] * rt); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(q[0] - 3, q[1] - 3, q[2] + 6, q[3] + 6); g.fillStyle = '#cfcabc'; g.fillRect(...q); g.imageSmoothingQuality = 'high'; if (m.ok) g.drawImage(m, 0, i % D.sr[1] * D.sr[0], sw, sw / rt, ...q); else tile(g, i, 1);
}
function resting() { // until the handle is moved there is nothing in the way: a white edge shows which clipping is being read
  const q = cur[at], x = q[0] + q[2] / 2, y = q[1] + q[3], up = y + 66 > H, gy = up ? q[1] - 35 : y + 35; o.strokeStyle = '#fff'; o.lineWidth = 3; o.strokeRect(q[0] - 1.5, q[1] - 1.5, q[2] + 3, q[3] + 3); if (!TOUCH) return;
  const gx = Math.max(31, Math.min(W - 31, x)); for (const [c, w] of [['#0b0f11', 11], ['#f2eee3', 6]]) { o.strokeStyle = c; o.lineWidth = w; o.lineCap = 'round'; o.beginPath(); o.moveTo(x, up ? q[1] - 2 : y + 2); o.lineTo(gx, gy); o.stroke(); } grip.style.transform = 'translate(' + gx + 'px,' + gy + 'px)';
}
const paint = () => { drawKnot(1); chips(() => 1); };
/* the flight: every clipping keeps its own place on the wall, so it can leave it and go back */
function fly(ms, frame, end) { if (calm) { anim = 0; return end(); } const t0 = performance.now(), f = t => { const q = Math.max(0, Math.min(1, (t - t0) / ms)); if (q < 1) { anim = requestAnimationFrame(f); frame(q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2); } else { anim = 0; end(); } }; anim = requestAnimationFrame(f); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, over.width, over.height); grip.hidden = true; }
const between = (a, b, e) => a.map((x, j) => x + (b[j] - x) * e);
function dress() { body.dataset.v = under_(S); grip.className = knot ? 'page' : 'knot'; }
function weave(was) {
  clearTimeout(rest); clearTimeout(tour); touched = true; hint(''); halo = null; lamp = null; mouse = null; held = false; const only = knot && under_(was) === 'near' && mids(was) === mids(S);
  if (only) { mark_(); if (S.w != null && was.w !== S.w) { const l = knot.g.find(x => x.k === S.w); if (l && !l.all.includes(at)) at = l.l.find(i => knot.all.has(i)) ?? at; } else if (!knot.all.has(at)) at = first(); lit_(); show(); foot(); if (!anim) { eye = mid(at); paint(); glass(); } tell(); return; }
  if (anim) { cancelAnimationFrame(anim); anim = 0; } const old = knot, from = cur.length ? cur.map(a => a.slice()) : null, y0 = stage.getBoundingClientRect().top; knotOf(); if (S.w != null && !knot.g.some(x => x.k === S.w)) S.w = null; dress(); foot(); bar();
  if (!read.firstChild) { at = Math.max(at, 0); show(true); } W = 0; W = stage.clientWidth; H = stage.clientHeight; for (const c of [cv, over]) { c.width = W * DPR; c.height = H * DPR; } if (!sheet.complete || !sheet.naturalWidth) { cur = []; W = 0; return; }
  to = knit(); const wall_ = wallPlaces(), dy = y0 - stage.getBoundingClientRect().top; marks = []; if (!knot.all.has(at) || knot.mid >= 0) at = first(); lit_(); mark_(); show(); foot();
  const start = from ? from.map((a, i) => old && !old.all.has(i) ? wall_[i].slice(0, 4) : [a[0], a[1] + dy, a[2], a[3]]) : to, stay = i => !old || old.all.has(i); tags.classList.add('off');
  const done = () => { cur = to.map(a => a.slice(0, 4)); eye = mid(at); tags.classList.remove('off'); paint(); glass(); tell(); };
  if (!from) return done(); cur = start.map(a => a.slice()); const gone = old ? [] : start.map((_, i) => i).filter(i => !knot.all.has(i));
  fly(old ? 620 : 820, e => { for (const i of knot.all) cur[i] = between(start[i], to[i], e); drawKnot(Math.max(0, e * 2 - 1)); if (e < .6) for (const i of gone) tile(g, i, (1 - e / .6) * .9); chips(i => stay(i) ? 1 : e); }, done);
}
const first = () => knot.mid >= 0 ? knot.mid : (() => { const c = curio(S.k); return c && knot.all.has(c[2]) ? c[2] : [...knot.apart].find(i => knot.all.has(i)) ?? [...knot.all][0]; })();
function lit_() { const q = S.w != null && S.w !== S.k ? knot.g.find(x => x.k === S.w) : null; lit = q ? new Set(q.all.filter(i => knot.all.has(i))) : knot.all; if (q && !lit.size) lit = knot.all; }
function mark_() { [...tags.children].forEach(b => { if (b.classList.contains('mid')) return; const k = knot.g[[...tags.children].filter(x => !x.classList.contains('mid')).indexOf(b)].k; b.setAttribute('aria-pressed', S.w === k); b.classList.toggle('dim', S.w != null && S.w !== S.k && S.w !== k); }); }
function flyHome(f) { // everything goes back to its own place
  const end = cur.map(a => a.slice()), dy = f.top - stage.getBoundingClientRect().top, was = f.all, start = end.map((a, i) => was.has(i) ? [f.cur[i][0], f.cur[i][1] + dy, f.cur[i][2], f.cur[i][3]] : a); if (calm) return;
  const done = () => { cur = end; draw(); glass(); }; cur = start.map(a => a.slice()); fly(720, e => { ground(g); for (let i = 0; i < n; i++) if (was.has(i)) cur[i] = between(start[i], end[i], e); for (let i = 0; i < n; i++) if (!was.has(i)) tile(g, i, e * (lit && !lit.has(i) ? .2 : 1)); was.forEach(i => tile(g, i, 1)); }, done);
}
const pickOut = k => { const w = k === S.w ? null : k; if (w == null && S.w == null) return; picked = w != null; go({ ...S, w }, true); }; // one thing alone, or all of them again
function status() { // under the sentence: why this clipping is here
  const w = $('with'); if (!w) return; const p = el('span', null, 'st'), k = S.w != null && S.w !== S.k ? S.w : null, y = why(at), say_ = l => l.forEach((q, z) => p.append(z ? z === l.length - 1 ? ' and ' : ', ' : '', el('b', K[q][NAME])));
  if (picked && k != null) { p.append(el('b', K[k][NAME]), ': ' + many(knot.g.find(x => x.k === k).all.length, S.c != null ? 'other clipping' : 'clipping')); }
  else if (at === knot.mid) { const c = [...knot.why.values()].filter(x => x.length > 1).length; p.append(many(knot.total, 'clipping') + (knot.total === 1 ? ' connects' : ' connect')); if (c) p.append(', ', el('i', num(c) + ' more than once')); } else if (S.c != null) { p.append(knot.why.get(at).length > 1 ? 'Shares ' : 'Also has ', ''); say_(knot.why.get(at)); } else { const l = knot.why.get(at) || []; if (l.length) { p.append('With '); say_(l); } else p.append(many(knot.total, 'clipping')); }
  w.replaceChildren(p); const lk = S.c == null ? k != null ? () => asList(S.k, k) : () => asList(S.k) : k != null ? () => asList(k) : null; if (lk) w.append(btn('As a list', lk, 'aslist')); glass(); const b = $('foot').querySelector('.mv'); if (b) nearFoot($('foot'));
}
function nearFoot(f) {
  f.className = 'near'; const k = S.w != null && S.w !== S.k ? S.w : null, back_ = btn('Back to wall', () => go({ v: 'home', k: null }), 'towall'); let b;
  if (picked && k != null) b = btn('Center this ' + ({ c: 'name', p: 'name', i: 'name', l: 'place' }[K[k][KIND]] || 'word'), () => follow(k), 'mv y'); else if (at !== knot.mid && at >= 0) b = btn('Center this clipping', () => { if (ties({ c: at }).length) gather(at); else into(); }, 'mv y');
  else if (knot.pages > 1) b = btn('Other connections', () => go({ ...S, w: null, g: (S.g || 0) + 1 }, true), 'mv'); const was = f.contains(document.activeElement); f.replaceChildren(back_, ...(b ? [b] : [])); if (was && b) b.focus({ preventScroll: true });
}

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
const MIX = { c: 'tltptcstltpti', s: 'cctclctctcpctc', else: 'ctctlsctcptltci' };
const both = () => { const k = thing(S.k)[IDS]; if (S.j == null) return k; const o = new Set(thing(S.j)[IDS]); return k.filter(i => o.has(i)); };
function say() { // above a list of clippings
  const s = $('say'), t = thing(S.k), ids = t[IDS]; s.replaceChildren(); const p = el('p'), d = el('div', null, 'act'), up = btn('Back to the connections', () => S.d ? back() : go({ v: 'near', c: null, k: S.k, w: S.j, g: 0, path: S.path }, true), 'upto'); d.append(up);
  if (S.j != null) { const o = thing(S.j), c = both().length; p.append(el('mark', t[NAME]), ' and ', el('mark', o[NAME], 'two'), c === 1 ? ' are both in this clipping.' : ' are both in these ' + num(c) + ' clippings.'); d.append(btn('All ' + num(ids.length) + ' with ' + t[NAME], () => go({ v: 'web', k: S.k, j: null, path: S.path }, true), 'b')); s.append(p, d); return; }
  const y0 = C[ids[0]][1].slice(0, 4), y1 = C[ids[ids.length - 1]][1].slice(0, 4), cases = new Set(ids.flatMap(i => C[i][4])).size;
  p.append(el('mark', t[NAME]), t[KIND] === 's' ? '. ' + t[ABOUT] + ' ' : t[KIND] === 'c' ? ', ' + t[ABOUT] + '. ' : ': ', many(ids.length, 'clipping') + (t[KIND] !== 'c' && t[KIND] !== 's' && cases > 1 ? ' about ' + num(cases) + ' people executed' : '') + (ids.length === 1 && t[KIND] === 'c' ? '' : y0 === y1 ? ', ' + y0 : ', ' + y0 + ' to ' + y1) + '.'); s.append(p, d);
  if (t[NAME] === 'The traveling rope') d.append(btn('Map of the ropes', ropes, 'b'));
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
  const L = links(i), main = L.find(x => x[2] === S.k) || L.find(x => x[2] === S.j), next = k => k === S.k ? 0 : S.base === 'home' ? light(k) : follow(k); // on the wall a word lights up, among the connections it goes to the middle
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
  D.ropes.forEach(([t, l, note], ri) => { const b = el('div', null, 'rp'), h = el('h3'), tb = btn(t, () => { panel.querySelectorAll('h3 button').forEach(z => z.setAttribute('aria-pressed', z === tb)); map(ri); }), row = el('div'); h.append(tb); b.append(h); l.forEach(([k, y, q]) => { const z = btn(K[k][NAME], () => follow(k)); z.append(el('small', y + (q ? ', probably' : ''))); row.append(z); }); b.append(row); if (note) b.append(el('p', note)); panel.append(b); }); panel.hidden = false; panel.scrollTop = 0; x.focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) panel.querySelector('.x').click(); else if (e.key === 'Escape' && S.v === 'clip') close(); else if (S.v === 'clip' && !/INPUT/.test(e.target.tagName) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const b = $('paper').querySelectorAll('.nv button'); if (b.length) b[e.key === 'ArrowLeft' ? 0 : 1].click(); } });
let rz, lw = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const w = lw !== innerWidth; lw = innerWidth; if (onWall()) { if (anim) { cancelAnimationFrame(anim); anim = 0; } tags.classList.remove('off'); foot(); size(true); if (knot) mark_(); show(); } else if (w && under_(S) === 'web') { list(); } }, 160); });
document.fonts.ready.then(arrive);
text().catch(() => 0);
})();

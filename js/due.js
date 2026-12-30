/* due-process.html and the short part on index.html. Data: data/due.js, written by tools/build_due.py. */
(function () {
  'use strict';
  const D = window.GTD_DUE, $ = id => document.getElementById(id);
  if (!D) { return; }
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  function node(tag, text, cls) { const n = document.createElement(tag); if (text) { n.textContent = text; } if (cls) { n.className = cls; } return n; }
  function day(s) { const p = s.split('-').map(Number); return MONTHS[p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
  const has = k => D.cases.filter(c => c[k]), early = c => c.date < '1933', plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const median = v => { const s = v.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const M = has('minutes'), T = has('trial'), L = has('lawyer'), J = has('jury'), ME = M.filter(early), TE = T.filter(early), ML = M.filter(c => !early(c));
  const A = D.appeals, P = D.pace, law = v => L.filter(c => c.lawyer.v === v), jury = (v, a, b) => J.filter(c => c.jury.v === v && +c.date.slice(0, 4) >= a && +c.date.slice(0, 4) <= b);
  const WORDS = 'none one two three four five six seven eight nine ten eleven twelve thirteen'.split(' ');

  document.querySelectorAll('[data-due]').forEach(n => {
    const v = { all: D.all, cases: D.cases.length, black: D.cases.filter(c => c.race === 'Black').length, white: D.cases.filter(c => c.race === 'White').length,
      min: M.length, mine: ME.length, minmed: median(ME.map(c => c.minutes.v)), min20: ME.filter(c => c.minutes.v <= 20).length, minl: ML.length,
      minlo: Math.min(...ML.map(c => c.minutes.v)), minhi: Math.max(...ML.map(c => c.minutes.v)),
      tri: T.length, trie: TE.length, trimed: median(TE.map(c => c.trial.wait)), tri7: TE.filter(c => c.trial.wait <= 7).length, left40: TE.filter(c => c.trial.left <= 40).length,
      facts: D.facts, apb: Math.round(100 * A.black.yes / A.black.n) + '%', apw: Math.round(100 * A.white.yes / A.white.n) + '%', coun: has('counsel').length, counapp: has('counsel').filter(c => c.counsel.v === 'appointed').length,
      asks: has('delay').length + has('venue').length, askno: has('delay').filter(c => c.delay.v === 'refused').length + has('venue').filter(c => c.venue.v === 'refused').length,
      plea: has('plea').length, pleag: has('plea').filter(c => c.plea.v !== 'not guilty').length, bench: has('bench').length, hung: has('hung').length,
      pacen: P.black.n + P.white.n + P.rape.n, bdbyes: D.board.black.yes, bdbn: D.board.black.n, bdwyes: D.board.white.yes, bdwn: D.board.white.n,
      law: L.length, lawnone: law('none').length, lawday: law('day').length, lawdays: law('days').length,
      jur: J.length, juryes: jury('yes', 0, 9999).length, jurold: jury('yes', 1880, 1900).length, juroldall: jury('yes', 1880, 1900).length + jury('no', 1880, 1900).length,
      jurnew: jury('yes', 1901, 1962).length, jurnewall: jury('yes', 1901, 1962).length + jury('no', 1901, 1962).length }[n.dataset.due];
    const t = n.dataset.word !== undefined && WORDS[v] ? WORDS[v] : String(v);
    n.textContent = n.dataset.cap !== undefined ? t[0].toUpperCase() + t.slice(1) : t;
  });

  function cite(q) {
    const out = document.createDocumentFragment();
    q.s.forEach((s, i) => { if (i) { out.append('; '); } const a = node('a', D.sources[s][0]); a.href = D.sources[s][1]; if (/^http/.test(a.getAttribute('href'))) { a.rel = 'noopener noreferrer'; } out.append(a); });
    return out;
  }
  function person(c, text, q) {
    const li = node('li'), a = node('a', c.name), s = node('small', text + ' '); a.href = 'index.html#r-' + c.id; s.append(cite(q)); li.append(a, s); return li;
  }
  /* A bar that opens to show the people counted in it. */
  function bar(label, list, all, text, key) {
    const d = node('details', null, 'due-bar'), s = node('summary'), p = node('p'), track = node('div'), fill = node('i'), ul = node('ul', null, 'mob-names');
    p.append(node('span', label), node('b', `${list.length} of ${all}`)); fill.style.width = 100 * list.length / all + '%'; track.append(fill); s.append(p, track); d.append(s, ul);
    list.forEach(c => ul.append(person(c, text(c), c[key]))); return d;
  }
  function bars(id, list, key, bins, value, text) {
    const host = $(id); if (!host) { return; }
    bins.forEach(([label, a, b]) => {
      const g = list.filter(c => value(c) >= a && value(c) <= b).sort((x, y) => value(x) - value(y) || x.date.localeCompare(y.date));
      if (g.length) { host.append(bar(label, g, list.length, text, key)); }
    });
  }
  const ran = c => `Executed ${day(c.date)}.`, note = q => q.n ? ' ' + q.n : '';
  bars('due-minutes', M, 'minutes', [['10 minutes or less', 0, 10], ['11 to 20 minutes', 10.01, 20], ['21 to 30 minutes', 20.01, 30], ['31 to 60 minutes', 30.01, 60], ['More than an hour', 60.01, 1e9]], c => c.minutes.v,
    c => (/^(About|Less|Four|Fifteen|Locked)/.test(c.minutes.n) ? '' : c.minutes.v + ' minutes. ') + (c.minutes.n ? c.minutes.n + ' ' : '') + ran(c));
  bars('due-wait', T, 'trial', [['1 to 3 days', 0, 3], ['4 to 7 days', 4, 7], ['8 to 14 days', 8, 14], ['15 to 30 days', 15, 30], ['More than 30 days', 31, 1e9]], c => c.trial.wait,
    c => `${plural(c.trial.wait, 'day')}. Tried ${day(c.trial.trial)}.${note(c.trial)}`);
  bars('due-left', T, 'trial', [['30 to 40 days', 0, 40], ['41 to 60 days', 41, 60], ['61 to 100 days', 61, 100], ['More than 100 days', 101, 1e9]], c => c.trial.left,
    c => `${c.trial.left} days. ${ran(c)}`);
  if ($('due-lawyer')) {
    [['No lawyer at the trial', 'none'], ['A lawyer found on the day of the trial, or the night before', 'day'], ['A lawyer one to three days before', 'days'], ['A lawyer about a week before', 'week']].forEach(([label, v]) =>
      $('due-lawyer').append(bar(label, law(v), L.length, c => `${c.date.slice(0, 4)}. ${c.lawyer.n}`, 'lawyer')));
  }
  if ($('due-asks')) {
    [['More time, refused', 'delay', 'refused'], ['More time, granted', 'delay', 'granted'], ['Another place or outside jurors, refused', 'venue', 'refused'], ['Another place or outside jurors, granted', 'venue', 'granted']].forEach(([label, k, v]) =>
      $('due-asks').append(bar(label, has(k).filter(c => c[k].v === v), has('delay').length + has('venue').length, c => `${c.date.slice(0, 4)}.${note(c[k])}`, k)));
  }
  /* Three plain bars that share a scale. */
  function plain(id, rows, top, label) {
    const host = $(id); if (!host) { return; }
    rows.forEach(([name, value, text]) => {
      const row = node('div'), p = node('p'), track = node('div'), fill = node('i'); p.append(node('span', name), node('b', text)); fill.style.width = 100 * value / top + '%'; track.append(fill); row.append(p, track); host.append(row);
    });
    host.setAttribute('role', 'group'); host.setAttribute('aria-label', label);
  }
  const KIND = [['black', 'Black people executed for murder'], ['white', 'White people executed for murder'], ['rape', 'Black men executed for rape or attempted rape']];
  plain('due-pace', KIND.map(([k, n]) => [n, P[k].median, `${Math.round(P[k].median)} days (${P[k].n} people)`]), Math.max(P.black.median, P.white.median), 'Middle number of days from the alleged crime to the execution');
  plain('due-appeals', KIND.map(([k, n]) => [n, A[k].yes / A[k].n, `${Math.round(100 * A[k].yes / A[k].n)}% (${A[k].yes} of ${A[k].n})`]), 0.5, 'Share with a published opinion of the high court');
  if ($('due-jury')) {
    const seen = {}, ul = node('ul', null, 'due-jury');
    J.forEach(c => {
      const k = c.jury.s[0] + c.jury.n, group = J.filter(x => x.jury.s[0] + x.jury.n === k); if (seen[k]) { return; } seen[k] = 1;
      const li = node('li', null, c.jury.v === 'yes' ? 'is-yes' : ''), h = node('p'); h.append(node('b', c.date.slice(0, 4) + ' '));
      if (group.length === 7) { const a = node('a', 'The Martinsville Seven'); a.href = 'pardon.html'; h.append(a); } else { const a = node('a', c.name); a.href = 'index.html#r-' + c.id; h.append(a); }
      const s = node('small', c.jury.n + (/[.]$/.test(c.jury.n) ? ' ' : '. ')); s.append(cite(c.jury)); li.append(h, s); ul.append(li);
    });
    $('due-jury').append(ul);
  }
  if ($('due-table')) {
    const t = node('table'), tr = node('tr'), head = node('thead'), body = node('tbody');
    ['Name', 'Executed', 'Jury out', 'Lawyer', 'Plea', 'Crime to trial', 'Crime to execution'].forEach(x => { const th = node('th', x); th.scope = 'col'; tr.append(th); }); head.append(tr);
    const word = { none: 'None', day: 'Found that day', days: '1 to 3 days before', week: 'A week before' };
    D.cases.forEach(c => { const r = node('tr'), a = node('a', c.sort), td = node('th'); td.scope = 'row'; a.href = 'index.html#r-' + c.id; td.append(a); r.append(td);
      [c.date, c.minutes ? (c.minutes.v >= 120 ? Math.round(c.minutes.v / 60) + ' hours' : c.minutes.v + ' min') : '', c.lawyer ? word[c.lawyer.v] : '', c.plea ? c.plea.v[0].toUpperCase() + c.plea.v.slice(1) : '', c.trial ? plural(c.trial.wait, 'day') : '', c.trial || c.began ? (c.trial || c.began).total + ' days' : ''].forEach(x => r.append(node('td', x || '–'))); body.append(r); });
    t.append(head, body); $('due-table').append(t);
  }
})();

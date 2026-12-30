/* next-steps.html: the records that someone still has to request, by institution.
   The list comes from data/next-steps.js, which tools/build_data.py writes from the "Next steps" tab. */
(function () {
  'use strict';
  const D = window.GTD_NEXT, $ = id => document.getElementById(id);
  if (!D) { return; }
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  function day(s) { const p = s.split('-').map(Number); return MONTHS[p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
  function node(tag, text, cls) { const n = document.createElement(tag); if (text) { n.textContent = text; } if (cls) { n.className = cls; } return n; }
  function link(text, href) { const a = node('a', text); a.href = href; if (/^https:/.test(href)) { a.rel = 'noopener'; } return a; }
  function slug(s) { return s.toLowerCase().replace(/[^a-z]+/g, '-'); }

  function row(dl, term, text, cls) { if (!text) { return; } const d = node('div'); d.append(node('dt', term), node('dd', text, cls)); dl.append(d); }
  function card(s) {
    const el = node('article', null, 'next-card'); el.dataset.status = s.status; el.id = s.id;
    const head = node('div', null, 'next-head');
    head.append(node('h4', s.title));
    head.append(node('span', s.status === 'Asked' ? s.status + ' ' + day(s.asked) : s.status, 'next-status' + (s.status === 'Not yet asked' ? '' : ' is-asked')));
    const got = s.status === 'Received';
    el.append(head, node('p', s.ask, 'next-ask'));
    if (s.why) { const w = node('p', null, 'next-why'); w.append(node('b', got ? 'What it shows. ' : 'It may show. '), s.why); el.append(w); }
    const p = node('p', null, 'next-links');
    if (got) {
      const paper = (window.GTD_COURT || []).find(c => s.people.includes(c.eid));
      if (paper) { p.append(link('Read the papers', 'index.html#court-' + paper.id)); }
    }
    s.people.forEach(x => p.append(link(D.names[x] + ', case file', 'index.html#r-' + x)));
    if (p.childElementCount) { el.append(p); }
    if (s.where || s.form || s.link) {
      const d = node('details', null, 'next-find'), dl = node('dl');
      d.append(node('summary', 'Where to find it'));
      row(dl, 'Location', s.where, 'next-where'); row(dl, 'Format', s.form); d.append(dl);
      if (s.link) { const c = node('p'); c.append(link('Open the catalog or source', s.link)); d.append(c); }
      el.append(d);
    }
    return el;
  }
  function boxes() {
    const wrap = node('section', null, 'next-boxes'); wrap.id = 'boxes';
    wrap.append(node('h3', 'Execution files, box by box'));
    wrap.append(node('p', 'Accession 41558, series II.E. Each name opens the case file on this site. A star marks a case in the pardon review.'));
    [...new Set(D.files.map(f => f.box))].forEach(b => {
      const files = D.files.filter(f => f.box === b), d = node('details'), t = node('table'), body = node('tbody');
      const first = files[0].date.slice(0, 4), last = files[files.length - 1].date.slice(0, 4);
      d.append(node('summary', 'Box ' + b + ' · ' + files.length + ' files · ' + (first === last ? first : first + '–' + last)));
      const hr = node('tr'); ['Folder', 'File', 'Name', 'Executed'].forEach(h => { const th = node('th', h); th.scope = 'col'; hr.append(th); });
      const thead = node('thead'); thead.append(hr);
      files.forEach(f => {
        const tr = node('tr'), nm = node('td'); nm.append(link(f.name, 'index.html#r-' + f.id));
        if (f.pardon) { const st = node('span', ' ★'); st.title = 'In the pardon review'; st.setAttribute('role', 'img'); st.setAttribute('aria-label', 'In the pardon review'); nm.append(st); }
        tr.append(node('td', String(f.folder)), node('td', String(f.no)), nm, node('td', day(f.date))); body.append(tr);
      });
      t.append(thead, body); d.append(t); wrap.append(d);
    });
    return wrap;
  }

  const list = $('next-list'), jump = $('next-jump'), records = D.steps.filter(s => s.kind === 'Record');
  [...new Set(D.steps.map(s => s.place))].forEach(place => {
    const mine = records.filter(s => s.place === place), about = D.steps.find(s => s.kind === 'Institution' && s.place === place);
    const sec = node('section', null, 'next-place'), id = slug(place); sec.id = id;
    sec.append(node('h2', place));
    if (about && about.why) { sec.append(node('p', about.why)); }
    if (about && about.ask) { sec.append(node('p', about.ask)); }
    if (about && about.link) { const p = node('p'); p.append(link('Visit the website', about.link)); sec.append(p); }
    [...new Set(mine.map(s => s.group))].forEach(g => {
      const div = node('div', null, 'next-group'); div.append(node('h3', g));
      mine.filter(s => s.group === g).forEach(s => div.append(card(s)));
      sec.append(div);
    });
    if (place === 'Library of Virginia' && D.files.length) { sec.append(boxes()); }
    list.append(sec);
    jump.append(link(place + ' (' + mine.length + ')', '#' + id));
  });

  const buttons = [...document.querySelectorAll('.next-filter button')];
  buttons[3].hidden = !records.some(s => s.status === 'Received');
  function show(v) {
    let n = 0;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.show === v)));
    document.querySelectorAll('.next-card').forEach(c => { c.hidden = !!v && c.dataset.status !== v; if (!c.hidden) { n++; } });
    document.querySelectorAll('.next-group').forEach(g => { g.hidden = !g.querySelector('.next-card:not([hidden])'); });
    document.querySelectorAll('.next-place').forEach(g => { g.hidden = !g.querySelector('.next-card:not([hidden])'); });
    $('next-count').textContent = v ? n + ' of ' + records.length + ' requests' : records.length + ' requests. ' + records.filter(s => s.status === 'Not yet asked').length + ' have not been made yet.';
  }
  buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.show)));
  show('');
  /* A printed list needs the box and folder numbers. */
  addEventListener('beforeprint', () => document.querySelectorAll('.next-find').forEach(d => { d.open = true; }));
  if (location.hash) { const t = $(location.hash.slice(1)); if (t) { t.scrollIntoView(); } }
})();

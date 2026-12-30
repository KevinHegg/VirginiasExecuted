/* The bar and menu at the top of every page. The list of pages and sections is here and nowhere else.
   The home page's own bar shows the section being read. Other pages get the same bar, and their links to one another fold into it. */
(function () {
  'use strict';
  var FIRST = [['pardon.html', 'Pardon cases'], ['wall.html', 'Wall of clippings'], ['index.html#find-person', 'Find a person']];
  var GROUPS = [
    ['Life', [['#pattern', 'The life'], ['mob.html', 'Mob threats'], ['due-process.html', 'Juries and lawyers'], ['#executions-by-year', 'Execution map'], ['#card-units', 'Race and offense'], ['#overview', 'Compare periods'], ['#small-acts', 'The bow tie']]],
    ['Body', [['#numbers', 'The body'], ['#map', 'Where bodies went'], ['#family-claims', 'Family claims'], ['#paper', 'Death records'], ['undertaker.html', 'The undertaker'], ['#law', 'The law'], ['#timeline', 'Timeline']]],
    ['Dignity', [['#dignity', 'The dignity'], ['#richmond', 'Richmond'], ['#card-session', 'Same years'], ['#remains', 'Remains'], ['photographs.html', 'Other photographs']]],
    ['Records', [['#records', 'Case files'], ['#names', 'Names'], ['#evidence', 'Evidence'], ['#press', 'Newspapers'], ['press-network.html', 'Press network'], ['sources.html', 'Source files'], ['execution-checks.html', 'Unconfirmed claims']]],
    ['About', [['#ai', 'How AI helped'], ['#sources', 'Sources'], ['next-steps.html', 'Next steps']]]
  ];
  /* sections with no line of their own in the menu, and the name to show for each */
  var ALSO = { pardon: ['Life', 'Case for pardon'], mob: ['Life', 'Due process'], circulation: ['Records', 'Press network'] };
  var file = location.pathname.split('/').pop() || 'index.html', home = file === 'index.html';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text) { e.textContent = text; } return e; }
  function link(to, text, cls) {
    var a = el('a', cls, text), h = to.charAt(0) === '#' ? (home ? to : 'index.html' + to) : (home && to.indexOf('index.html#') === 0 ? to.slice(10) : to);
    a.href = h;
    if (to === file) { a.setAttribute('aria-current', 'page'); }
    return a;
  }
  var bar = document.getElementById('topbar');
  if (!bar) {
    bar = el('div', 'topbar'); bar.id = 'topbar';
    var skip = document.querySelector('.skip'); document.body.insertBefore(bar, skip ? skip.nextSibling : document.body.firstChild);
  }
  bar.textContent = '';
  document.documentElement.classList.add('has-menu');
  var mark = link(home ? '#top' : 'index.html', 'Virginia’s Executed', 'wordmark'); if (home) { mark.setAttribute('href', '#top'); }
  var row = el('nav', 'm-first'); row.setAttribute('aria-label', 'Start here');
  FIRST.forEach(function (x) { row.appendChild(link(x[0], x[1])); });
  var btn = el('button', 'here'), clip = el('span', 'here-clip'), label = el('span', 'here-label', 'Contents'), icon = el('span', 'here-icon');
  btn.type = 'button'; btn.id = 'here'; btn.setAttribute('aria-controls', 'menu'); btn.setAttribute('aria-expanded', 'false'); icon.setAttribute('aria-hidden', 'true');
  clip.appendChild(label); btn.appendChild(clip); btn.appendChild(icon);
  var menu = el('nav', 'menu'); menu.id = 'menu'; menu.hidden = true; menu.setAttribute('aria-label', 'Contents');
  var line = el('span', 'progress'); line.setAttribute('aria-hidden', 'true');
  bar.appendChild(mark); bar.appendChild(row); bar.appendChild(btn); bar.appendChild(menu); bar.appendChild(line);

  var top = el('div', 'm-top'); FIRST.forEach(function (x) { top.appendChild(link(x[0], x[1])); });
  var tabs = el('div', 'menu-groups'), sets = el('div', 'm-sets'), tab = {}, set = {}, where = {}, picked = 'Life', now = null;
  tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Parts of the site');
  GROUPS.forEach(function (g) {
    var b = el('button', 'mg', g[0]), s = el('div', 'm-set'), h = el('h2', '', g[0]);
    b.type = 'button'; b.addEventListener('click', function () { pick(g[0]); });
    s.appendChild(h);
    g[1].forEach(function (x) {
      var a = link(x[0], x[1]); s.appendChild(a);
      if (x[0].charAt(0) === '#') { where[x[0].slice(1)] = [g[0], x[1], a]; }
      if (x[0] === file) { picked = g[0]; label.textContent = x[1]; }
    });
    tab[g[0]] = b; set[g[0]] = s; tabs.appendChild(b); sets.appendChild(s);
  });
  FIRST.forEach(function (x) { if (x[0] === file) { label.textContent = x[1]; } });
  Object.keys(ALSO).forEach(function (k) { where[k] = [ALSO[k][0], ALSO[k][1], null]; });
  menu.appendChild(top); menu.appendChild(tabs); menu.appendChild(sets);
  var scrim = el('div', 'scrim'); scrim.hidden = true; document.body.appendChild(scrim);
  function pick(g) { picked = g; Object.keys(tab).forEach(function (k) { tab[k].setAttribute('aria-pressed', k === g); set[k].classList.toggle('on', k === g); }); }
  function shut(focus) { if (menu.hidden) { return; } menu.hidden = true; scrim.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) { btn.focus(); } }
  var openedAt = 0;
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!menu.hidden) { shut(); return; }
    pick(now ? where[now][0] : picked); menu.hidden = false; scrim.hidden = false; btn.setAttribute('aria-expanded', 'true'); openedAt = window.pageYOffset;
  });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) { shut(); } });
  document.addEventListener('click', function (e) { if (!bar.contains(e.target)) { shut(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { shut(true); } });

  /* the home page: name the section being read, and draw how far down the page it is */
  var spots = home ? Object.keys(where).map(function (k) { return [k, document.getElementById(k)]; }).filter(function (x) { return x[1]; }) : [];
  spots.sort(function (a, b) { return a[1].compareDocumentPosition(b[1]) & 4 ? -1 : 1; });
  var waiting = false;
  function look() {
    waiting = false;
    var y = window.pageYOffset, room = document.documentElement.scrollHeight - window.innerHeight, here = null;
    bar.style.setProperty('--p', room > 0 ? Math.min(1, y / room).toFixed(4) : 0);
    if (!menu.hidden && Math.abs(y - openedAt) > 60) { shut(); }
    spots.forEach(function (s) { if (s[1].getClientRects().length && s[1].getBoundingClientRect().top <= window.innerHeight * .4) { here = s[0]; } });
    if (!home || here === now) { return; }
    now = here;
    Object.keys(where).forEach(function (k) { if (where[k][2]) { where[k][2].classList.toggle('is-here', k === now); } });
    label.textContent = now ? where[now][1] : 'Contents';
  }
  window.addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(look); } }, { passive: true });
  look();

  /* on a phone, the links to parts of this page fold into one line */
  Array.prototype.forEach.call(document.querySelectorAll('.chapter-nav,.next-jump,.claim-links'), function (n, i) {
    if (home) { return; }
    var b = el('button', 'm-page', 'On this page'); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
    n.id = n.id || 'on-this-page-' + i; b.setAttribute('aria-controls', n.id); n.parentNode.insertBefore(b, n);
    b.addEventListener('click', function () { var o = !n.classList.contains('open'); n.classList.toggle('open', o); b.setAttribute('aria-expanded', o); });
    n.addEventListener('click', function (e) { if (e.target.closest('a')) { n.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
  });
})();

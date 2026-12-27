/* pardon.html: the full list of cases, its search, and the way back from a case file. */
(function () {
  'use strict';
  var P = window.GTD_PARDON; if (!P) { return; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') { n.textContent = attrs[k]; } else { n.setAttribute(k, attrs[k]); } });
    (kids || []).forEach(function (k) { if (k) { n.appendChild(k); } });
    return n;
  }
  function day(d) { var p = d.split('-'); return MONTHS[p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }
  Array.prototype.forEach.call(document.querySelectorAll('[data-pardon]'), function (n) { n.textContent = P.counts[n.getAttribute('data-pardon')]; });

  var chosen = {}; P.candidates.forEach(function (id) { chosen[id] = 1; });
  var open = P.cases.filter(function (c) { return !c.pardoned; });
  var list = document.getElementById('pardon-list'), q = document.getElementById('pardon-q'), found = document.getElementById('pardon-found');
  function row(c) {
    return el('li', { id: 'row-' + c.id }, [
      el('a', { href: 'index.html?from=pardon#r-' + c.id, text: c.name }),
      chosen[c.id] ? el('span', { 'class': 'pc-tag', text: 'Candidate' }) : null,
      el('span', { 'class': 'pc-meta', text: day(c.date) + ' · ' + c.county + ' · ' + c.crime }),
      c.note ? el('span', { 'class': 'pc-note', text: c.note }) : null
    ]);
  }
  function ol(items) { return el('ol', { 'class': 'pardon-rows' }, items.map(row)); }
  function draw() {
    var words = q.value.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    list.textContent = '';
    if (words.length) {
      var hits = open.filter(function (c) {
        var t = (c.name + ' ' + c.county + ' ' + day(c.date) + ' ' + c.crime + ' ' + c.note + (chosen[c.id] ? ' candidate' : '')).toLowerCase();
        return words.every(function (w) { return t.indexOf(w) >= 0; });
      });
      found.textContent = hits.length ? hits.length + ' of ' + open.length + ' cases' : 'No case matches. Try a last name or a county.';
      if (hits.length) { list.appendChild(ol(hits)); }
      return;
    }
    found.textContent = '';
    var decades = {};
    open.forEach(function (c) { var d = c.date.slice(0, 3) + '0'; (decades[d] = decades[d] || []).push(c); });
    Object.keys(decades).sort().forEach(function (d) {
      list.appendChild(el('details', { 'class': 'pardon-decade' }, [
        el('summary', {}, [el('span', { text: d + 's' }), el('b', { text: decades[d].length + (decades[d].length === 1 ? ' case' : ' cases') })]), ol(decades[d])]));
    });
  }
  q.addEventListener('input', draw);
  draw();
  /* Closing the file brings the reader back to the same place on this page. */
  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('a[href*="from=pardon"]')) { try { sessionStorage.setItem('gtd-pardon', '1'); } catch (e) {} }
  });
})();

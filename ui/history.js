/* ============================================================================
 * HISTORY: a full-screen overlay listing every round scored this season (tabs per round).
 * Pure display: FW.ui.history.toggle(entries, onClose). The data is recorded by app.js when a round is scored.
 *
 *   entry = { n, title, effects:[text], teams:[{name,color,emblem,line}],
 *             matches:[{a,b,winner,hpLeft,animalsLeft}], standings:[{team,rank,pts,w,t,l,hay}] }
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var D = FW.data, over = null, sel = 0, list = [];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tn(t) { return '<span class="hteam" style="--team:' + esc(t.color) + '"><span class="emb">' + esc(t.emblem) + '</span>' + esc(t.name) + '</span>'; }
  function sign(v) { return (v > 0 ? '+' : '') + v; }

  function render() {
    if (!over) return;
    var html = '<button class="hclose" type="button">✕ Close</button><h2>📜 Round history</h2>';
    if (!list.length) {
      html += '<div class="hempty">No rounds played yet this season.</div>';
      over.querySelector('.hbody').innerHTML = html; return;
    }
    var e = list[sel];
    html += '<div class="htabs">' + list.map(function (x, i) {
      return '<button type="button" class="htab' + (i === sel ? ' on' : '') + '" data-i="' + i + '">Round ' + x.n + '</button>';
    }).join('') + '</div>';

    html += '<div class="hcols"><div class="hcol">';
    html += '<h3>Round ' + e.n + ' · ' + esc(e.title) + '</h3>';
    html += '<div class="heff">' + (e.effects.length ? e.effects.map(esc).join(' · ') : 'No stat changes') + '</div>';

    html += '<h4>Lineups (front → back)</h4>';
    e.teams.forEach(function (t) {
      html += '<div class="hline">' + tn(t) + '<span class="hsprites">' + t.line.map(function (a) {
        return '<span class="hs">' + UI.art.animal(a, t.color) + '</span>';
      }).join('') + '</span></div>';
    });

    html += '<h4>Round robin</h4>';
    e.matches.forEach(function (m, i) {
      var A = e.teams[m.a], B = e.teams[m.b], res;
      if (m.winner === 0 || m.winner === 1) res = '<b>' + esc(e.teams[m.winner === 0 ? m.a : m.b].name) + ' wins</b> <span class="hdim">' + m.animalsLeft + ' left · ' + m.hpLeft + ' HP</span>';
      else res = '<b>Tie</b>';
      html += '<div class="hmatch"><span class="hdim">Match ' + (i + 1) + '</span> ' + tn(A) + ' <span class="hdim">vs</span> ' + tn(B) + ' <span class="hres">→ ' + res + '</span></div>';
    });
    html += '</div><div class="hcol">';

    html += '<h4>Results</h4><table class="htable"><tr><th></th><th>Team</th><th>Pts</th><th>W-T-L</th><th>Hay won</th></tr>';
    e.standings.forEach(function (r) {
      html += '<tr><td>' + r.rank + '</td><td>' + tn(e.teams[r.team]) + '</td><td>' + r.pts + '</td><td>' + r.w + '-' + r.t + '-' + r.l + '</td><td><b>+' + r.hay + '</b></td></tr>';
    });
    html += '</table>';

    // hay across every round (by team slot; names from the latest round that had the team)
    var slots = 0; list.forEach(function (x) { slots = Math.max(slots, x.teams.length); });
    html += '<h4>Hay across rounds</h4><table class="htable"><tr><th>Team</th>' + list.map(function (x, i) {
      return '<th class="' + (i === sel ? 'cur' : '') + '">R' + x.n + '</th>';
    }).join('') + '<th>Total</th></tr>';
    for (var s = 0; s < slots; s++) {
      var latest = null, total = 0, cells = '';
      list.forEach(function (x, i) {
        var row = x.standings.filter(function (r) { return r.team === s; })[0];
        if (x.teams[s]) latest = x.teams[s];
        if (row) total += row.hay;
        cells += '<td class="' + (i === sel ? 'cur' : '') + '">' + (row ? sign(row.hay) : '–') + '</td>';
      });
      if (latest) html += '<tr><td>' + tn(latest) + '</td>' + cells + '<td><b>' + (Math.round(total * 100) / 100) + '</b></td></tr>';
    }
    html += '</table></div></div>';
    over.querySelector('.hbody').innerHTML = html;
  }

  function ensure() {
    if (over) return over;
    over = document.createElement('div');
    over.id = 'histover';
    over.className = 'histover';
    over.innerHTML = '<div class="hbody"></div>';
    over.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === over || (t.classList && t.classList.contains('hclose'))) { close(); return; }
      var tab = t.closest && t.closest('.htab');
      if (tab) { sel = parseInt(tab.getAttribute('data-i'), 10) || 0; render(); }
    });
    document.body.appendChild(over);
    return over;
  }

  function open(entries) { list = entries || []; sel = Math.max(0, list.length - 1); ensure().classList.add('show'); render(); }
  function close() { if (over) over.classList.remove('show'); }
  function isOpen() { return !!over && over.classList.contains('show'); }
  function step(d) { if (!list.length) return; sel = Math.max(0, Math.min(list.length - 1, sel + d)); render(); }

  UI.history = { open: open, close: close, isOpen: isOpen, step: step };
})(FW.ui);

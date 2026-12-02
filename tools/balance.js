/* Balance checker: plays every mix of N animals against every other mix and reports whether any strategy dominates.
 * Uses the same engine as the game (engine/battle.js) and the stats from data/animals.js (editable here without saving). */
(function () {
  'use strict';
  var E = FW.engine, D = FW.data, TYPES = D.animalOrder;
  function $(id) { return document.getElementById(id); }
  function pct(x) { return x === null || x === undefined ? '-' : Math.round(x * 100) + '%'; }
  function compName(c) { return TYPES.filter(function (t) { return c[t] > 0; }).map(function (t) { return c[t] + ' ' + D.animals[t].name; }).join(' + '); }
  function comps(n) { var o = []; for (var c = 0; c <= n; c++) for (var s = 0; s <= n - c; s++) o.push({ cow: c, sheep: s, horse: n - c - s }); return o; }
  function rep(t, n) { var o = []; for (var i = 0; i < n; i++) o.push(t); return o; }

  /** report for a stats table (already including any round effects) */
  function report(stats, N, runs) {
    var rng = E.mulberry32(11), all = comps(N), rate = [];
    all.forEach(function (ci, i) {
      var tot = 0, n = 0;
      all.forEach(function (cj, j) {
        if (i === j) return;
        for (var r = 0; r < runs; r++) {
          var res = E.fight(stats, E.buildLine(ci, 'shuffle', rng), E.buildLine(cj, 'shuffle', rng));
          n++; tot += res.winner === 0 ? 1 : (res.winner === null ? 0.5 : 0);
        }
      });
      rate[i] = tot / n;
    });
    function idx(c, s, h) { for (var i = 0; i < all.length; i++) if (all[i].cow === c && all[i].sheep === s && all[i].horse === h) return i; return -1; }
    var ranked = all.map(function (c, i) { return { comp: c, rate: rate[i] }; }).sort(function (a, b) { return b.rate - a.rate; });
    var third = Math.floor(N / 3), even = idx(third, third, N - 2 * third);
    var pure = TYPES.map(function (t) { return { type: t, rate: rate[idx(t === 'cow' ? N : 0, t === 'sheep' ? N : 0, t === 'horse' ? N : 0)] }; });
    var duels = [], beats = {};
    TYPES.forEach(function (a) { beats[a] = []; });
    TYPES.forEach(function (a) { TYPES.forEach(function (b) {
      var r = E.fight(stats, [a], [b]);
      duels.push({ a: a, b: b, winner: r.winner, hp: r.hpLeft, strikes: r.strikes });
      if (r.winner === 0 && a !== b) beats[a].push(b);
    }); });
    var cycle = TYPES.every(function (t) { return beats[t].length === 1; }) && new Set(TYPES.map(function (t) { return beats[t][0]; })).size === 3;
    var flips = [];
    TYPES.forEach(function (x) { beats[x].forEach(function (y) {
      var need = null;
      for (var k = 1; k <= 40; k++) { if (E.fight(stats, rep(y, k), rep(x, N)).winner === 0) { need = k; break; } }
      flips.push({ x: x, y: y, need: need });
    }); });
    var best = ranked[0], worst = ranked[ranked.length - 1];
    var avg = duels.filter(function (d) { return d.a !== d.b; }).reduce(function (s, d) { return s + d.strikes; }, 0) / 6;
    var reasons = [];
    if (!cycle) reasons.push('1v1 is not a clean rock-paper-scissors.');
    if (best.rate > 0.65) reasons.push('"' + compName(best.comp) + '" wins ' + pct(best.rate) + ' of the time: one army dominates.');
    if (worst.rate < 0.3) reasons.push('"' + compName(worst.comp) + '" only wins ' + pct(worst.rate) + ': that choice is a trap.');
    if (avg < 2) reasons.push('Fights are very short (' + avg.toFixed(1) + ' strikes on average): Speed decides almost everything.');
    return { N: N, ranked: ranked, pure: pure, even: rate[even], best: best, worst: worst, duels: duels, cycle: cycle, flips: flips, avg: avg, reasons: reasons,
      level: best.rate <= 0.65 && cycle ? 'good' : (best.rate <= 0.75 ? 'ok' : 'bad') };
  }

  function readStats() {
    var s = {};
    TYPES.forEach(function (t) {
      s[t] = {};
      ['strength', 'defence', 'speed'].forEach(function (k) { s[t][k] = Math.max(1, parseInt($('in-' + t + '-' + k).value, 10) || 1); });
    });
    return s;
  }

  function buildInputs() {
    var tb = $('stats');
    TYPES.forEach(function (t) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + D.animals[t].emoji + ' ' + D.animals[t].name + '</td>' + ['strength', 'defence', 'speed'].map(function (k) {
        return '<td><input type="number" min="1" max="99" id="in-' + t + '-' + k + '" value="' + D.animals[t][k] + '"></td>'; }).join('');
      tb.appendChild(tr);
    });
  }

  function snippet(stats) {
    return 'FW.data.animals = {\n' + TYPES.map(function (t) {
      var a = D.animals[t];
      return "  " + t + ": { name: '" + a.name + "', strength: " + stats[t].strength + ", defence: " + stats[t].defence + ", speed: " + stats[t].speed + ", move: '" + a.move + "', emoji: '" + a.emoji + "' }";
    }).join(',\n') + '\n};';
  }

  function show(r, title, withDetail) {
    var out = $('out'); out.innerHTML = '';
    var icon = r.level === 'good' ? '✅' : (r.level === 'ok' ? '⚠️' : '❌');
    var verdict = r.level === 'good' ? 'Balanced: every animal has a counter and nothing dominates.' : (r.level === 'ok' ? 'Playable, with some lopsidedness.' : 'Lopsided.');
    var h = '<h2>' + title + '</h2><div class="banner ' + r.level + '"><b>' + icon + ' ' + verdict + '</b>' + (r.reasons.length ? '<ul>' + r.reasons.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    h += '<h3>1v1 (row vs column)</h3><table><tr><th></th>' + TYPES.map(function (t) { return '<th>' + D.animals[t].name + '</th>'; }).join('') + '</tr>' +
      TYPES.map(function (a) { return '<tr><td><b>' + D.animals[a].name + '</b></td>' + TYPES.map(function (b) {
        var d = r.duels.filter(function (x) { return x.a === a && x.b === b; })[0];
        var txt = d.winner === 0 ? 'wins, ' + d.hp + ' HP left (' + d.strikes + ' strikes)' : (d.winner === 1 ? 'loses' : 'both fall');
        return '<td class="' + (d.winner === 0 ? 'w' : (d.winner === 1 ? 'l' : '')) + '">' + (a === b ? 'mirror: ' : '') + txt + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    h += '<h3>Armies of ' + r.N + ' animals vs every other mix</h3><table><tr><th>Army</th><th>Win rate</th></tr>' +
      r.pure.map(function (p) { return '<tr><td>All ' + D.animals[p.type].name + 's</td><td>' + pct(p.rate) + '</td></tr>'; }).join('') +
      '<tr><td>Even mix</td><td>' + pct(r.even) + '</td></tr><tr><td>Best: ' + compName(r.best.comp) + '</td><td>' + pct(r.best.rate) + '</td></tr><tr><td>Worst: ' + compName(r.worst.comp) + '</td><td>' + pct(r.worst.rate) + '</td></tr></table>';
    h += '<p class="small">Average fight: ' + r.avg.toFixed(1) + ' strikes. Counter-picks: ' + r.flips.map(function (f) { return D.animals[f.y].name + 's need ' + (f.need === null ? 'over 40' : f.need) + ' to beat ' + r.N + ' ' + D.animals[f.x].name + 's'; }).join('; ') + '.</p>';
    if (withDetail) h += '<pre class="code" id="snip"></pre>';
    out.innerHTML = h;
    if (withDetail) $('snip').textContent = '// paste into data/animals.js to keep these numbers\n' + snippet(readStats());
  }

  function check() {
    var N = Math.max(2, Math.min(9, parseInt($('N').value, 10) || 6)), runs = Math.max(2, Math.min(60, parseInt($('runs').value, 10) || 15));
    show(report(readStats(), N, runs), 'Current stats (as edited above)', true);
  }

  function compare() {
    var N = Math.max(2, Math.min(9, parseInt($('N').value, 10) || 6)), runs = Math.max(2, Math.min(60, parseInt($('runs').value, 10) || 15));
    var base = readStats();
    var out = $('out');
    var rows = D.rounds.map(function (r) {
      var stats = JSON.parse(JSON.stringify(base));
      (r.effects || []).forEach(function (e) { if (stats[e.animal] && e.stat in stats[e.animal]) stats[e.animal][e.stat] = Math.max(1, stats[e.animal][e.stat] + e.by); });
      var rep = report(stats, N, runs);
      return '<tr><td><b>' + r.title + '</b></td><td class="small">' + (r.effects.length ? r.effects.map(function (e) { return D.animals[e.animal].name + ' ' + e.stat + ' ' + (e.by > 0 ? '+' : '') + e.by; }).join(', ') : 'none') + '</td>' +
        rep.pure.map(function (p) { return '<td>' + pct(p.rate) + '</td>'; }).join('') + '<td>' + pct(rep.even) + '</td><td class="small">' + compName(rep.best.comp) + ' (' + pct(rep.best.rate) + ')</td></tr>';
    }).join('');
    out.innerHTML = '<h2>Every round on the current stats</h2><p class="small">Win rate of each army type against every other mix of ' + N + ' animals. A round where one army type wins ~100% is a "guess the hero animal" round; a round where several types do well rewards mixing.</p>' +
      '<table><tr><th>Round</th><th>Secret effect</th>' + TYPES.map(function (t) { return '<th>All ' + D.animals[t].name + 's</th>'; }).join('') + '<th>Even mix</th><th>Best army</th></tr>' + rows + '</table>';
  }

  buildInputs();
  $('check').addEventListener('click', check);
  $('compare').addEventListener('click', compare);
  check();
})();

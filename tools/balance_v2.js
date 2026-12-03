/* Balance checker v2: plays EVERY ordered lineup of N animals (e.g. horse, sheep, horse, cow, cow, horse) against every other one.
 * Fights are deterministic, so there is no randomness and no sampling: each pair is played exactly once.
 * Uses the same engine as the game (engine/battle.js) and the stats from data/animals.js (editable here without saving).
 * The original tools/balance.js is untouched: it only knows animal COUNTS and shuffles the order randomly. */
(function () {
  'use strict';
  var E = FW.engine, D = FW.data, TYPES = D.animalOrder;
  var HAS_DOM = typeof document !== 'undefined';
  var later = typeof setTimeout === 'function' ? function (f) { setTimeout(f, 0); } : function (f) { f(); };
  function $(id) { return document.getElementById(id); }
  function pct(x) { return x === null || x === undefined ? '-' : Math.round(x * 100) + '%'; }
  function rep(t, n) { var o = []; for (var i = 0; i < n; i++) o.push(t); return o; }

  /** every ordered lineup of n animals, as arrays of types (front first): 3^n of them */
  function allLines(n) {
    var o = [[]];
    for (var i = 0; i < n; i++) { var p = []; o.forEach(function (l) { TYPES.forEach(function (t) { p.push(l.concat(t)); }); }); o = p; }
    return o;
  }
  function counts(line) { var c = {}; TYPES.forEach(function (t) { c[t] = 0; }); line.forEach(function (t) { c[t]++; }); return c; }
  function compKey(line) { var c = counts(line); return TYPES.map(function (t) { return c[t]; }).join('/'); }
  function compName(line) { var c = counts(line); return TYPES.filter(function (t) { return c[t] > 0; }).map(function (t) { return c[t] + ' ' + D.animals[t].name; }).join(' + '); }
  function emojis(line) { return line.map(function (t) { return D.animals[t].emoji; }).join(''); }
  function names(line) { return line.map(function (t) { return D.animals[t].name; }).join(', '); }
  function lineHtml(line) { return '<span title="' + names(line) + '" style="font-size:20px;letter-spacing:1px">' + emojis(line) + '</span>'; }

  /** Play every ordered lineup against every other, in time slices so the page stays responsive.
   *  done(ranked) gets [{line, rate}] sorted best first. rate = (wins + 0.5 * draws) / opponents. */
  function scan(stats, N, progress, done) {
    var lines = allLines(N), M = lines.length, score = new Float64Array(M), i = 0;
    function step() {
      var t0 = Date.now();
      while (i < M && Date.now() - t0 < 40) {
        for (var j = i + 1; j < M; j++) {
          var w = E.fight(stats, lines[i], lines[j]).winner;   // a fight is symmetric, so each pair is played once
          if (w === 0) score[i] += 1; else if (w === 1) score[j] += 1; else { score[i] += 0.5; score[j] += 0.5; }
        }
        i++;
      }
      if (progress) progress(i / M);
      if (i < M) later(step);
      else done(lines.map(function (l, k) { return { line: l, rate: score[k] / (M - 1) }; }).sort(function (a, b) { return b.rate - a.rate; }));
    }
    step();
  }

  /** analyse the ranked lineups (plus 1v1 duels and counter-picks) into a report */
  function analyse(stats, N, ranked) {
    var byKey = {}, comps = [];
    ranked.forEach(function (r) {
      var k = compKey(r.line);
      if (!byKey[k]) { byKey[k] = { key: k, line: r.line, sum: 0, n: 0, best: r, worst: r }; comps.push(byKey[k]); }
      var c = byKey[k]; c.sum += r.rate; c.n++;
      if (r.rate > c.best.rate) c.best = r;
      if (r.rate < c.worst.rate) c.worst = r;
    });
    comps.forEach(function (c) { c.avg = c.sum / c.n; c.spread = c.best.rate - c.worst.rate; });
    comps.sort(function (a, b) { return b.avg - a.avg; });
    var third = Math.floor(N / 3);   // as in the old checker: the last animal in the list takes any remainder
    var evenKey = TYPES.map(function (t, i) { return i === TYPES.length - 1 ? N - (TYPES.length - 1) * third : third; }).join('/');
    var pure = TYPES.map(function (t) { return { type: t, rate: byKey[TYPES.map(function (u) { return u === t ? N : 0; }).join('/')].avg }; });
    var lead = TYPES.map(function (t) {
      var xs = ranked.filter(function (r) { return r.line[0] === t; });
      return { type: t, rate: xs.reduce(function (s, r) { return s + r.rate; }, 0) / xs.length };
    });
    var last = TYPES.map(function (t) {
      var xs = ranked.filter(function (r) { return r.line[N - 1] === t; });
      return { type: t, rate: xs.reduce(function (s, r) { return s + r.rate; }, 0) / xs.length };
    });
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
    var bestComp = comps[0], worstComp = comps[comps.length - 1];
    var widest = comps.slice().sort(function (a, b) { return b.spread - a.spread; })[0];
    var avg = duels.filter(function (d) { return d.a !== d.b; }).reduce(function (s, d) { return s + d.strikes; }, 0) / 6;
    var reasons = [];
    if (!cycle) reasons.push('1v1 is not a clean rock-paper-scissors.');
    if (best.rate > 0.65) reasons.push('The lineup ' + emojis(best.line) + ' (' + names(best.line) + ') wins ' + pct(best.rate) + ' of the time: one lineup dominates.');
    if (bestComp.avg > 0.65) reasons.push('"' + compName(bestComp.line) + '" averages ' + pct(bestComp.avg) + ' over its orderings: one mix dominates.');
    if (worstComp.avg < 0.3) reasons.push('"' + compName(worstComp.line) + '" averages only ' + pct(worstComp.avg) + ': that mix is a trap.');
    if (avg < 2) reasons.push('Fights are very short (' + avg.toFixed(1) + ' strikes on average): Speed decides almost everything.');
    return { N: N, M: ranked.length, ranked: ranked, comps: comps, pure: pure, even: byKey[evenKey].avg, evenKey: evenKey, lead: lead, last: last,
      best: best, worst: worst, bestComp: bestComp, worstComp: worstComp, widest: widest, duels: duels, cycle: cycle, flips: flips, avg: avg, reasons: reasons,
      level: best.rate <= 0.65 && cycle ? 'good' : (best.rate <= 0.75 ? 'ok' : 'bad') };
  }

  function report(stats, N, progress, done) { scan(stats, N, progress, function (ranked) { done(analyse(stats, N, ranked)); }); }
  FW.balanceV2 = { report: report, allLines: allLines };
  if (!HAS_DOM) return;

  function readStats() {
    var s = {};
    TYPES.forEach(function (t) {
      s[t] = {};
      ['strength', 'defence', 'speed'].forEach(function (k) { s[t][k] = Math.max(1, parseInt($('in-' + t + '-' + k).value, 10) || 1); });
    });
    return s;
  }
  function readN() { return Math.max(2, Math.min(8, parseInt($('N').value, 10) || 6)); }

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

  function lineRows(xs) { return xs.map(function (r) { return '<tr><td>' + lineHtml(r.line) + ' <span class="small">' + names(r.line) + '</span></td><td>' + pct(r.rate) + '</td></tr>'; }).join(''); }

  function show(r, title) {
    var out = $('out'), TOP = 10;
    var icon = r.level === 'good' ? '✅' : (r.level === 'ok' ? '⚠️' : '❌');
    var verdict = r.level === 'good' ? 'Balanced: every animal has a counter and no lineup dominates.' : (r.level === 'ok' ? 'Playable, with some lopsidedness.' : 'Lopsided.');
    var h = '<h2>' + title + '</h2><div class="banner ' + r.level + '"><b>' + icon + ' ' + verdict + '</b> <span class="small">(' + r.M + ' ordered lineups, ' + (r.M * (r.M - 1) / 2).toLocaleString() + ' fights)</span>' +
      (r.reasons.length ? '<ul>' + r.reasons.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    h += '<h3>1v1 (row vs column)</h3><table><tr><th></th>' + TYPES.map(function (t) { return '<th>' + D.animals[t].name + '</th>'; }).join('') + '</tr>' +
      TYPES.map(function (a) { return '<tr><td><b>' + D.animals[a].name + '</b></td>' + TYPES.map(function (b) {
        var d = r.duels.filter(function (x) { return x.a === a && x.b === b; })[0];
        var txt = d.winner === 0 ? 'wins, ' + d.hp + ' HP left (' + d.strikes + ' strikes)' : (d.winner === 1 ? 'loses' : 'both fall');
        return '<td class="' + (d.winner === 0 ? 'w' : (d.winner === 1 ? 'l' : '')) + '">' + (a === b ? 'mirror: ' : '') + txt + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    h += '<h3>Armies of ' + r.N + ' animals: win rate against every other ordered lineup</h3>' +
      '<p class="small">"By mix" averages over every order of that mix (this is the number the old checker reported). The best and worst order of a mix show how much <i>order</i> matters.</p>' +
      '<table><tr><th>Army</th><th>Win rate</th></tr>' +
      r.pure.map(function (p) { return '<tr><td>All ' + D.animals[p.type].name + 's</td><td>' + pct(p.rate) + '</td></tr>'; }).join('') +
      '<tr><td>Even mix (' + r.evenKey.split('/').map(function (n, i) { return n + ' ' + D.animals[TYPES[i]].name; }).join(' + ') + ', any order)</td><td>' + pct(r.even) + '</td></tr>' +
      '<tr><td>Best mix: ' + compName(r.bestComp.line) + '</td><td>' + pct(r.bestComp.avg) + '</td></tr>' +
      '<tr><td>Worst mix: ' + compName(r.worstComp.line) + '</td><td>' + pct(r.worstComp.avg) + '</td></tr></table>';
    h += '<h3>Best ' + TOP + ' ordered lineups</h3><table><tr><th>Lineup (front first)</th><th>Win rate</th></tr>' + lineRows(r.ranked.slice(0, TOP)) + '</table>';
    h += '<h3>Worst ' + TOP + ' ordered lineups</h3><table><tr><th>Lineup (front first)</th><th>Win rate</th></tr>' + lineRows(r.ranked.slice(-TOP).reverse()) + '</table>';
    h += '<h3>Does order matter?</h3><p class="small">Same animals, different order. Most order-sensitive mix: <b>' + compName(r.widest.line) + '</b>, from ' + pct(r.widest.worst.rate) + ' (' + emojis(r.widest.worst.line) + ') to ' + pct(r.widest.best.rate) + ' (' + emojis(r.widest.best.line) + ').</p>' +
      '<table><tr><th>Mix</th><th>Average</th><th>Best order</th><th>Worst order</th></tr>' + r.comps.map(function (c) {
        return '<tr><td>' + compName(c.line) + '</td><td>' + pct(c.avg) + '</td><td>' + lineHtml(c.best.line) + ' ' + pct(c.best.rate) + '</td><td>' + lineHtml(c.worst.line) + ' ' + pct(c.worst.rate) + '</td></tr>'; }).join('') + '</table>';
    h += '<h3>Which animal goes where?</h3><table><tr><th></th>' + TYPES.map(function (t) { return '<th>' + D.animals[t].name + '</th>'; }).join('') + '</tr>' +
      '<tr><td>Average win rate when it <b>leads</b> the line</td>' + r.lead.map(function (p) { return '<td>' + pct(p.rate) + '</td>'; }).join('') + '</tr>' +
      '<tr><td>Average win rate when it is <b>last</b></td>' + r.last.map(function (p) { return '<td>' + pct(p.rate) + '</td>'; }).join('') + '</tr></table>';
    h += '<p class="small">Average 1v1 fight: ' + r.avg.toFixed(1) + ' strikes. Counter-picks: ' + r.flips.map(function (f) { return D.animals[f.y].name + 's need ' + (f.need === null ? 'over 40' : f.need) + ' to beat ' + r.N + ' ' + D.animals[f.x].name + 's'; }).join('; ') + '.</p>';
    h += '<pre class="code" id="snip"></pre>';
    out.innerHTML = h;
    $('snip').textContent = '// paste into data/animals.js to keep these numbers\n' + snippet(readStats());
  }

  var busy = false;
  function setBusy(b, msg) {
    busy = b; $('check').disabled = b; $('compare').disabled = b; $('status').textContent = msg || '';
  }
  function progressMsg(prefix) { return function (p) { $('status').textContent = prefix + Math.round(p * 100) + '%'; }; }

  function check() {
    if (busy) return;
    var N = readN(); setBusy(true, 'Playing every lineup: 0%');
    later(function () { report(readStats(), N, progressMsg('Playing every lineup: '), function (r) { setBusy(false); show(r, 'Current stats (as edited above)'); }); });
  }

  function compare() {
    if (busy) return;
    var N = readN(), base = readStats(), rounds = D.rounds, rows = [], k = 0;
    setBusy(true, 'Round 1 of ' + rounds.length + '...');
    function next() {
      if (k >= rounds.length) {
        setBusy(false);
        $('out').innerHTML = '<h2>Every round on the current stats</h2><p class="small">Win rate of each army type against every other ordered lineup of ' + N + ' animals. A round where one army type wins ~100% is a "guess the hero animal" round; a round where several types do well rewards mixing. "Best lineup" is the single best ordered lineup, "Best mix" is the best mix averaged over its orderings.</p>' +
          '<table><tr><th>Round</th><th>Secret effect</th>' + TYPES.map(function (t) { return '<th>All ' + D.animals[t].name + 's</th>'; }).join('') + '<th>Even mix</th><th>Best mix (avg)</th><th>Best lineup</th></tr>' + rows.join('') + '</table>';
        return;
      }
      var r = rounds[k], stats = JSON.parse(JSON.stringify(base));
      (r.effects || []).forEach(function (e) { if (stats[e.animal] && e.stat in stats[e.animal]) stats[e.animal][e.stat] = Math.max(1, stats[e.animal][e.stat] + e.by); });
      report(stats, N, progressMsg('Round ' + (k + 1) + ' of ' + rounds.length + ': '), function (rep) {
        rows.push('<tr><td><b>' + r.title + '</b></td><td class="small">' + ((r.effects || []).length ? r.effects.map(function (e) { return D.animals[e.animal].name + ' ' + e.stat + ' ' + (e.by > 0 ? '+' : '') + e.by; }).join(', ') : 'none') + '</td>' +
          rep.pure.map(function (p) { return '<td>' + pct(p.rate) + '</td>'; }).join('') + '<td>' + pct(rep.even) + '</td>' +
          '<td class="small">' + compName(rep.bestComp.line) + ' (' + pct(rep.bestComp.avg) + ')</td><td>' + lineHtml(rep.best.line) + ' ' + pct(rep.best.rate) + '</td></tr>');
        k++; later(next);
      });
    }
    later(next);
  }

  buildInputs();
  $('check').addEventListener('click', check);
  $('compare').addEventListener('click', compare);
  check();
})();

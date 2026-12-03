/* Balance checker, uneven armies: one team brings N animals, the other N+1 (any animals, any order).
 * Plays every ordered N-lineup against every ordered (N+1)-lineup (exact: fights are deterministic), then zooms in on one
 * sequence of yours (default: the best lineup when both teams bring N) to see whether it can beat a team with an extra animal.
 * Uses the same engine as the game (engine/battle.js). The other balance tools are untouched. */
(function () {
  'use strict';
  var E = FW.engine, D = FW.data, TYPES = D.animalOrder;
  var HAS_DOM = typeof document !== 'undefined';
  var later = typeof setTimeout === 'function' ? function (f) { setTimeout(f, 0); } : function (f) { f(); };
  function $(id) { return document.getElementById(id); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function pct1(x) { return (Math.round(x * 1000) / 10) + '%'; }

  function allLines(n) {
    var o = [[]];
    for (var i = 0; i < n; i++) { var p = []; o.forEach(function (l) { TYPES.forEach(function (t) { p.push(l.concat(t)); }); }); o = p; }
    return o;
  }
  function emojis(line) { return line.map(function (t) { return D.animals[t].emoji; }).join(''); }
  function names(line) { return line.map(function (t) { return D.animals[t].name; }).join(', '); }
  function lineHtml(line) { return '<span title="' + names(line) + '" style="font-size:20px;letter-spacing:1px">' + emojis(line) + '</span>'; }
  function letter(t) { return D.animals[t].name.charAt(0).toUpperCase(); }
  function lettersOf(line) { return line.map(letter).join(''); }
  function parseSeq(str) {
    var map = {}; TYPES.forEach(function (t) { map[letter(t)] = t; });
    var out = [], s = (str || '').toUpperCase().replace(/[\s,]/g, '');
    for (var i = 0; i < s.length; i++) { if (!map[s[i]]) return null; out.push(map[s[i]]); }
    return out;
  }
  function score(w) { return w === 0 ? 1 : (w === null ? 0.5 : 0); }

  /** best lineup when both teams bring n animals (exact, all orderings) */
  function bestEqual(stats, n) {
    var L = allLines(n), sc = new Float64Array(L.length);
    for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
      var w = E.fight(stats, L[i], L[j]).winner;
      if (w === 0) sc[i] += 1; else if (w === 1) sc[j] += 1; else { sc[i] += 0.5; sc[j] += 0.5; }
    }
    var b = 0; for (var k = 1; k < L.length; k++) if (sc[k] > sc[b]) b = k;
    return { line: L[b], rate: sc[b] / (L.length - 1) };
  }

  /** every N-lineup vs every (N+1)-lineup, in time slices. done({small:[{line,rate}], big:[{line,rate}], avgSmall}) */
  function scan(stats, N, progress, done) {
    var S = allLines(N), B = allLines(N + 1), sSc = new Float64Array(S.length), bSc = new Float64Array(B.length), i = 0;
    function step() {
      var t0 = Date.now();
      while (i < S.length && Date.now() - t0 < 40) {
        for (var j = 0; j < B.length; j++) {
          var w = E.fight(stats, S[i], B[j]).winner;
          if (w === 0) sSc[i] += 1; else if (w === 1) bSc[j] += 1; else { sSc[i] += 0.5; bSc[j] += 0.5; }
        }
        i++;
      }
      if (progress) progress(i / S.length);
      if (i < S.length) { later(step); return; }
      var total = 0; for (var k = 0; k < S.length; k++) total += sSc[k];
      function rank(L, sc, opp) { return L.map(function (l, k) { return { line: l, rate: sc[k] / opp }; }).sort(function (a, b) { return b.rate - a.rate; }); }
      done({ small: rank(S, sSc, B.length), big: rank(B, bSc, S.length), avgSmall: total / (S.length * B.length), S: S.length, B: B.length });
    }
    step();
  }

  /** how one specific N-sequence fares against every (N+1)-lineup, and against itself plus one extra animal */
  function focus(stats, seq) {
    var B = allLines(seq.length + 1), wins = 0, ties = 0, losers = [], byLast = {};
    TYPES.forEach(function (t) { byLast[t] = { sum: 0, n: 0 }; });
    B.forEach(function (b) {
      var r = E.fight(stats, seq, b), s = score(r.winner);
      if (r.winner === 0) wins++; else if (r.winner === null) ties++; else losers.push({ line: b, hp: r.hpLeft, left: r.animalsLeft });
      var bl = byLast[b[b.length - 1]]; bl.sum += s; bl.n++;
    });
    var inserts = [];
    for (var p = 0; p <= seq.length; p++) TYPES.forEach(function (t) {
      var opp = seq.slice(0, p).concat(t, seq.slice(p)), r = E.fight(stats, seq, opp);
      inserts.push({ pos: p, type: t, opp: opp, winner: r.winner, hp: r.hpLeft, left: r.animalsLeft });
    });
    losers.sort(function (a, b) { return a.hp - b.hp; });   // closest losses first
    return { seq: seq, rate: (wins + ties * 0.5) / B.length, wins: wins, ties: ties, total: B.length, closest: losers.slice(0, 8), byLast: byLast, inserts: inserts };
  }

  FW.balanceUneven = { scan: scan, focus: focus, bestEqual: bestEqual, parseSeq: parseSeq };
  if (!HAS_DOM) return;

  function readStats() {
    var s = {};
    TYPES.forEach(function (t) {
      s[t] = {};
      ['strength', 'defence', 'speed'].forEach(function (k) { s[t][k] = Math.max(1, parseInt($('in-' + t + '-' + k).value, 10) || 1); });
    });
    var r = D.rounds[parseInt($('round').value, 10)];
    if (r) (r.effects || []).forEach(function (e) { if (s[e.animal] && e.stat in s[e.animal]) s[e.animal][e.stat] = Math.max(1, s[e.animal][e.stat] + e.by); });
    return s;
  }
  function readN() { return Math.max(2, Math.min(7, parseInt($('N').value, 10) || 6)); }

  function buildInputs() {
    var tb = $('stats');
    TYPES.forEach(function (t) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + D.animals[t].emoji + ' ' + D.animals[t].name + '</td>' + ['strength', 'defence', 'speed'].map(function (k) {
        return '<td><input type="number" min="1" max="99" id="in-' + t + '-' + k + '" value="' + D.animals[t][k] + '"></td>'; }).join('');
      tb.appendChild(tr);
    });
    $('round').innerHTML = '<option value="-1">None (plain stats)</option>' + D.rounds.map(function (r, i) {
      return '<option value="' + i + '">' + r.title + ((r.effects || []).length ? ' (' + r.effects.map(function (e) { return D.animals[e.animal].name + ' ' + e.stat + ' ' + (e.by > 0 ? '+' : '') + e.by; }).join(', ') + ')' : '') + '</option>'; }).join('');
    $('legend').textContent = TYPES.map(function (t) { return letter(t) + ' = ' + D.animals[t].emoji + ' ' + D.animals[t].name; }).join(', ');
  }

  var busy = false;
  function setBusy(b, msg) { busy = b; $('check').disabled = b; $('fill').disabled = b; $('status').textContent = msg || ''; }

  function lineRows(xs) { return xs.map(function (r) { return '<tr><td>' + lineHtml(r.line) + ' <span class="small">' + lettersOf(r.line) + '</span></td><td>' + pct(r.rate) + '</td></tr>'; }).join(''); }

  function show(N, r, f) {
    var seqText = lettersOf(f.seq), strongSmall = r.small.filter(function (x) { return x.rate > 0.5; }).length;
    var h = '<h2>' + N + ' animals vs ' + (N + 1) + ' animals</h2><div class="banner"><ul style="margin:4px 0">' +
      '<li>On average the smaller army wins <b>' + pct(r.avgSmall) + '</b> of fights (an equal fight would be 50%). The extra animal is worth a lot ' + (r.avgSmall < 0.25 ? 'in these stats.' : (r.avgSmall < 0.4 ? 'but not everything.' : 'only a little.')) + '</li>' +
      '<li>' + strongSmall + ' of ' + r.S + ' smaller lineups win more than half their fights against a bigger army. Best: ' + lineHtml(r.small[0].line) + ' ' + lettersOf(r.small[0].line) + ' at ' + pct(r.small[0].rate) + '.</li>' +
      '<li>Your sequence <b>' + seqText + '</b> beats ' + f.wins + ' of ' + f.total + ' possible ' + (N + 1) + '-animal lineups (' + pct1(f.rate) + (f.ties ? ', counting ' + f.ties + ' draws as half' : '') + ').</li></ul></div>';

    h += '<h3>Your sequence ' + lineHtml(f.seq) + ' ' + seqText + ' vs the same sequence plus one extra animal</h3>' +
      '<p class="small">Rows: where the extra animal is added to the other team. Highlighted row: added at the end.</p>' +
      '<table><tr><th>Extra animal goes...</th>' + TYPES.map(function (t) { return '<th>' + D.animals[t].emoji + ' ' + D.animals[t].name + '</th>'; }).join('') + '</tr>' +
      (function () {
        var rows = '';
        for (var p = 0; p <= f.seq.length; p++) {
          var end = p === f.seq.length, label = p === 0 ? 'at the front' : (end ? 'at the end' : 'after animal ' + p);
          rows += '<tr><td class="' + (end ? 'hl' : '') + '"><b>' + label + '</b></td>' + TYPES.map(function (t) {
            var c = f.inserts.filter(function (x) { return x.pos === p && x.type === t; })[0];
            var txt = c.winner === 0 ? '✅ you win (' + c.left + ' left, ' + c.hp + ' HP)' : (c.winner === 1 ? '❌ you lose (they keep ' + c.left + ', ' + c.hp + ' HP)' : '🤝 draw');
            return '<td class="' + (c.winner === 0 ? 'w' : (c.winner === 1 ? 'l' : '')) + (end ? ' hl' : '') + '" title="' + names(c.opp) + '">' + lineHtml(c.opp) + '<br>' + txt + '</td>'; }).join('') + '</tr>';
        }
        return rows;
      })() + '</table>';

    h += '<h3>Your sequence against any ' + (N + 1) + '-animal team, by the opponent\'s last animal</h3><table><tr>' +
      TYPES.map(function (t) { return '<th>Ends with ' + D.animals[t].emoji + ' ' + D.animals[t].name + '</th>'; }).join('') + '</tr><tr>' +
      TYPES.map(function (t) { return '<td>' + pct1(f.byLast[t].sum / f.byLast[t].n) + ' win rate</td>'; }).join('') + '</tr></table>';

    h += '<h3>Closest losses for ' + seqText + '</h3><p class="small">The ' + (N + 1) + '-animal lineups that beat it by the least HP.</p><table><tr><th>Opponent</th><th>What they keep</th></tr>' +
      f.closest.map(function (c) { return '<tr><td>' + lineHtml(c.line) + ' <span class="small">' + lettersOf(c.line) + '</span></td><td>' + c.left + ' animal' + (c.left === 1 ? '' : 's') + ', ' + c.hp + ' HP</td></tr>'; }).join('') + '</table>';

    h += '<h3>Best ' + N + '-animal lineups against ' + (N + 1) + '-animal teams</h3><p class="small">Win rate against every possible ' + (N + 1) + '-animal lineup.</p><table><tr><th>Lineup (front first)</th><th>Win rate</th></tr>' + lineRows(r.small.slice(0, 8)) + '</table>';
    h += '<h3>Best ' + (N + 1) + '-animal lineups against ' + N + '-animal teams</h3><table><tr><th>Lineup (front first)</th><th>Win rate</th></tr>' + lineRows(r.big.slice(0, 5)) + '</table>';
    h += '<h3>Weakest ' + (N + 1) + '-animal lineups</h3><p class="small">Can the bigger army ever be a bad pick? Its worst orderings:</p><table><tr><th>Lineup (front first)</th><th>Win rate</th></tr>' + lineRows(r.big.slice(-5).reverse()) + '</table>';
    $('out').innerHTML = h;
  }

  function check() {
    if (busy) return;
    var N = readN(), stats = readStats();
    setBusy(true, 'Working...');
    later(function () {
      var seq = parseSeq($('seq').value);
      if ($('seq').value.trim() && !seq) { setBusy(false, 'The sequence can only use these letters: ' + $('legend').textContent); return; }
      if (!seq || !seq.length) { var b = bestEqual(stats, N); seq = b.line; $('seq').value = lettersOf(seq); }
      if (seq.length !== N) { N = seq.length; if (N < 2 || N > 7) { setBusy(false, 'The sequence must have 2 to 7 animals.'); return; } $('N').value = N; }
      scan(stats, N, function (p) { $('status').textContent = 'Playing every lineup: ' + Math.round(p * 100) + '%'; }, function (r) {
        setBusy(false); show(N, r, focus(stats, seq));
      });
    });
  }

  function fill() {
    if (busy) return;
    var N = readN(); setBusy(true, 'Finding the best equal-size lineup...');
    later(function () { var b = bestEqual(readStats(), N); $('seq').value = lettersOf(b.line); setBusy(false, 'Best ' + N + ' vs ' + N + ' lineup: ' + lettersOf(b.line) + ' (' + pct(b.rate) + ' against other ' + N + '-animal lineups).'); });
  }

  buildInputs();
  $('check').addEventListener('click', check);
  $('fill').addEventListener('click', fill);
  check();
})();

/* ============================================================================
 * ENGINE: round-robin, standings and hay.
 *
 *   FW.engine.schedule(n)        -> [[0,1],[1,2],[0,2]] (who fights whom, in order)
 *   FW.engine.playRound(opts)    -> { effective, lines, matches, standings }
 *       opts = { animals, effects, teams:[{name, line}], seed, hay }
 *       a team gives either an explicit `line` (['cow','sheep',...], front first) or {counts, order}
 *   FW.engine.rankStandings(rows, hayTable)  (ties split the hay)
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (E) {
  'use strict';

  E.schedule = function (n) {
    if (n === 2) return [[0, 1]];
    if (n === 3) return [[0, 1], [1, 2], [0, 2]];            // A v B, B v C, A v C
    if (n === 4) return [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
    var out = [];
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) out.push([i, j]);
    return out;
  };

  /** rows: [{team, pts, hp, animals, ...}] -> adds .rank and .hay. Sort key: points, HP left, animals left. */
  E.rankStandings = function (rows, hayTable) {
    function cmp(x, y) { return (y.pts - x.pts) || (y.hp - x.hp) || (y.animals - x.animals); }
    rows.sort(cmp);
    rows.forEach(function (r, i) { r.rank = (i > 0 && cmp(rows[i - 1], r) === 0) ? rows[i - 1].rank : i + 1; });
    var table = hayTable || [];
    var i = 0;
    while (i < rows.length) {
      var j = i;
      while (j + 1 < rows.length && rows[j + 1].rank === rows[i].rank) j++;
      var sum = 0;
      for (var k = i; k <= j; k++) sum += (table[k] || 0);
      var each = Math.round((sum / (j - i + 1)) * 100) / 100;
      for (var m = i; m <= j; m++) rows[m].hay = each;
      i = j + 1;
    }
    return rows;
  };

  E.playRound = function (opts) {
    var animals = opts.animals;
    var eff = E.applyEffects(animals, opts.effects);
    var rng = E.mulberry32(opts.seed || 1);
    var teams = opts.teams;
    // each team's line is built once, so the same order fights every opponent
    var lines = teams.map(function (t) { return Array.isArray(t.line) ? t.line.slice() : E.buildLine(t.counts, t.order, rng); });

    var rows = teams.map(function (_, i) { return { team: i, pts: 0, w: 0, t: 0, l: 0, hp: 0, animals: 0, kills: 0 }; });
    var matches = E.schedule(teams.length).map(function (pair) {
      var i = pair[0], j = pair[1];
      var r = E.fight(eff.stats, lines[i], lines[j], { record: true });
      rows[i].kills += r.kills[0]; rows[j].kills += r.kills[1];
      if (r.winner === 0) { rows[i].pts += 2; rows[i].w++; rows[j].l++; rows[i].hp += r.hpLeft; rows[i].animals += r.animalsLeft; }
      else if (r.winner === 1) { rows[j].pts += 2; rows[j].w++; rows[i].l++; rows[j].hp += r.hpLeft; rows[j].animals += r.animalsLeft; }
      else { rows[i].pts += 1; rows[j].pts += 1; rows[i].t++; rows[j].t++; }
      return { a: i, b: j, result: r };
    });

    var standings = E.rankStandings(rows, opts.hay && opts.hay[teams.length]);
    return { effective: eff, lines: lines, matches: matches, standings: standings };
  };
})(FW.engine);

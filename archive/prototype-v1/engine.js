/* Farm Wars engine: pure functions, no DOM.
 * Exposed as window.FarmWarsEngine (browser) or module.exports (Node).
 *
 * Battle rules (the "duel line"):
 *   1. Each team lines its animals up. The two front animals face off.
 *   2. Higher Speed strikes first. Equal Speed => both strike at the same time.
 *   3. A strike removes the attacker's Strength from the defender's Defence (= HP).
 *   4. Strikes alternate until one falls. The survivor stays, keeping its damage.
 *   5. The next animal steps up and Speed is compared again (a NEW face-off).
 *   6. A team is out when its line is empty.
 */
(function (root) {
  'use strict';

  var TYPES = ['cow', 'sheep', 'horse'];
  var STAT_KEYS = ['str', 'def', 'spd'];
  var MAX_STEPS = 20000; // safety valve against pathological stats

  // ---------- helpers ----------
  function mulberry32(seed) {
    var a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /** counts {cow,sheep,horse} + order (array of types, or 'shuffle') -> array of type names, front first */
  function buildArmy(counts, order, rng) {
    var list = [];
    var ord = Array.isArray(order) ? order : TYPES;
    ord.forEach(function (t) { for (var i = 0; i < (counts[t] || 0); i++) list.push(t); });
    if (order === 'shuffle') shuffle(list, rng || Math.random);
    return list;
  }

  /** Army for one team under a twist: forced line order (twist.order) and free guest animals at the back (twist.bonus). */
  function armyForTwist(counts, order, rng, twist) {
    var ord = twist && twist.order ? twist.order : order;
    var list = buildArmy(counts, ord, rng);
    if (twist && twist.bonus) TYPES.forEach(function (t) { for (var i = 0; i < (twist.bonus[t] || 0); i++) list.push(t); });
    return list;
  }

  function cloneStats(stats) {
    var out = {};
    TYPES.forEach(function (t) { out[t] = { str: stats[t].str, def: stats[t].def, spd: stats[t].spd }; });
    return out;
  }

  // ---------- one fight ----------
  // ---------- twists (rule changes for a round) ----------
  /** Spotlight buffs: buff = { cow: { str: +2 }, horse: { def: +4 } }. Returns new stats (each stat at least 1). */
  function applyBuff(stats, buff) {
    var out = cloneStats(stats);
    Object.keys(buff || {}).forEach(function (t) {
      if (!out[t]) return;
      Object.keys(buff[t]).forEach(function (k) { out[t][k] = Math.max(1, out[t][k] + buff[t][k]); });
    });
    return out;
  }

  /** Send rules: returns null if the team's counts are allowed, otherwise a short reason. */
  function validateSend(send, counts) {
    if (!send) return null;
    var total = 0, kinds = 0;
    TYPES.forEach(function (t) { var c = counts[t] || 0; total += c; if (c > 0) kinds++; });
    if (send.pure && kinds !== 1) return 'send exactly one type of animal';
    if (send.mixed && kinds !== 3) return 'send at least one of each animal';
    if (send.max != null && total > send.max) return 'send at most ' + send.max + ' animals';
    if (send.min != null && total < send.min) return 'send at least ' + send.min + ' animals';
    return null;
  }

  // ---------- one fight ----------
  /**
   * armyA / armyB: arrays of animal type names. opts.frames: record step-by-step frames for the viewer.
   * opts.rules (all optional): simultaneous, reverseSpeed, firstStrikeMult, damageDown, strMult, healWinner, captainHp.
   * returns { winner: 0 | 1 | null, survivors: [{t,hp}], hpLeft, animalsLeft, strikes, kills: [byA, byB], frames? }
   */
  function fight(stats, armyA, armyB, opts) {
    opts = opts || {};
    var rules = opts.rules || {};
    var wantFrames = !!opts.frames;
    var qa = armyA.map(function (t) { return { t: t, hp: stats[t].def, max: stats[t].def }; });
    var qb = armyB.map(function (t) { return { t: t, hp: stats[t].def, max: stats[t].def }; });
    var startA = qa.length, startB = qb.length;
    var frames = [];
    var strikes = 0, steps = 0;
    var label = opts.labels || function (t) { return t; };
    var names = opts.names || ['A', 'B'];

    // damage per strike after rule adjustments
    var dmg = {};
    TYPES.forEach(function (t) {
      var d = stats[t].str;
      if (rules.strMult) d = Math.ceil(d * rules.strMult);
      if (rules.damageDown) d = Math.max(1, d - rules.damageDown);
      dmg[t] = d;
    });
    if (rules.captainHp) {
      [qa, qb].forEach(function (q) {
        if (q.length) { var hp = Math.round(q[0].max * rules.captainHp); q[0].hp = hp; q[0].max = hp; }
      });
    }
    if (rules.rearHp) {
      [qa, qb].forEach(function (q) {
        if (q.length) { var last = q[q.length - 1]; var hp2 = Math.round(last.max * rules.rearHp); last.hp = hp2; last.max = hp2; }
      });
    }

    function snap(msg, kind, hit) {
      if (!wantFrames) return;
      frames.push({
        a: qa.map(function (x) { return { t: x.t, hp: Math.max(0, x.hp), max: x.max }; }),
        b: qb.map(function (x) { return { t: x.t, hp: Math.max(0, x.hp), max: x.max }; }),
        msg: msg, kind: kind || 'info', hit: hit || null
      });
    }

    snap('Battle begins: ' + names[0] + ' (' + qa.length + ' animals) vs ' + names[1] + ' (' + qb.length + ' animals).', 'start');

    var draw = false;
    while (qa.length && qb.length) {
      if (++steps > MAX_STEPS) { draw = true; break; }
      var a = qa[0], b = qb[0];
      var sa = dmg[a.t], sb = dmg[b.t];
      var pa = stats[a.t].spd, pb = stats[b.t].spd;
      var la = names[0] + ' ' + label(a.t), lb = names[1] + ' ' + label(b.t);

      var turn;
      if (rules.simultaneous) {
        turn = 'both';
        snap('Face-off: ' + la + ' vs ' + lb + '. No first strike today, so both strike together.', 'faceoff');
      } else if (pa === pb) {
        turn = 'both';
        snap('Face-off: ' + la + ' vs ' + lb + '. Equal Speed (' + pa + '), so both strike together.', 'faceoff');
      } else {
        var aFirst = rules.reverseSpeed ? pa < pb : pa > pb;
        turn = aFirst ? 'a' : 'b';
        snap('Face-off: ' + la + ' vs ' + lb + '. ' + (aFirst ? la : lb) + ' is ' + (rules.reverseSpeed ? 'slower' : 'faster') + ' (' +
          (aFirst ? pa : pb) + ' vs ' + (aFirst ? pb : pa) + ') and strikes first.', 'faceoff');
      }

      var firstDone = false;
      while (a.hp > 0 && b.hp > 0) {
        if (++steps > MAX_STEPS) { draw = true; break; }
        var mult = (!firstDone && turn !== 'both' && rules.firstStrikeMult) ? rules.firstStrikeMult : 1;
        var bonus = mult > 1 ? ' (charge: x' + mult + ')' : '';
        if (turn === 'both') {
          a.hp -= sb; b.hp -= sa; strikes += 2;
          snap(la + ' hits for ' + sa + ' and ' + lb + ' hits for ' + sb + ' at the same time. HP: ' +
            Math.max(0, a.hp) + ' / ' + Math.max(0, b.hp) + '.', 'strike', 'both');
        } else if (turn === 'a') {
          var hitA = Math.ceil(sa * mult);
          b.hp -= hitA; strikes += 1;
          snap(la + ' hits ' + lb + ' for ' + hitA + bonus + '. ' + lb + ' has ' + Math.max(0, b.hp) + ' HP left.', 'strike', 'b');
          turn = 'b';
        } else {
          var hitB = Math.ceil(sb * mult);
          a.hp -= hitB; strikes += 1;
          snap(lb + ' hits ' + la + ' for ' + hitB + bonus + '. ' + la + ' has ' + Math.max(0, a.hp) + ' HP left.', 'strike', 'a');
          turn = 'a';
        }
        firstDone = true;
      }
      if (draw) break;
      var fell = [];
      if (a.hp <= 0) { qa.shift(); fell.push(la); }
      if (b.hp <= 0) { qb.shift(); fell.push(lb); }
      snap(fell.join(' and ') + (fell.length > 1 ? ' both fall.' : ' falls.'), 'fall');
      if (rules.healWinner) {
        var frac = rules.healWinner === true ? 1 : rules.healWinner;
        var healed = [];
        if (a.hp > 0 && a.hp < a.max) { a.hp = Math.min(a.max, a.hp + Math.round(a.max * frac)); healed.push(la); }
        if (b.hp > 0 && b.hp < b.max) { b.hp = Math.min(b.max, b.hp + Math.round(b.max * frac)); healed.push(lb); }
        if (healed.length) snap(healed.join(' and ') + ' drink' + (healed.length === 1 ? 's' : '') + ' from the spring and heal' +
          (frac >= 1 ? ' to full.' : ' ' + Math.round(frac * 100) + '% of their HP.'), 'heal');
      }
    }

    var winner = null, survivors = [];
    if (!draw) {
      if (qa.length && !qb.length) { winner = 0; survivors = qa; }
      else if (qb.length && !qa.length) { winner = 1; survivors = qb; }
    }
    var hpLeft = survivors.reduce(function (s, x) { return s + Math.max(0, x.hp); }, 0);
    var res = {
      winner: winner,
      survivors: survivors.map(function (x) { return { t: x.t, hp: x.hp }; }),
      hpLeft: hpLeft, animalsLeft: survivors.length, strikes: strikes,
      kills: [startB - qb.length, startA - qa.length]
    };
    if (wantFrames) {
      var endMsg = winner === null
        ? (draw ? 'The battle cannot be decided (nobody can hurt anybody). Draw.' : 'Both lines are empty. Draw.')
        : names[winner] + ' wins with ' + survivors.length + ' animal' + (survivors.length === 1 ? '' : 's') +
          ' left (' + hpLeft + ' HP total).';
      snap(endMsg, 'end');
      res.frames = frames;
    }
    return res;
  }

  // ---------- round robin ----------
  /**
   * armies: array of army arrays. Every pair fights once on fresh copies.
   * scoring 'wins': win 2 / tie 1.  scoring 'kills': 1 point per enemy animal felled.
   */
  function roundRobin(stats, armies, names, labelFn, rules, scoring) {
    var n = armies.length;
    var stand = armies.map(function (_, i) {
      return { team: i, pts: 0, w: 0, t: 0, l: 0, hp: 0, animals: 0, kills: 0 };
    });
    var fights = [];
    for (var i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        var r = fight(stats, armies[i], armies[j], { frames: true, names: [names[i], names[j]], labels: labelFn, rules: rules });
        fights.push({ a: i, b: j, result: r });
        stand[i].kills += r.kills[0]; stand[j].kills += r.kills[1];
        if (r.winner === 0) { stand[i].w++; stand[j].l++; stand[i].hp += r.hpLeft; stand[i].animals += r.animalsLeft; }
        else if (r.winner === 1) { stand[j].w++; stand[i].l++; stand[j].hp += r.hpLeft; stand[j].animals += r.animalsLeft; }
        else { stand[i].t++; stand[j].t++; }
        if (scoring === 'kills') { stand[i].pts += r.kills[0]; stand[j].pts += r.kills[1]; }
        else if (r.winner === 0) stand[i].pts += 2;
        else if (r.winner === 1) stand[j].pts += 2;
        else { stand[i].pts += 1; stand[j].pts += 1; }
      }
    }
    return { fights: fights, standings: stand };
  }

  // ---------- ranking + hay ----------
  /** entries: [{team, key:[numbers]}] sorted best-first by key (bigger = better). Adds .rank (ties share rank). */
  function rankEntries(entries) {
    function cmp(x, y) {
      for (var i = 0; i < Math.max(x.key.length, y.key.length); i++) {
        var d = (y.key[i] || 0) - (x.key[i] || 0);
        if (d) return d;
      }
      return 0;
    }
    entries.sort(cmp);
    entries.forEach(function (e, i) {
      e.rank = (i > 0 && cmp(entries[i - 1], e) === 0) ? entries[i - 1].rank : i + 1;
    });
    return entries;
  }

  /** Tied teams split the hay for the places they cover. */
  function assignHay(entries, hayTable, mult) {
    var table = hayTable || [];
    var i = 0;
    while (i < entries.length) {
      var j = i;
      while (j + 1 < entries.length && entries[j + 1].rank === entries[i].rank) j++;
      var sum = 0;
      for (var k = i; k <= j; k++) sum += (table[k] || 0);
      var each = (sum / (j - i + 1)) * (mult || 1);
      for (var m = i; m <= j; m++) entries[m].hay = Math.round(each * 100) / 100;
      i = j + 1;
    }
  }

  // ---------- scenarios ----------
  function teamTotals(stats, counts) {
    var tot = { str: 0, def: 0, spd: 0, count: 0 };
    TYPES.forEach(function (t) {
      var c = counts[t] || 0;
      tot.count += c;
      STAT_KEYS.forEach(function (k) { tot[k] += stats[t][k] * c; });
    });
    return tot;
  }

  var STAT_NAME = { str: 'Strength', def: 'Defence', spd: 'Speed' };
  var STAT_ABBR = { str: 'Str', def: 'Def', spd: 'Spd' };

  /**
   * scenario: {id,name,engine,stat?,target?,pair?}  teams: [{name,counts,order}]
   * opts: {stats, hay:{2:[..],..}, mult, seed, labels:{cow:'Cow',...}, params}
   * returns {kind, entries:[{team,name,rank,score,detail,hay}], fights?, notes:[]}
   */
  function resolveScenario(scenario, teams, opts) {
    var stats = opts.stats;
    var params = Object.assign({}, scenario, opts.params || {});
    var labelOf = function (t) { return (opts.labels && opts.labels[t]) || t; };
    var names = teams.map(function (t, i) { return t.name || ('Team ' + (i + 1)); });
    var totals = teams.map(function (t) { return teamTotals(stats, t.counts); });
    var notes = [];
    var entries = [];
    var kind = 'score';
    var fights = null;
    var standings = null;
    var effectiveStats = stats;

    teams.forEach(function (t, i) {
      if (totals[i].count === 0) notes.push(names[i] + ' sent no animals.');
    });

    switch (scenario.engine) {
      case 'total': {
        var st = params.stat;
        teams.forEach(function (t, i) {
          var v = totals[i][st];
          entries.push({ team: i, key: [v], score: v, detail: STAT_NAME[st] + ' total ' + v + ' from ' + totals[i].count + ' animals' });
        });
        break;
      }
      case 'average': {
        var sa = params.stat;
        teams.forEach(function (t, i) {
          var c = totals[i].count;
          var ok = c >= 2;
          var avg = ok ? totals[i][sa] / c : 0;
          entries.push({ team: i, key: [avg], score: Math.round(avg * 100) / 100,
            detail: ok ? ('average ' + STAT_NAME[sa] + ' ' + (Math.round(avg * 100) / 100) + ' over ' + c + ' animals')
              : 'needs at least 2 animals (sent ' + c + ')' });
        });
        break;
      }
      case 'target': {
        var ts = params.stat, target = Number(params.target) || 0;
        teams.forEach(function (t, i) {
          var v = totals[i][ts], c = totals[i].count;
          if (c === 0) entries.push({ team: i, key: [0, 0, 0], score: 'sent nothing', detail: 'no animals sent' });
          else if (v > target) entries.push({ team: i, key: [0, 0, 0], score: 'BUST', detail: STAT_NAME[ts] + ' ' + v + ' is over the target of ' + target });
          else entries.push({ team: i, key: [1, -(target - v), -c], score: target - v === 0 ? 'exact!' : ('short by ' + (target - v)),
            detail: STAT_NAME[ts] + ' ' + v + ' of ' + target + ' using ' + c + ' animals' });
        });
        notes.push('Closest to ' + target + ' ' + STAT_NAME[ts] + ' without going over wins. Ties: fewer animals used.');
        break;
      }
      case 'olympics': {
        var nT = teams.length;
        var pts = teams.map(function () { return 0; });
        var placeText = teams.map(function () { return []; });
        STAT_KEYS.forEach(function (k) {
          var order = teams.map(function (_, i) { return { i: i, v: totals[i][k] }; }).sort(function (x, y) { return y.v - x.v; });
          var idx = 0;
          while (idx < order.length) {
            var j = idx;
            while (j + 1 < order.length && order[j + 1].v === order[idx].v) j++;
            var sum = 0;
            for (var p = idx; p <= j; p++) sum += (nT - p);
            var each = sum / (j - idx + 1);
            for (var q = idx; q <= j; q++) {
              pts[order[q].i] += each;
              placeText[order[q].i].push(STAT_ABBR[k] + ' ' + order[q].v + ' (' + ordinal(idx + 1) + ')');
            }
            idx = j + 1;
          }
        });
        teams.forEach(function (t, i) {
          entries.push({ team: i, key: [pts[i], totals[i].str + totals[i].def + totals[i].spd], score: pts[i] + ' pts', detail: placeText[i].join(' · ') });
        });
        notes.push('Three events (Strength, Defence, Speed totals). Each event: 1st gets ' + (nT - 1) + ' pts … last gets 0. Ties share points. Overall ties: higher total of all stats.');
        break;
      }
      case 'pairs': {
        var pa = params.pair[0], pb = params.pair[1];
        teams.forEach(function (t, i) {
          var n = Math.min(t.counts[pa] || 0, t.counts[pb] || 0);
          entries.push({ team: i, key: [n, totals[i].str], score: n + (n === 1 ? ' team' : ' teams'),
            detail: (t.counts[pa] || 0) + ' ' + labelOf(pa) + ' + ' + (t.counts[pb] || 0) + ' ' + labelOf(pb) + ' → ' + n + ' pair' + (n === 1 ? '' : 's') });
        });
        notes.push('One ' + labelOf(pa) + ' + one ' + labelOf(pb) + ' = one team. Ties: higher total Strength.');
        break;
      }
      case 'drive': {
        teams.forEach(function (t, i) {
          var slow = Infinity;
          TYPES.forEach(function (ty) { if ((t.counts[ty] || 0) > 0) slow = Math.min(slow, stats[ty].spd); });
          var c = totals[i].count;
          var v = c === 0 ? 0 : slow * c;
          entries.push({ team: i, key: [v], score: v, detail: c === 0 ? 'no animals' : ('slowest Speed ' + slow + ' × ' + c + ' animals') });
        });
        notes.push('The herd moves at the pace of its slowest animal: score = slowest Speed × animals sent.');
        break;
      }
      case 'count': {
        teams.forEach(function (t, i) {
          entries.push({ team: i, key: [totals[i].count, totals[i].spd], score: totals[i].count, detail: totals[i].count + ' animals (total Speed ' + totals[i].spd + ')' });
        });
        notes.push('Most animals wins. Ties: higher total Speed.');
        break;
      }
      case 'brawl': {
        kind = 'brawl';
        var twist = opts.twist || null;
        var effStats = twist && twist.buff ? applyBuff(stats, twist.buff) : stats;
        var rules = (twist && twist.rules) || {};
        var scoring = (twist && twist.scoring) || 'wins';
        var rng = mulberry32(opts.seed || 1);
        var armies = teams.map(function (t, i) {
          var why = validateSend(twist && twist.send, t.counts);
          if (why) { notes.push(names[i] + ' broke the send rule (must ' + why + ') and forfeits: no animals fight.'); return []; }
          return armyForTwist(t.counts, t.order, rng, twist);
        });
        var rr = roundRobin(effStats, armies, names, labelOf, rules, scoring);
        fights = rr.fights;
        standings = rr.standings;
        standings.forEach(function (s) {
          var key = scoring === 'kills' ? [s.pts, s.w, s.hp, s.animals] : [s.pts, s.hp, s.animals];
          entries.push({ team: s.team, key: key, score: s.pts + ' pts',
            detail: s.w + ' won, ' + s.t + ' tied, ' + s.l + ' lost · ' + s.kills + ' enemy animals felled · ' + s.hp + ' HP and ' +
              s.animals + (s.animals === 1 ? ' animal' : ' animals') + ' left over',
            brawl: s });
        });
        if (twist && twist.id !== 'none') notes.push('Twist: ' + twist.name + '. ' + twist.blurb);
        notes.push(scoring === 'kills'
          ? 'Round-robin: every pair of teams fights once. Each enemy animal felled = 1 pt. Tiebreak: fights won, then HP left, then animals left.'
          : 'Round-robin: every pair of teams fights once. Win = 2 pts, tie = 1. Tiebreak: total HP left, then animals left.');
        effectiveStats = effStats;
        break;
      }
      default:
        throw new Error('Unknown scenario engine: ' + scenario.engine);
    }

    rankEntries(entries);
    var hayTable = opts.hay && opts.hay[teams.length];
    assignHay(entries, hayTable, opts.mult);
    entries.forEach(function (e) { e.name = names[e.team]; });
    return { kind: kind, scenario: scenario, entries: entries, fights: fights, standings: standings, notes: notes, names: names, effectiveStats: effectiveStats };
  }

  function ordinal(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  // ---------- balance checker ----------
  function compositions(n) {
    var out = [];
    for (var c = 0; c <= n; c++) for (var s = 0; s <= n - c; s++) out.push({ cow: c, sheep: s, horse: n - c - s });
    return out;
  }

  /**
   * Every allowed composition of N animals vs every other, random line order, `runs` fights per pairing.
   * Also the 1v1 matrix and how many of the counter-animal are needed to flip each matchup.
   * twist (optional): { buff, rules, send } as in config.js. Send rules limit which compositions are played.
   */
  function balanceReport(stats, N, runs, seed, twist) {
    N = N || 6; runs = runs || 12;
    var eff = twist && twist.buff ? applyBuff(stats, twist.buff) : stats;
    var rules = (twist && twist.rules) || {};
    var send = (twist && twist.send) || null;
    if (send && send.max != null) N = Math.min(N, send.max);
    var rng = mulberry32(seed || 7);
    var all = compositions(N);
    var comps = all.filter(function (c) { return !validateSend(send, c); });
    if (comps.length < 2) comps = all;
    var rate = comps.map(function () { return 0; });
    comps.forEach(function (ci, i) {
      var tot = 0, n = 0;
      comps.forEach(function (cj, j) {
        if (i === j) return;
        for (var r = 0; r < runs; r++) {
          var res = fight(eff, armyForTwist(ci, 'shuffle', rng, twist), armyForTwist(cj, 'shuffle', rng, twist), { rules: rules });
          n++; tot += res.winner === 0 ? 1 : (res.winner === null ? 0.5 : 0);
        }
      });
      rate[i] = n ? tot / n : 0;
    });
    function find(c, s, h) {
      for (var i = 0; i < comps.length; i++) if (comps[i].cow === c && comps[i].sheep === s && comps[i].horse === h) return i;
      return -1;
    }
    var third = Math.floor(N / 3);
    var evenIdx = find(third, third, N - 2 * third);
    var ranked = comps.map(function (c, i) { return { comp: c, rate: rate[i] }; }).sort(function (x, y) { return y.rate - x.rate; });

    // 1v1 matrix
    var duels = [];
    var beats = { cow: [], sheep: [], horse: [] };
    TYPES.forEach(function (x) {
      TYPES.forEach(function (y) {
        var r = fight(eff, [x], [y], { rules: rules });
        duels.push({ a: x, b: y, winner: r.winner, hpLeft: r.hpLeft, strikes: r.strikes });
        if (r.winner === 0 && x !== y) beats[x].push(y);
      });
    });
    var cycle = TYPES.every(function (t) { return beats[t].length === 1; }) &&
      new Set(TYPES.map(function (t) { return beats[t][0]; })).size === 3;

    // flip counts: underdog Y needs k to beat N of X (X beats Y 1v1)
    var flips = [];
    TYPES.forEach(function (x) {
      beats[x].forEach(function (y) {
        var need = null;
        for (var k = 1; k <= 40; k++) {
          var r = fight(eff, repeat(y, k), repeat(x, N), { rules: rules });
          if (r.winner === 0) { need = k; break; }
        }
        flips.push({ winner: x, underdog: y, need: need, vs: N });
      });
    });

    var pure = TYPES.map(function (t) {
      var i = find(t === 'cow' ? N : 0, t === 'sheep' ? N : 0, t === 'horse' ? N : 0);
      return { type: t, rate: i < 0 ? null : rate[i] };
    });
    var pureRates = pure.filter(function (p) { return p.rate !== null; }).map(function (p) { return p.rate; });
    var spread = pureRates.length > 1 ? Math.max.apply(null, pureRates) - Math.min.apply(null, pureRates) : 0;
    var best = ranked[0], worst = ranked[ranked.length - 1];
    var avgStrikes = duels.filter(function (d) { return d.a !== d.b; }).reduce(function (s, d) { return s + d.strikes; }, 0) / 6;

    var verdict, level, reasons = [];
    if (!cycle) reasons.push('1v1 is not a clean rock-paper-scissors (' + describeBeats(beats) + ').');
    if (best.rate > 0.65) reasons.push('A "' + compName(best.comp) + '" army wins ' + pct(best.rate) + ' of the time, so there is a dominant strategy.');
    if (spread > 0.25) reasons.push('Pure armies differ by ' + Math.round(spread * 100) + ' points of win rate.');
    if (worst.rate < 0.3) reasons.push('"' + compName(worst.comp) + '" only wins ' + pct(worst.rate) + ', so that choice is a trap.');
    flips.forEach(function (f) { if (f.need === null || f.need > N * 3) reasons.push('Numbers can hardly beat the ' + f.winner + ' > ' + f.underdog + ' matchup (' + (f.need === null ? 'never' : f.need + ' vs ' + N) + ').'); });
    if (avgStrikes < 2) reasons.push('Fights end after about ' + avgStrikes.toFixed(1) + ' strikes, so Speed decides almost everything.');
    if (!reasons.length) { level = 'good'; verdict = 'Looks balanced: every animal has a counter, nothing dominates.'; }
    else if (cycle && best.rate <= 0.7) { level = 'ok'; verdict = 'Playable, with some lopsidedness.'; }
    else { level = 'bad'; verdict = 'Lopsided.'; }

    return {
      N: N, runs: runs, comps: ranked, pure: pure, even: { comp: evenIdx < 0 ? null : comps[evenIdx], rate: evenIdx < 0 ? null : rate[evenIdx] },
      best: best, worst: worst, duels: duels, beats: beats, cycle: cycle, flips: flips,
      avgStrikes: avgStrikes, verdict: verdict, level: level, reasons: reasons
    };
  }

  function repeat(type, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(type);
    return out;
  }

  function describeBeats(beats) {
    return TYPES.map(function (t) { return t + ' beats ' + (beats[t].length ? beats[t].join(' & ') : 'nobody'); }).join('; ');
  }
  function compName(c) { return TYPES.filter(function (t) { return c[t] > 0; }).map(function (t) { return c[t] + ' ' + t; }).join(' + '); }
  function pct(x) { return Math.round(x * 100) + '%'; }

  var api = {
    TYPES: TYPES, STAT_KEYS: STAT_KEYS, STAT_NAME: STAT_NAME,
    mulberry32: mulberry32, buildArmy: buildArmy, cloneStats: cloneStats,
    fight: fight, roundRobin: roundRobin, resolveScenario: resolveScenario,
    rankEntries: rankEntries, assignHay: assignHay, teamTotals: teamTotals,
    balanceReport: balanceReport, compositions: compositions, compName: compName,
    applyBuff: applyBuff, validateSend: validateSend, armyForTwist: armyForTwist
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FarmWarsEngine = api;
})(typeof window !== 'undefined' ? window : this);

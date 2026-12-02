/* ============================================================================
 * ENGINE: the rules of the game. No screen code in here.
 *
 *   FW.engine.mulberry32(seed)          seeded random numbers (so a round can be replayed)
 *   FW.engine.buildLine(counts, order, rng)   [ 'cow','cow','sheep', ... ] front first
 *   FW.engine.applyEffects(animals, effects)  -> { stats, changes }   (a round's buffs and nerfs)
 *   FW.engine.fight(stats, typesA, typesB, { record })  -> result (+ events when record is true)
 *
 * Battle rules:
 *   1. Each team lines its animals up. The two front animals face off.
 *   2. The animal with higher SPEED strikes first. Equal speed: both strike at the same time.
 *   3. A strike removes the attacker's STRENGTH from the defender's DEFENCE (its HP).
 *   4. Strikes alternate until one falls. The survivor stays, keeping its damage.
 *   5. The next animal steps up and speed is compared again (a new face-off).
 *   6. A team is out when its line is empty.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (E) {
  'use strict';

  var MAX_STEPS = 20000; // safety valve

  E.mulberry32 = function (seed) {
    var a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  E.shuffle = function (arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };

  /** counts {cow:2,sheep:1,...}; order: array of types (front first) or 'shuffle'. Returns array of type names. */
  E.buildLine = function (counts, order, rng) {
    var types = Object.keys(FW.data.animals);
    var list = [];
    var ord = Array.isArray(order) ? order : (FW.data.animalOrder || types);
    ord.forEach(function (t) { for (var i = 0; i < (counts[t] || 0); i++) list.push(t); });
    if (order === 'shuffle') E.shuffle(list, rng || Math.random);
    return list;
  };

  /** Apply a round's effects to the base animal stats. Returns { stats, changes:[{animal,stat,from,to}] }. */
  E.applyEffects = function (animals, effects) {
    var stats = {};
    Object.keys(animals).forEach(function (t) {
      stats[t] = { strength: animals[t].strength, defence: animals[t].defence, speed: animals[t].speed };
    });
    (effects || []).forEach(function (e) {
      var s = stats[e.animal];
      if (!s || !(e.stat in s)) return;
      s[e.stat] = Math.max(1, s[e.stat] + e.by);
    });
    var changes = [];
    Object.keys(stats).forEach(function (t) {
      ['strength', 'defence', 'speed'].forEach(function (k) {
        if (stats[t][k] !== animals[t][k]) changes.push({ animal: t, stat: k, from: animals[t][k], to: stats[t][k] });
      });
    });
    return { stats: stats, changes: changes };
  };

  /**
   * One fight. stats = { cow:{strength,defence,speed}, ... } (already includes the round's effects).
   * typesA / typesB: arrays of animal types, front first.
   * opts.record: also return the event list the screen replays.
   */
  E.fight = function (stats, typesA, typesB, opts) {
    opts = opts || {};
    var events = opts.record ? [] : null;
    function emit(ev) { if (events) events.push(ev); }
    function make(types, side) {
      return types.map(function (t, i) {
        var hp = stats[t].defence;
        return { id: side + i, type: t, side: side, hp: hp, max: hp };
      });
    }
    function snap(u) { return { id: u.id, type: u.type, hp: Math.max(0, u.hp), max: u.max }; }

    var qa = make(typesA, 'a'), qb = make(typesB, 'b');
    emit({ t: 'start', a: qa.map(snap), b: qb.map(snap) });

    var strikes = 0, steps = 0, draw = false;
    var killsA = 0, killsB = 0; // enemy animals felled by A / by B

    while (qa.length && qb.length) {
      var a = qa[0], b = qb[0];
      var sa = stats[a.type].strength, sb = stats[b.type].strength;
      var pa = stats[a.type].speed, pb = stats[b.type].speed;
      var first = pa === pb ? 'both' : (pa > pb ? 'a' : 'b');
      emit({ t: 'faceoff', a: a.id, b: b.id, aType: a.type, bType: b.type, spdA: pa, spdB: pb, first: first });

      var turn = first;
      while (a.hp > 0 && b.hp > 0) {
        if (++steps > MAX_STEPS) { draw = true; break; }
        if (turn === 'both') {
          a.hp -= sb; b.hp -= sa; strikes += 2;
          emit({ t: 'clash', a: { id: a.id, from: b.id, dmg: sb, hp: Math.max(0, a.hp), max: a.max },
                 b: { id: b.id, from: a.id, dmg: sa, hp: Math.max(0, b.hp), max: b.max } });
        } else if (turn === 'a') {
          b.hp -= sa; strikes += 1;
          emit({ t: 'strike', side: 'a', from: a.id, to: b.id, dmg: sa, hp: Math.max(0, b.hp), max: b.max });
          turn = 'b';
        } else {
          a.hp -= sb; strikes += 1;
          emit({ t: 'strike', side: 'b', from: b.id, to: a.id, dmg: sb, hp: Math.max(0, a.hp), max: a.max });
          turn = 'a';
        }
      }
      if (draw) break;
      if (a.hp <= 0) { qa.shift(); killsB++; emit({ t: 'fall', side: 'a', id: a.id, type: a.type }); }
      if (b.hp <= 0) { qb.shift(); killsA++; emit({ t: 'fall', side: 'b', id: b.id, type: b.type }); }
    }

    var winner = null, survivors = [];
    if (!draw) {
      if (qa.length && !qb.length) { winner = 0; survivors = qa; }
      else if (qb.length && !qa.length) { winner = 1; survivors = qb; }
    }
    var hpLeft = survivors.reduce(function (s, u) { return s + Math.max(0, u.hp); }, 0);
    emit({ t: 'end', winner: winner, survivors: survivors.map(snap), hpLeft: hpLeft });

    var res = {
      winner: winner, hpLeft: hpLeft, animalsLeft: survivors.length, strikes: strikes,
      kills: [killsA, killsB], survivors: survivors.map(snap)
    };
    if (events) res.events = events;
    return res;
  };
})(FW.engine);

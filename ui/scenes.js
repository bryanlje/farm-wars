/* ============================================================================
 * SCENES: everything the room sees between battles (title card, lineups, twist reveal,
 * match schedule, standings, season board). Each function builds the scene and shows it.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var D = FW.data;

  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  var STAT_ICON = { strength: 'strength', defence: 'defence', speed: 'speed' };
  var STAT_CLS = { strength: 'str', defence: 'def', speed: 'spd' };

  var S = UI.scenes = {};

  /** replace whatever is on stage with a new scene element */
  S.show = function (node) {
    var host = document.getElementById('scene');
    host.innerHTML = '';
    node.classList.add('scene', 'enter');
    host.appendChild(node);
    return node;
  };

  // ---------------------------------------------------------------- home
  S.home = function () {
    var n = el('div', 'home');
    n.innerHTML =
      '<div class="home-logo"><div class="bob"><h1 class="outline">FARM WARS</h1></div><p>Open the menu to set up. Press Space to begin.</p></div>' +
      '<div class="home-animals">' + FW.data.animalOrder.map(function (t, i) {
        return '<div class="sprite side-' + (i === 1 ? 'b' : 'a') + '" style="--idle:' + (-i) + 's">' + UI.art.animal(t, D.teams[i % 3].color) + '</div>';
      }).join('') + '</div>';
    return S.show(n);
  };

  // ---------------------------------------------------------------- title + choosing
  var pickCb = null;
  S.title = function (round, teams, onPick, roundNo) {
    pickCb = onPick || null;
    var n = el('div', 'title-scene');
    var sign = el('div', 'sign drop');
    sign.innerHTML = '<div class="kicker"></div><h1 class="outline"></h1><div class="clue"></div>';
    sign.querySelector('.kicker').textContent = 'Round ' + (roundNo || 1);
    var h1 = sign.querySelector('h1');
    h1.textContent = round.title;
    h1.style.fontSize = Math.max(80, Math.min(160, Math.floor(1380 / (round.title.length * 0.7)))) + 'px';
    sign.querySelector('.clue').textContent = round.clue ? '“' + round.clue + '”' : '';
    n.appendChild(sign);
    var row = el('div', 'tcards');
    row.id = 'tcards';
    n.appendChild(row);
    S.show(n);
    S.updateStatus(teams);
    return n;
  };

  S.updateStatus = function (teams) {
    var row = document.getElementById('tcards');
    if (!row) return;
    row.innerHTML = '';
    teams.forEach(function (t) {
      var c = el('div', 'tcard' + (t.locked ? ' ready' : '') + (pickCb ? ' pickable' : ''));
      c.style.setProperty('--team', t.color);
      c.innerHTML = '<span class="emb">' + t.emblem + '</span><div class="tn"></div><div class="status">' + (t.locked ? 'Locked in ✔' : 'Choosing<span class="dots"></span>') + '</div>' + (pickCb && !t.locked ? '<div class="hintrow">click to build lineup</div>' : '');
      c.querySelector('.tn').textContent = t.name;
      if (pickCb) c.addEventListener('click', function () { pickCb(t); });
      row.appendChild(c);
    });
  };

  // ---------------------------------------------------------------- lineups
  function nums(type, eff) {
    var base = D.animals[type], st = eff[type];
    return '<div class="nums">' + ['strength', 'defence', 'speed'].map(function (k) {
      var cmp = st[k] > base[k] ? ' up chg' : (st[k] < base[k] ? ' down chg' : '');
      return '<span class="n-' + STAT_CLS[k] + cmp + '">' + st[k] + '</span>';
    }).join('') + '</div>';
  }

  S.lineups = function (result, teams, round, showEffects) {
    var n = el('div', 'lineups-scene');
    var wrap = el('div', 'lineups');
    wrap.appendChild(el('h2', 'lh outline', 'The lineups!'));
    wrap.appendChild(el('div', 'legend', '<span class="n-str">' + UI.art.icon('strength') + ' Strength (damage)</span><span class="n-def">' + UI.art.icon('defence') + ' Defence (HP)</span><span class="n-spd">' + UI.art.icon('speed') + ' Speed (who strikes first)</span>'));
    var eff = showEffects ? result.effective.stats : (function () { var o = {}; Object.keys(D.animals).forEach(function (t) { o[t] = { strength: D.animals[t].strength, defence: D.animals[t].defence, speed: D.animals[t].speed }; }); return o; })();
    teams.forEach(function (t, i) {
      var line = result.lines[i];
      var row = el('div', 'lrow');
      row.style.setProperty('--team', t.color);
      var info = el('div', 'lteam', '<span class="emb">' + t.emblem + '</span><div class="tn"></div><div class="cnt">' + line.length + ' animals</div>');
      info.querySelector('.tn').textContent = t.name;
      row.appendChild(info);
      var animals = el('div', 'lanimals');
      line.forEach(function (type, k) {
        var c = el('div', 'lcard');
        c.style.animationDelay = (i * 0.25 + k * 0.07) + 's';
        c.innerHTML = nums(type, eff) + '<div class="sprite side-a">' + UI.art.animal(type, t.color) + '</div>';
        animals.appendChild(c);
      });
      row.appendChild(animals);
      wrap.appendChild(row);
    });
    n.appendChild(wrap);
    UI.sound.play('pop');
    return S.show(n);
  };

  // ---------------------------------------------------------------- twist reveal
  S.twist = function (round, effective) {
    var n = el('div', 'twist');
    n.appendChild(el('div', 'twist-dim'));
    // the round title is a small line ABOVE "TWIST!" (it reads like "HARVEST MOON  TWIST!"), so it is a reminder,
    // not a competitor. Its font shrinks for very long titles so it never gets wider than the big word.
    var head = el('div', 'twist-head', '<div class="kicker"></div><div class="big outline pop">TWIST!</div><div class="sub"></div>');
    var title = round.title || '';
    var kick = head.querySelector('.kicker');
    kick.textContent = title;
    kick.style.fontSize = Math.round(Math.max(26, Math.min(40, 1100 / (Math.max(1, title.length) * 0.78)))) + 'px';
    head.querySelector('.sub').textContent = round.reveal || '';
    n.appendChild(head);
    var panels = el('div', 'tpanels');
    var delay = 0.6, sounds = [];
    FW.data.animalOrder.forEach(function (type, i) {
      var p = el('div', 'tp');
      p.style.animationDelay = (0.5 + i * 0.25) + 's';
      var base = D.animals[type], eff = effective.stats[type];
      var html = '<div class="sprite side-a">' + UI.art.animal(type, '#f0b429') + '</div><h3>' + esc(base.name) + '</h3>';
      var any = false;
      ['strength', 'defence', 'speed'].forEach(function (k) {
        var changed = eff[k] !== base[k], up = eff[k] > base[k];
        if (changed) { any = true; sounds.push(up ? 'up' : 'down'); }
        html += '<div class="row r-' + STAT_CLS[k] + (changed ? ' changed ' + (up ? 'up' : 'down') : '') + '">' +
          '<span class="ic">' + UI.art.icon(STAT_ICON[k]) + '</span><span class="lab">' + D.statNames[k] + '</span><span class="val">' +
          (changed ? '<span class="from">' + base[k] + '</span><span class="to">' + eff[k] + '</span><span class="badge">' + (eff[k] > base[k] ? '+' : '−') + Math.abs(eff[k] - base[k]) + '</span>' : '<span class="to">' + eff[k] + '</span>') +
          '</span></div>';
      });
      if (!any) html += '<div class="none">No change</div>';
      p.innerHTML = html;
      panels.appendChild(p);
    });
    n.appendChild(panels);
    S.show(n);
    UI.sound.play('reveal');
    UI.fx.flash('#fff6c8', 500);
    sounds.forEach(function (s, i) { setTimeout(function () { UI.sound.play(s); }, UI.T(1500 + i * 450)); });
    return n;
  };

  // ---------------------------------------------------------------- schedule
  /** font size (px) for a team name in a schedule card: 62 for short names, smaller for long ones (~460px wide, up to 2 lines) */
  function fitName(name) {
    var oneLine = 460 / (Math.max(1, name.length) * 0.62);
    if (oneLine >= 62) return 62;
    return Math.round(Math.max(30, Math.min(62, oneLine * 1.7)));
  }
  S.schedule = function (result, teams) {
    var n = el('div', 'sched');
    n.appendChild(el('h2', 'outline', 'Round-robin!'));
    result.matches.forEach(function (m, i) {
      var a = teams[m.a], b = teams[m.b];
      var c = el('div', 'smatch');
      c.style.animationDelay = (0.2 + i * 0.22) + 's';
      c.innerHTML = '<span class="no">Match ' + (i + 1) + '</span><span class="tn l"></span><span class="vs">VS</span><span class="tn r"></span>';
      var l = c.querySelector('.l'), r = c.querySelector('.r');
      l.textContent = a.name; l.style.color = a.color; r.textContent = b.name; r.style.color = b.color;
      // long names: shrink the font (down to 30px) so each name fits in at most 2 lines and the card keeps its height
      var fit = Math.min(fitName(a.name), fitName(b.name));
      l.style.fontSize = r.style.fontSize = fit + 'px';
      n.appendChild(c);
    });
    UI.sound.play('drum');
    return S.show(n);
  };

  // ---------------------------------------------------------------- standings
  S.standings = function (result, teams, roundTitle) {
    var n = el('div', 'stand');
    n.appendChild(el('h2', 'outline', 'Round results'));
    var s = result.standings.slice();                       // sorted best first
    var order = s.length === 2 ? [s[1], s[0]] : (s.length === 3 ? [s[1], s[0], s[2]] : [s[1], s[0], s[2]].concat(s.slice(3)));
    var pod = el('div', 'podium');
    var N = s.length;
    order.forEach(function (row, idx) {
      var t = teams[row.team];
      var col = el('div', 'pcol');
      col.style.setProperty('--team', t.color);
      var h = 180 + (N - row.rank) * 90;
      col.innerHTML = (row.rank === 1 ? '<div class="crown">' + UI.art.icon('trophy') + '</div>' : '') +
        '<div class="tag"><div class="tn"></div><div class="detail">' + row.w + ' won · ' + row.t + ' tied · ' + row.l + ' lost</div><div class="detail">' + row.animals + (row.animals === 1 ? ' animal' : ' animals') + ' · ' + row.hp + ' HP left over</div></div>' +
        '<div class="block" style="height:' + h + 'px;animation-delay:' + (0.3 + idx * 0.25) + 's">' + ordinalHtml(row.rank) + '</div>' +
        '<div class="hay">+' + row.hay + ' hay</div>';
      col.querySelector('.tn').textContent = t.name;
      pod.appendChild(col);
    });
    n.appendChild(pod);
    S.show(n);
    UI.sound.play('fanfare');
    UI.fx.confetti(null, null, 130);
    setTimeout(function () { UI.sound.play('cheer'); }, UI.T(600));
    return n;
  };
  function ordinalHtml(r) { return r + (['th', 'st', 'nd', 'rd'][(r % 100 > 10 && r % 100 < 14) ? 0 : (r % 10 < 4 ? r % 10 : 0)]); }


  // ---------------------------------------------------------------- season finale
  /** The end-of-season celebration. Ranks teams by total hay (ties share a rank), then reveals
   *  3rd -> 2nd -> 1st one at a time, building up to a champion moment with fireworks and confetti. */
  S.finale = function (teams, hay, roundsPlayed, onShowEnd) {
    var n = el('div', 'finale');
    var rows = teams.map(function (t, i) { return { t: t, v: hay[i] || 0 }; }).sort(function (a, b) { return b.v - a.v; });
    rows.forEach(function (r, i) { r.rank = (i > 0 && rows[i - 1].v === r.v) ? rows[i - 1].rank : i + 1; });
    var podiumRows = rows.filter(function (r) { return r.rank <= 3; });
    var rest = rows.filter(function (r) { return r.rank > 3; });

    n.appendChild(el('div', 'fin-rays'));
    n.appendChild(el('h2', 'fin-head outline', 'End of Farm Wars!'));
    // n.appendChild(el('div', 'fin-sub', roundsPlayed + (roundsPlayed === 1 ? ' round' : ' rounds') + ' played'));

    // visual order left to right: 2nd, 1st, 3rd (ties just keep their order)
    var byRank = function (k) { return podiumRows.filter(function (r) { return r.rank === k; }); };
    var order = byRank(2).concat(byRank(1), byRank(3));
    var pod = el('div', 'fin-podium');
    var cols = [];
    order.forEach(function (r) {
      var col = el('div', 'fcol r' + r.rank);
      col.style.setProperty('--team', r.t.color);
      var h = 240 + (3 - r.rank) * 110;   // 90px taller than before, because the floor moved down 90px: tops stay put
      col.innerHTML = (r.rank === 1 ? '<div class="crown">' + UI.art.icon('trophy') + '</div>' : '') +
        '<div class="tag"><div class="emb"></div><div class="tn"></div><div class="fhay"><span class="num">0</span> hay</div></div>' +
        '<div class="block" style="height:' + h + 'px">' + ordinalHtml(r.rank) + '</div>';
      col.querySelector('.emb').textContent = r.t.emblem;
      col.querySelector('.tn').textContent = r.t.name;
      col._row = r;
      pod.appendChild(col);
      cols.push(col);
    });
    n.appendChild(pod);
    if (rest.length) {
      var rr = el('div', 'fin-rest');
      rr.innerHTML = rest.map(function (r) { return '<span>' + ordinalHtml(r.rank) + ' · <b class="rn"></b> · ' + r.v + ' hay</span>'; }).join('');
      Array.prototype.forEach.call(rr.querySelectorAll('.rn'), function (b, i) { b.textContent = rest[i].t.name; });
      n.appendChild(rr);
    }
    S.show(n);

    // ---- the timeline (stops by itself if the scene is left)
    function alive() { return n.isConnected; }
    function later(ms, fn) { setTimeout(function () { if (alive()) fn(); }, ms); }
    function countUp(col) {
      var num = col.querySelector('.num'), to = col._row.v, t0 = Date.now(), dur = 1400;
      (function tick() {
        if (!alive()) return;
        var p = Math.min(1, (Date.now() - t0) / dur);
        num.textContent = (Math.round(to * p * 100) / 100).toString();
        if (p < 1) requestAnimationFrame(tick); else num.textContent = String(to);
      })();
    }
    function reveal(col) {
      col.classList.add('show');
      countUp(col);
    }
    /** one firework: whistle up, then a big double-ring burst (sound and picture line up) */
    function firework(x, y, color, color2) {
      UI.sound.play('firework', { delay: 0.45 });
      later(450, function () {
        UI.fx.burst(x, y, color, 28, 2.4);
        setTimeout(function () { if (alive()) UI.fx.burst(x, y, color2, 18, 1.5); }, 130);
      });
    }
    var PAL = ['#ffd23f', '#ff5a5f', '#4cc9f0', '#80ed99', '#f72585', '#ffffff', '#ff9f1c'];
    function pal() { return PAL[Math.floor(Math.random() * PAL.length)]; }

    // ---- the timeline: a drum roll before each reveal, each one longer and louder than the last
    var t = 500;
    [{ rk: 3, roll: 1600, vol: 0.7, boom: 0.7, crash: 0.5 }, { rk: 2, roll: 2400, vol: 0.95, boom: 0.9, crash: 0.8 }].forEach(function (st) {
      var group = cols.filter(function (c) { return c._row.rank === st.rk; });
      if (!group.length) return;
      var at = t;
      later(at, function () { UI.sound.play('roll', { dur: st.roll / 1000, vol: st.vol }); });
      later(at + st.roll, function () {
        group.forEach(reveal);
        UI.sound.play('boom', { vol: st.boom });
        UI.sound.play('crash', { vol: st.crash });
        UI.fx.confetti(null, null, 50);
        UI.fx.burst(960, 560, group[0]._row.t.color, 16, 1.6);
      });
      t = at + st.roll + 1900;
    });

    // first place: the longest, loudest build-up, then silence-to-explosion
    var champs = cols.filter(function (c) { return c._row.rank === 1; });
    var ROLL1 = 3800;
    var VOLLEY = 14;   // how many fireworks in the closing volley (the music timing follows this automatically)
    later(t, function () { n.classList.add('hush'); UI.sound.play('roll', { dur: ROLL1 / 1000, vol: 1.3 }); });
    later(t + ROLL1, function () {
      n.classList.remove('hush'); n.classList.add('champ');
      champs.forEach(reveal);
      UI.sound.play('boom', { vol: 1.3 });
      UI.sound.play('crash', { vol: 1.3 });
      UI.sound.play('fanfare');
      UI.sound.play('reveal');
      UI.fx.flash('#fff6c8', 800);
      UI.fx.shake(16, 600);
      UI.fx.confetti(null, null, 280);
      setTimeout(function () { if (alive()) UI.sound.play('cheer'); }, 500);
      // fireworks: a big opening show (about 5 seconds), then it stops. Nothing keeps repeating.
      var when = 250, i;
      for (i = 0; i < 10; i++) {
        (function (w) {
          later(w, function () { firework(160 + Math.random() * 1600, 110 + Math.random() * 400, pal(), pal()); });
        })(when);
        when += i < 4 ? 220 : 300;                 // a quick opening salvo, then a steady pace
      }
      // grand finale volley: VOLLEY bursts spread across the whole screen, 90ms apart
      for (i = 0; i < VOLLEY; i++) {
        (function (k) {
          later(when + 300 + k * 90, function () {
            var x = 120 + (k + 0.5) / VOLLEY * 1680 + (Math.random() - 0.5) * 120;   // left to right, with a bit of jitter
            var y = 90 + Math.random() * 380;                                         // high in the sky, varied height
            firework(x, y, pal(), pal());
          });
        })(i);
      }
      // a few more confetti waves, then it goes quiet
      [1600, 3200].forEach(function (w) { later(w, function () { UI.fx.confetti(null, null, 110); }); });
      later(when + 600, function () { UI.sound.play('cheer'); UI.fx.confetti(null, null, 160); });
      // the music fades in when the last volley firework launches (its count is VOLLEY, set at the top of the timeline)
      var showEnd = when + (VOLLEY - 1) * 90;   // launch time of the last volley firework
      if (onShowEnd) later(showEnd, onShowEnd);
    });
    return n;
  };

  // ---------------------------------------------------------------- season
  S.season = function (teams, hay, roundsPlayed) {
    var n = el('div', 'season');
    n.appendChild(el('h2', 'outline', 'Hay scoreboard'));
    var max = Math.max.apply(null, hay.concat([1]));
    var tbl = el('div', 'stbl');
    var order = teams.map(function (t, i) { return { t: t, i: i, v: hay[i] || 0 }; }).sort(function (a, b) { return b.v - a.v; });
    order.forEach(function (o, k) {
      var r = el('div', 'srow');
      r.style.animationDelay = (k * 0.18) + 's';
      r.style.setProperty('--team', o.t.color);
      r.innerHTML = '<div class="tn outline"></div><div class="sbar"><i style="width:' + Math.max(4, Math.round(o.v / max * 100)) + '%"></i></div><div class="sv outline">' + o.v + ' hay</div>';
      r.querySelector('.tn').textContent = o.t.name;
      tbl.appendChild(r);
    });
    n.appendChild(tbl);
    n.appendChild(el('div', 'note', roundsPlayed + (roundsPlayed === 1 ? ' round' : ' rounds') + ' played'));
    UI.sound.play('pop');
    return S.show(n);
  };
})(FW.ui);

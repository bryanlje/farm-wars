/* Farm Wars UI. Depends on config.js (window.FARM_CONFIG) and engine.js (window.FarmWarsEngine). */
(function () {
  'use strict';

  var C = window.FARM_CONFIG;
  var E = window.FarmWarsEngine;
  var TYPES = E.TYPES;
  var STORE_KEY = 'farmwars.v1';
  var ORDERS = [
    ['sheep', 'cow', 'horse'], ['sheep', 'horse', 'cow'], ['cow', 'sheep', 'horse'],
    ['cow', 'horse', 'sheep'], ['horse', 'sheep', 'cow'], ['horse', 'cow', 'sheep']
  ];
  var STAT_LABEL = { str: 'Strength', def: 'Defence (HP)', spd: 'Speed' };

  // ---------- tiny DOM helper ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { append(el, k); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  function $(id) { return document.getElementById(id); }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function clamp(v, lo, hi, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }
  function emoji(t) { return C.animals[t].emoji; }
  function label(t) { return C.animals[t].label; }
  function labels() { var o = {}; TYPES.forEach(function (t) { o[t] = label(t); }); return o; }
  function pct(x) { return x === null || x === undefined ? '—' : Math.round(x * 100) + '%'; }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- state ----------
  function presetById(id) { return C.presets.filter(function (p) { return p.id === id; })[0]; }

  function defaultState() {
    var p = presetById(C.defaultPreset) || C.presets[0];
    return {
      presetId: p.id,
      stats: deepClone(p.stats),
      teamCount: C.defaultTeamCount,
      teams: deepClone(C.defaultTeams),
      scenarioId: C.scenarios[0].id,
      twistId: 'none',
      params: {},
      mult: 1,
      seed: 1,
      checkN: 6,
      checkRuns: 15
    };
  }

  function sanitize(s) {
    var d = defaultState();
    if (!s || typeof s !== 'object') return d;
    if (s.presetId === 'custom' || presetById(s.presetId)) d.presetId = s.presetId;
    if (s.stats) TYPES.forEach(function (t) {
      if (!s.stats[t]) return;
      ['str', 'def', 'spd'].forEach(function (k) { d.stats[t][k] = clamp(s.stats[t][k], 1, 99, d.stats[t][k]); });
    });
    d.teamCount = clamp(s.teamCount, 2, 4, d.teamCount);
    if (Array.isArray(s.teams)) s.teams.slice(0, 4).forEach(function (t, i) {
      if (!t || !d.teams[i]) return;
      if (typeof t.name === 'string') d.teams[i].name = t.name.slice(0, 24);
      TYPES.forEach(function (ty) { d.teams[i].counts[ty] = clamp(t.counts && t.counts[ty], 0, 99, d.teams[i].counts[ty]); });
      if (t.order === 'shuffle') d.teams[i].order = 'shuffle';
      else if (Array.isArray(t.order) && t.order.length === 3 && TYPES.every(function (ty) { return t.order.indexOf(ty) >= 0; })) d.teams[i].order = t.order;
    });
    if (C.scenarios.some(function (sc) { return sc.id === s.scenarioId; })) d.scenarioId = s.scenarioId;
    if (C.twists.some(function (tw) { return tw.id === s.twistId; })) d.twistId = s.twistId;
    if (s.params && typeof s.params === 'object') d.params = { stat: ['str', 'def', 'spd'].indexOf(s.params.stat) >= 0 ? s.params.stat : undefined, target: s.params.target != null ? clamp(s.params.target, 1, 9999, 30) : undefined };
    var m = parseFloat(s.mult); d.mult = isNaN(m) ? 1 : Math.max(0, Math.min(100, m));
    d.seed = clamp(s.seed, 0, 999999, 1);
    d.checkN = clamp(s.checkN, 2, 9, 6);
    d.checkRuns = clamp(s.checkRuns, 2, 60, 15);
    return d;
  }

  var state = (function () {
    try { var raw = window.localStorage.getItem(STORE_KEY); if (raw) return sanitize(JSON.parse(raw)); } catch (e) { /* storage unavailable */ }
    return defaultState();
  })();

  function save() { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  function currentScenario() {
    var sc = C.scenarios.filter(function (s) { return s.id === state.scenarioId; })[0] || C.scenarios[0];
    return sc;
  }
  function currentParams() {
    var sc = currentScenario(), p = {};
    if (sc.editable) sc.editable.forEach(function (k) { if (state.params[k] != null) p[k] = state.params[k]; });
    return p;
  }
  function currentTwist() {
    return C.twists.filter(function (t) { return t.id === state.twistId; })[0] || C.twists[0];
  }
  function twistForRun() { return currentScenario().engine === 'brawl' ? currentTwist() : null; }
  function visibleTeams() { return state.teams.slice(0, state.teamCount); }

  // ---------- 1. stats ----------
  function renderPresetSelect() {
    var sel = $('preset');
    clear(sel);
    C.presets.forEach(function (p) { sel.appendChild(h('option', { value: p.id }, p.name)); });
    sel.appendChild(h('option', { value: 'custom' }, 'Custom (edited)'));
    sel.value = state.presetId;
    updatePresetNote();
  }
  function updatePresetNote() {
    var p = presetById(state.presetId);
    $('preset-note').textContent = p ? p.note : 'Your own numbers. Run the balance check to see how they behave.';
  }

  function renderStats() {
    var box = $('stats');
    clear(box);
    var head = h('tr', null, h('th', null, 'Animal'));
    ['str', 'def', 'spd'].forEach(function (k) { head.appendChild(h('th', { class: 'num' }, STAT_LABEL[k])); });
    var table = h('table', null, h('thead', null, head));
    var body = h('tbody');
    TYPES.forEach(function (t) {
      var tr = h('tr', null, h('td', null, emoji(t) + ' ' + label(t)));
      ['str', 'def', 'spd'].forEach(function (k) {
        var inp = h('input', {
          type: 'number', min: 1, max: 99, value: state.stats[t][k], 'aria-label': label(t) + ' ' + STAT_LABEL[k],
          oninput: function (ev) {
            state.stats[t][k] = clamp(ev.target.value, 1, 99, state.stats[t][k]);
            state.presetId = 'custom';
            $('preset').value = 'custom';
            updatePresetNote();
            save();
            scheduleLiveCheck();
          }
        });
        tr.appendChild(h('td', { class: 'num' }, inp));
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    box.appendChild(table);
  }

  // live balance feedback while editing stats
  var liveTimer = null;
  function scheduleLiveCheck() {
    if (liveTimer) clearTimeout(liveTimer);
    liveTimer = setTimeout(runLiveCheck, 250);
  }
  function runLiveCheck() {
    var box = $('livecheck');
    clear(box);
    var rep = E.balanceReport(state.stats, 6, 8, 3);
    var cls = rep.level;
    var icon = cls === 'good' ? '✅' : (cls === 'ok' ? '⚠️' : '❌');
    var txt = rep.verdict + (rep.reasons.length ? ' ' + rep.reasons[0] : '');
    box.appendChild(h('div', { class: 'banner ' + cls, role: 'status' },
      h('b', null, icon + ' Quick check (6 animals): '), txt,
      h('div', { class: 'small muted' }, 'Pure Cow / Sheep / Horse armies win ' + rep.pure.map(function (p) { return pct(p.rate); }).join(' / ') +
        ', best mix ' + pct(rep.best.rate) + '. Full details in the balance checker below.')));
  }

  // ---------- 2. teams ----------
  function orderValue(order) { return Array.isArray(order) ? order.join(',') : 'shuffle'; }

  function renderTeams() {
    var sel = $('teamcount');
    if (!sel.options.length) [2, 3, 4].forEach(function (n) { sel.appendChild(h('option', { value: n }, n + ' teams')); });
    sel.value = state.teamCount;
    var box = $('teams');
    clear(box);
    visibleTeams().forEach(function (team, i) {
      var nameInp = h('input', {
        type: 'text', value: team.name, maxlength: 24, 'aria-label': 'Team ' + (i + 1) + ' name',
        oninput: function (ev) { team.name = ev.target.value.slice(0, 24); save(); }
      });
      var orderSel = h('select', {
        'aria-label': team.name + ' line order',
        onchange: function (ev) {
          team.order = ev.target.value === 'shuffle' ? 'shuffle' : ev.target.value.split(',');
          save();
        }
      });
      ORDERS.forEach(function (o) {
        orderSel.appendChild(h('option', { value: o.join(',') }, o.map(label).join(' → ')));
      });
      orderSel.appendChild(h('option', { value: 'shuffle' }, 'Shuffled (random, uses seed)'));
      orderSel.value = orderValue(team.order);

      var counts = h('div', { class: 'counts' });
      TYPES.forEach(function (t) {
        counts.appendChild(h('label', null, emoji(t) + ' ' + label(t),
          h('input', {
            type: 'number', min: 0, max: 99, value: team.counts[t], 'aria-label': team.name + ' ' + label(t) + ' count',
            oninput: function (ev) { team.counts[t] = clamp(ev.target.value, 0, 99, 0); save(); }
          })));
      });
      box.appendChild(h('div', { class: 'team t' + i },
        h('div', { class: 'row' }, nameInp),
        counts,
        h('div', { class: 'row small', style: 'margin-top:8px' }, h('label', null, 'Battle line order (front → back)'), orderSel)));
    });
  }

  // ---------- 3. scenario ----------
  function renderScenarioControls() {
    var sel = $('scenario');
    if (!sel.options.length) C.scenarios.forEach(function (s) { sel.appendChild(h('option', { value: s.id }, s.name)); });
    sel.value = state.scenarioId;
    var sc = currentScenario();
    $('blurb').textContent = sc.blurb;
    var box = $('params');
    clear(box);
    if (sc.editable && sc.editable.indexOf('stat') >= 0) {
      var cur = state.params.stat || sc.stat;
      var ss = h('select', { 'aria-label': 'Stat', onchange: function (ev) { state.params.stat = ev.target.value; save(); } });
      ['str', 'def', 'spd'].forEach(function (k) { ss.appendChild(h('option', { value: k }, E.STAT_NAME[k])); });
      ss.value = cur;
      box.appendChild(h('label', null, 'Stat ', ss));
    }
    if (sc.editable && sc.editable.indexOf('target') >= 0) {
      var tv = state.params.target != null ? state.params.target : sc.target;
      box.appendChild(h('label', null, 'Target ', h('input', {
        type: 'number', min: 1, value: tv,
        oninput: function (ev) { state.params.target = clamp(ev.target.value, 1, 9999, sc.target); save(); }
      })));
    }
    $('mult').value = state.mult;
    $('seed').value = state.seed;
    renderTwistRow();
  }

  var RISK_TEXT = { safe: 'safe', tilt: 'balanced tilt', strong: 'strong tilt', wild: 'one army dominates' };
  function renderTwistRow() {
    var row = $('twistrow');
    clear(row);
    var isBrawl = currentScenario().engine === 'brawl';
    row.hidden = !isBrawl;
    if (!isBrawl) return;
    var sel = h('select', { id: 'twist', 'aria-label': 'Round twist', onchange: function (ev) { state.twistId = ev.target.value; save(); renderTwistRow(); } });
    var groups = [];
    C.twists.forEach(function (t) {
      var g = groups.filter(function (x) { return x.name === t.group; })[0];
      if (!g) { g = { name: t.group, el: h('optgroup', { label: t.group }) }; groups.push(g); sel.appendChild(g.el); }
      g.el.appendChild(h('option', { value: t.id }, t.name));
    });
    sel.value = state.twistId;
    var tw = currentTwist();
    row.appendChild(h('div', { class: 'row' }, h('label', null, 'Round twist '), sel,
      tw.id === 'none' ? null : h('span', { class: 'risk ' + tw.risk }, RISK_TEXT[tw.risk] || tw.risk)));
    row.appendChild(h('p', { class: 'small muted', style: 'margin:0' }, tw.blurb));
  }

  // ---------- run + results ----------
  var viewerTimer = null;
  function stopViewer() { if (viewerTimer) { clearInterval(viewerTimer); viewerTimer = null; } }

  function run() {
    stopViewer();
    var sc = currentScenario();
    var teams = visibleTeams().map(function (t) {
      return { name: t.name || 'Team', counts: t.counts, order: t.order };
    });
    var res = E.resolveScenario(sc, teams, {
      stats: state.stats, hay: C.hay, mult: state.mult, seed: state.seed, labels: labels(), params: currentParams(),
      twist: twistForRun()
    });
    renderResults(res);
  }

  function teamClass(i) { return 't' + i + 'c'; }

  function renderResults(res) {
    var box = $('results');
    clear(box);
    var winners = res.entries.filter(function (e) { return e.rank === 1; });
    var allZero = res.entries.every(function (e) { return e.key.every(function (k) { return !k; }); });
    var title = allZero ? 'Nobody scored' : (winners.length === 1 ? '🏆 ' + winners[0].name + ' wins!' : '🤝 Tie for first: ' + winners.map(function (w) { return w.name; }).join(', '));
    box.appendChild(h('div', { class: 'winner' }, title));

    var head = h('tr', null, h('th', null, 'Rank'), h('th', null, 'Team'), h('th', null, 'Score'), h('th', null, 'Details'), h('th', { class: 'num' }, 'Hay'));
    var body = h('tbody');
    res.entries.forEach(function (e) {
      body.appendChild(h('tr', { class: e.rank === 1 ? 'rank1' : '' },
        h('td', null, e.rank), h('td', { class: teamClass(e.team) }, e.name), h('td', null, e.score), h('td', { class: 'small' }, e.detail),
        h('td', { class: 'num' }, e.hay)));
    });
    box.appendChild(h('table', null, h('thead', null, head), body));

    res.notes.forEach(function (n) { box.appendChild(h('p', { class: 'small muted', style: 'margin:8px 0 0' }, n)); });
    if (res.kind === 'brawl' && res.effectiveStats && JSON.stringify(res.effectiveStats) !== JSON.stringify(state.stats)) {
      box.appendChild(h('p', { class: 'small', style: 'margin:8px 0 0' }, h('b', null, "Today's stats (Strength/Defence/Speed): "),
        TYPES.map(function (t) { var e = res.effectiveStats[t]; return label(t) + ' ' + e.str + '/' + e.def + '/' + e.spd; }).join(' · ')));
    }

    if (res.kind === 'brawl') renderFights(box, res);
  }

  function renderFights(box, res) {
    box.appendChild(h('h3', null, 'Battles'));
    var list = h('div', { class: 'fightlist' });
    var viewerBox = h('div');
    var buttons = [];
    function select(i) {
      stopViewer();
      buttons.forEach(function (b, j) { b.className = j === i ? 'active' : ''; });
      clear(viewerBox);
      var f = res.fights[i];
      viewerBox.appendChild(makeViewer(f, res.names));
    }
    res.fights.forEach(function (f, i) {
      var r = f.result;
      var out = r.winner === null ? 'draw' : (res.names[r.winner === 0 ? f.a : f.b] + ' wins');
      var b = h('button', { onclick: function () { select(i); } }, res.names[f.a] + ' vs ' + res.names[f.b] + ': ' + out);
      buttons.push(b);
      list.appendChild(b);
    });
    box.appendChild(list);
    box.appendChild(viewerBox);
    if (res.fights.length) select(0);
  }

  // ---------- battle viewer ----------
  function makeViewer(fightEntry, names) {
    var frames = fightEntry.result.frames;
    var nameA = names[fightEntry.a], nameB = names[fightEntry.b];
    var idx = 0;
    var wrap = h('div', { class: 'viewer' });
    var laneA = h('div', { class: 'lane' }), laneB = h('div', { class: 'lane' });
    var msg = h('div', { class: 'msg', 'aria-live': 'polite' });
    var slider = h('input', { type: 'range', min: 0, max: frames.length - 1, value: 0, 'aria-label': 'Battle step',
      oninput: function (ev) { idx = parseInt(ev.target.value, 10); draw(); } });
    var counter = h('span', { class: 'small muted' });
    var playBtn = h('button', { onclick: togglePlay }, '▶ Play');

    function chip(a, isFront, hit) {
      var ratio = a.max ? a.hp / a.max : 0;
      var cls = ratio < 0.25 ? 'crit' : (ratio < 0.5 ? 'low' : '');
      return h('div', { class: 'chip' + (isFront ? ' front' : '') + (hit ? ' hit' : '') },
        h('div', { class: 'emoji' }, emoji(a.t)),
        h('div', { class: 'hpbar' }, h('i', { class: cls, style: 'width:' + Math.round(ratio * 100) + '%' })),
        h('small', null, a.hp + '/' + a.max));
    }
    function lane(el, teamIdx, name, list, startCount, hitSide, kind, side) {
      clear(el);
      el.appendChild(h('div', { class: 'lane-label ' + teamClass(teamIdx) }, name + ' (front on the left)'));
      var hit = kind === 'strike' && (hitSide === side || hitSide === 'both');
      list.forEach(function (a, i) { el.appendChild(chip(a, i === 0, hit && i === 0)); });
      var gone = startCount - list.length;
      if (gone > 0) el.appendChild(h('span', { class: 'out' }, gone + ' out'));
      if (!list.length) el.appendChild(h('span', { class: 'out' }, 'no animals left'));
    }
    var startA = frames[0].a.length, startB = frames[0].b.length;
    function draw() {
      var f = frames[idx];
      lane(laneA, fightEntry.a, nameA, f.a, startA, f.hit, f.kind, 'a');
      lane(laneB, fightEntry.b, nameB, f.b, startB, f.hit, f.kind, 'b');
      msg.textContent = f.msg;
      slider.value = idx;
      counter.textContent = 'Step ' + idx + ' / ' + (frames.length - 1);
    }
    function go(n) { idx = Math.max(0, Math.min(frames.length - 1, n)); draw(); }
    function togglePlay() {
      if (viewerTimer) { stopViewer(); playBtn.textContent = '▶ Play'; return; }
      if (idx >= frames.length - 1) idx = 0;
      playBtn.textContent = '⏸ Pause';
      viewerTimer = setInterval(function () {
        if (idx >= frames.length - 1) { stopViewer(); playBtn.textContent = '▶ Play'; return; }
        go(idx + 1);
      }, 800);
    }

    wrap.appendChild(laneA);
    wrap.appendChild(laneB);
    wrap.appendChild(msg);
    wrap.appendChild(h('div', { class: 'controls' },
      h('button', { onclick: function () { go(0); }, 'aria-label': 'First step' }, '⏮'),
      h('button', { onclick: function () { go(idx - 1); }, 'aria-label': 'Previous step' }, '◀'),
      playBtn,
      h('button', { onclick: function () { go(idx + 1); }, 'aria-label': 'Next step' }, '▶'),
      h('button', { onclick: function () { go(frames.length - 1); }, 'aria-label': 'Last step' }, '⏭'),
      slider, counter));
    draw();
    return wrap;
  }

  // ---------- balance checker ----------
  function compLabel(c) { return E.compName(c); }

  function renderBalance(rep, titleText) {
    var box = $('balance');
    clear(box);
    var cls = rep.level, icon = cls === 'good' ? '✅' : (cls === 'ok' ? '⚠️' : '❌');
    var banner = h('div', { class: 'banner ' + cls, role: 'status' }, h('b', null, icon + ' ' + rep.verdict));
    if (rep.reasons.length) banner.appendChild(h('ul', null, rep.reasons.map(function (r) { return h('li', null, r); })));
    box.appendChild(banner);

    // 1v1
    box.appendChild(h('h3', null, '1v1 (row vs column)'));
    var t1 = h('table', null, h('thead', null, h('tr', null, h('th', null, ''), TYPES.map(function (t) { return h('th', null, emoji(t) + ' ' + label(t)); }))));
    var tb = h('tbody');
    TYPES.forEach(function (a) {
      var tr = h('tr', null, h('td', null, h('b', null, emoji(a) + ' ' + label(a))));
      TYPES.forEach(function (b) {
        var d = rep.duels.filter(function (x) { return x.a === a && x.b === b; })[0];
        var txt = d.winner === 0 ? ('wins, ' + d.hpLeft + ' HP left, ' + d.strikes + ' strikes') : (d.winner === 1 ? 'loses' : 'both fall');
        tr.appendChild(h('td', { class: 'small ' + (d.winner === 0 ? 'good' : (d.winner === 1 ? 'bad' : 'muted')) }, a === b ? 'mirror: ' + txt : txt));
      });
      tb.appendChild(tr);
    });
    t1.appendChild(tb);
    box.appendChild(t1);

    // summary
    box.appendChild(h('h3', null, 'Armies of ' + rep.N + ' animals vs every other mix (' + rep.runs + ' fights per pairing)'));
    var sum = h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Army'), h('th', { class: 'num' }, 'Win rate'))),
      h('tbody', null,
        rep.pure.filter(function (p) { return p.rate !== null; }).map(function (p) { return h('tr', null, h('td', null, 'All ' + label(p.type) + 's'), h('td', { class: 'num' }, pct(p.rate))); }),
        rep.even.comp ? h('tr', null, h('td', null, 'Even mix (' + compLabel(rep.even.comp) + ')'), h('td', { class: 'num' }, pct(rep.even.rate))) : null,
        h('tr', null, h('td', null, 'Best: ' + compLabel(rep.best.comp)), h('td', { class: 'num' }, pct(rep.best.rate))),
        h('tr', null, h('td', null, 'Worst: ' + compLabel(rep.worst.comp)), h('td', { class: 'num' }, pct(rep.worst.rate)))));
    box.appendChild(sum);

    box.appendChild(h('p', { class: 'small muted', style: 'margin:8px 0 0' },
      'Average fight length: ' + rep.avgStrikes.toFixed(1) + ' strikes. ' +
      'Counter-picks: ' + rep.flips.map(function (f) {
        return label(f.underdog) + 's need ' + (f.need === null ? 'more than 40' : f.need) + ' to beat ' + f.vs + ' ' + label(f.winner) + 's';
      }).join('; ') + '.'));

    // top / bottom
    function list(items) {
      return h('table', null, h('tbody', null, items.map(function (c) {
        return h('tr', null, h('td', { class: 'small' }, compLabel(c.comp)),
          h('td', { class: 'num small' }, pct(c.rate)),
          h('td', null, h('span', { class: 'bar', style: 'width:' + Math.round(c.rate * 100) + 'px' })));
      })));
    }
    box.appendChild(h('div', { class: 'row', style: 'align-items:flex-start;gap:24px' },
      h('div', { style: 'flex:1;min-width:260px' }, h('h3', null, 'Strongest 6 mixes'), list(rep.comps.slice(0, 6))),
      h('div', { style: 'flex:1;min-width:260px' }, h('h3', null, 'Weakest 6 mixes'), list(rep.comps.slice(-6).reverse()))));
    if (titleText) box.insertBefore(h('h3', null, titleText), box.firstChild);
  }

  function runCheck() {
    state.checkN = clamp($('checkN').value, 2, 9, 6);
    state.checkRuns = clamp($('checkRuns').value, 2, 60, 15);
    save();
    var tw = twistForRun();
    var rep = E.balanceReport(state.stats, state.checkN, state.checkRuns, 11, tw);
    var p = presetById(state.presetId);
    renderBalance(rep, 'Current stats' + (p ? ' (' + p.name + ')' : ' (custom)') + (tw && tw.id !== 'none' ? ', twist: ' + tw.name : ''));
  }

  function runCompare() {
    state.checkN = clamp($('checkN').value, 2, 9, 6);
    state.checkRuns = clamp($('checkRuns').value, 2, 60, 15);
    save();
    var box = $('balance');
    clear(box);
    var head = h('tr', null, h('th', null, 'Preset'), h('th', null, 'Stats (S/D/Sp)'), h('th', null, 'Clean triangle?'),
      h('th', { class: 'num' }, 'Pure Cow'), h('th', { class: 'num' }, 'Pure Sheep'), h('th', { class: 'num' }, 'Pure Horse'),
      h('th', { class: 'num' }, 'Even mix'), h('th', null, 'Best army'), h('th', null, 'Verdict'));
    var body = h('tbody');
    var rows = C.presets.map(function (p) { return { name: p.name, stats: p.stats }; });
    rows.unshift({ name: 'Current (as edited)', stats: state.stats });
    rows.forEach(function (r) {
      var rep = E.balanceReport(r.stats, state.checkN, state.checkRuns, 11);
      var s = TYPES.map(function (t) { return r.stats[t].str + '/' + r.stats[t].def + '/' + r.stats[t].spd; }).join(' · ');
      var icon = rep.level === 'good' ? '✅ balanced' : (rep.level === 'ok' ? '⚠️ playable' : '❌ lopsided');
      body.appendChild(h('tr', null,
        h('td', null, r.name), h('td', { class: 'small' }, s), h('td', null, rep.cycle ? 'yes' : 'no'),
        rep.pure.map(function (p) { return h('td', { class: 'num' }, pct(p.rate)); }),
        h('td', { class: 'num' }, pct(rep.even.rate)),
        h('td', { class: 'small' }, compLabel(rep.best.comp) + ' (' + pct(rep.best.rate) + ')'),
        h('td', { class: rep.level }, icon)));
    });
    box.appendChild(h('h3', null, 'All presets, armies of ' + state.checkN + ' animals'));
    box.appendChild(h('div', { style: 'overflow-x:auto' }, h('table', null, h('thead', null, head), body)));
    box.appendChild(h('p', { class: 'small muted' }, 'Stats shown as Strength/Defence(HP)/Speed for Cow · Sheep · Horse. Win rates are against every other mix of the same size.'));
  }

  function runCompareTwists() {
    state.checkN = clamp($('checkN').value, 2, 9, 6);
    state.checkRuns = clamp($('checkRuns').value, 2, 60, 15);
    save();
    var box = $('balance');
    clear(box);
    var head = h('tr', null, h('th', null, 'Twist'), h('th', null, 'Kind'),
      h('th', { class: 'num' }, 'Pure Cow'), h('th', { class: 'num' }, 'Pure Sheep'), h('th', { class: 'num' }, 'Pure Horse'),
      h('th', { class: 'num' }, 'Even mix'), h('th', null, 'Best army'), h('th', { class: 'num' }, 'Strikes/fight'), h('th', null, 'Verdict'));
    var body = h('tbody');
    var lastGroup = null;
    C.twists.forEach(function (t) {
      if (t.scoring && !t.rules && !t.buff && !t.send && !t.bonus && !t.order) {
        // scoring-only twists do not change fights; show standard numbers
      }
      var rep = E.balanceReport(state.stats, state.checkN, state.checkRuns, 11, t);
      // twists are judged on how dominant the best army is, not on a perfect rock-paper-scissors
      var br = rep.best.rate;
      var tl = br <= 0.65 ? 'good' : (br <= 0.75 ? 'ok' : 'bad');
      var icon = tl === 'good' ? '✅ balanced' : (tl === 'ok' ? '⚠️ strong tilt' : '❌ one army dominates');
      if (t.group !== lastGroup) { body.appendChild(h('tr', null, h('td', { colspan: 9, class: 'muted small' }, h('b', null, t.group)))); lastGroup = t.group; }
      body.appendChild(h('tr', null, h('td', null, t.name), h('td', null, t.id === 'none' ? '' : h('span', { class: 'risk ' + t.risk }, RISK_TEXT[t.risk] || t.risk)),
        rep.pure.map(function (p) { return h('td', { class: 'num' }, pct(p.rate)); }),
        h('td', { class: 'num' }, pct(rep.even.rate)),
        h('td', { class: 'small' }, compLabel(rep.best.comp) + ' (' + pct(rep.best.rate) + ')'),
        h('td', { class: 'num' }, rep.avgStrikes.toFixed(1)),
        h('td', { class: 'small ' + tl }, icon)));
    });
    box.appendChild(h('h3', null, 'All round twists on the current stats, armies of ' + state.checkN + ' animals'));
    box.appendChild(h('div', { style: 'overflow-x:auto' }, h('table', null, h('thead', null, head), body)));
    box.appendChild(h('p', { class: 'small muted' }, 'Verdict: best army 65% or less = balanced, up to 75% = strong tilt, above that = one army dominates. A good twist keeps the best army under about 65% while shifting WHICH armies do well. "One army dominates" twists make everyone send the same thing. Send-rule twists (Pure / Mixed / Small Pen) only compare armies that obey the rule. Scoring twists (Body Count) do not change fights, so they show the standard numbers.'));
  }

  // ---------- wiring ----------
  function init() {
    renderPresetSelect();
    renderStats();
    renderTeams();
    renderScenarioControls();

    $('preset').addEventListener('change', function (ev) {
      var id = ev.target.value;
      if (id === 'custom') { state.presetId = 'custom'; updatePresetNote(); save(); return; }
      var p = presetById(id);
      if (!p) return;
      state.presetId = id;
      state.stats = deepClone(p.stats);
      updatePresetNote();
      renderStats();
      save();
      runLiveCheck();
    });
    $('teamcount').addEventListener('change', function (ev) { state.teamCount = clamp(ev.target.value, 2, 4, 3); save(); renderTeams(); });
    $('scenario').addEventListener('change', function (ev) { state.scenarioId = ev.target.value; state.params = {}; save(); renderScenarioControls(); });
    $('mult').addEventListener('input', function (ev) { var m = parseFloat(ev.target.value); state.mult = isNaN(m) ? 1 : Math.max(0, m); save(); });
    $('seed').addEventListener('input', function (ev) { state.seed = clamp(ev.target.value, 0, 999999, 1); save(); });
    $('run').addEventListener('click', run);
    $('check').addEventListener('click', runCheck);
    $('compare').addEventListener('click', runCompare);
    $('comparetwists').addEventListener('click', runCompareTwists);
    $('checkN').value = state.checkN;
    $('checkRuns').value = state.checkRuns;

    runLiveCheck();
    run();
  }

  init();
})();

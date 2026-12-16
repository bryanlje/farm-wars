/* ============================================================================
 * APP: the host's controls and the flow of a round.
 *
 *   home -> title -> lineups -> twist -> schedule -> battle (x each match) -> result -> standings -> season -> home
 *
 * Space / Enter = the big green button (next step).  Menu (M) = round, teams, settings.
 * ↻ Restart round = back to the title screen of the current round (keeps the lineups so you can fix them).
 *
 * WHEN ARE LINEUPS FINAL?  At "Reveal lineups". Before that you can build, change and unlock freely.
 * "Lock" only hides a team's lineup from the room; it is not final until the reveal.
 * Everything the game remembers (teams, lineups, hay) is kept in this browser (localStorage).
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function () {
  'use strict';
  var UI = FW.ui, D = FW.data, E = FW.engine, SC = UI.scenes;
  var KEY = 'farmwars.v3';
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, k) {
    if (k == null || k === false) return;
    if (Array.isArray(k)) { k.forEach(function (x) { add(e, x); }); return; }
    e.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
  }
  function clamp(v, lo, hi, fb) { var n = parseInt(v, 10); return isNaN(n) ? fb : Math.max(lo, Math.min(hi, n)); }

  // ------------------------------------------------------------------ state
  function validLine(arr) {
    return Array.isArray(arr) ? arr.filter(function (t) { return D.animals[t]; }).slice(0, 99) : null;
  }
  function counts(t) {
    var c = {};
    D.animalOrder.forEach(function (a) { c[a] = 0; });
    t.line.forEach(function (a) { if (c[a] != null) c[a]++; });
    return c;
  }

  function freshTeams() {
    // a fresh start has empty lineups: each team builds its own
    return D.teams.map(function (t) { return { name: t.name, color: t.color, emblem: t.emblem, line: [], locked: false }; });
  }
  function freshState() {
    return { teamCount: D.settings.teamCount, teams: freshTeams(), roundId: D.rounds[0].id, hay: [0, 0, 0, 0],
      roundsPlayed: 0, history: [], peek: false, pace: D.settings.pace, sound: D.settings.sound, musicVol: null, blur: false };
  }
  function load() {
    var s = freshState();
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return s;
      var r = JSON.parse(raw);
      s.teamCount = clamp(r.teamCount, 2, 4, s.teamCount);
      (r.teams || []).slice(0, 4).forEach(function (t, i) {
        if (!s.teams[i] || !t) return;
        if (typeof t.name === 'string') s.teams[i].name = t.name.slice(0, 24);
        var line = validLine(t.line);
        if (line) s.teams[i].line = line;
      });
      if (D.rounds.some(function (x) { return x.id === r.roundId; })) s.roundId = r.roundId;
      if (Array.isArray(r.hay)) s.hay = [0, 1, 2, 3].map(function (i) { return Number(r.hay[i]) || 0; });
      s.roundsPlayed = clamp(r.roundsPlayed, 0, 9999, 0);
      if (Array.isArray(r.history)) s.history = r.history.filter(function (x) { return x && Array.isArray(x.teams) && Array.isArray(x.matches) && Array.isArray(x.standings); }).slice(-999);
      s.peek = !!r.peek;
      if (typeof r.blur === 'boolean') s.blur = r.blur;
      if (typeof r.pace === 'number' && r.pace > 0) s.pace = r.pace;
      if (typeof r.sound === 'boolean') s.sound = r.sound;
      if (typeof r.musicVol === 'number' && r.musicVol >= 0 && r.musicVol <= 1) s.musicVol = r.musicVol;
    } catch (e) { /* storage unavailable: use defaults */ }
    return s;
  }
  var S = load();
  function save() { try { window.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  var phase = 'home', busy = false, result = null, matchIdx = 0, director = null;
  var committed = false, commitDeltas = null, token = 0, restartArmed = 0;

  function teams() { return S.teams.slice(0, S.teamCount); }
  function round() { return D.rounds.filter(function (r) { return r.id === S.roundId; })[0] || D.rounds[0]; }
  function canEditLineups() { return phase === 'home' || phase === 'title' || phase === 'season'; }

  // ------------------------------------------------------------------ small UI helpers
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var st = $('stage');
    st.style.transform = 'scale(' + s + ')';
    st.style.left = ((window.innerWidth - 1920 * s) / 2) + 'px';
    st.style.top = ((window.innerHeight - 1080 * s) / 2) + 'px';
  }

  // ------------------------------------------------------------------ host bar
  var PRIMARY = {
    home: 'Show round title ▶', title: 'Reveal lineups ▶', lineups: 'Reveal the twist ▶', twist: 'Match schedule ▶',
    schedule: 'Start match 1 ▶', battle: 'Fighting…', result: 'Next match ▶', standings: 'Hay scoreboard ▶', season: 'Next round ▶',
    finale: 'Back to Home ▶'
  };

  function renderBar() {
    var bar = $('hostbar');
    bar.innerHTML = '';
    var label = PRIMARY[phase];
    if (phase === 'lineups' && !hasTwist()) label = 'Match schedule ▶';   // no twist this round: skip the Twist screen
    if (phase === 'result') label = matchIdx < result.matches.length - 1 ? 'Next match (' + (matchIdx + 2) + ') ▶' : 'Round results ▶';
    var opts = D.settings.paceOptions;
    var cur = opts.filter(function (o) { return o.value === UI.time.speed; })[0];
    var spd = h('button', { class: 'speedbtn', title: 'Click to change the speed (or press 1-' + opts.length + ')', onclick: cycleSpeed }, '⏱ ' + (cur ? cur.label : UI.time.speed + '×'));
    var armed = restartArmed && Date.now() - restartArmed < 3500;
    bar.appendChild(h('button', { title: 'Menu (M)', onclick: toggleMenu }, '☰ Menu'));
    bar.appendChild(h('button', { title: 'Round history (H)', onclick: toggleHistory }, 'History'));
    bar.appendChild(h('button', { title: 'Base animal stats (A). Shows the stats before any twist', onclick: toggleStats }, 'Animal Stats'));
    // Back only exists on screens where it can ever work; battle controls only on their own screens
    if (phase === 'title' || phase === 'lineups' || phase === 'twist' || phase === 'schedule')
      bar.appendChild(h('button', { title: 'Back one screen (←). Not available once lineups are revealed', onclick: goBack, disabled: !canGoBack() }, '◀'));
    bar.appendChild(h('button', { class: 'primary', onclick: advance, disabled: busy || phase === 'battle' }, label));
    var extra = [];
    if (phase === 'battle') {
      extra.push(h('button', { title: 'Pause / resume (P)', class: UI.time.paused ? 'on' : '', onclick: togglePause }, UI.time.paused ? '▶ Resume' : '⏸ Pause'));
      extra.push(h('button', { title: 'Skip to the end of this fight (S)', onclick: skip }, '⏭ Skip'));
    }
    if (phase === 'result') extra.push(h('button', { title: 'Replay this match (R)', onclick: replay }, '↺ Replay'));
    if (phase !== 'home' && phase !== 'finale')
      extra.push(h('button', { class: armed ? 'danger' : '', title: 'Go back to the title screen of this round. Lineups are kept so you can fix them.', onclick: askRestart }, armed ? 'Really restart?' : '↻ Restart'));
    if (phase === 'home' || phase === 'title')
      extra.push(h('button', { class: 'endseason', title: 'End the season and show the final podium (asks first)', onclick: askEndSeason }, 'End Season'));
    if (extra.length) { bar.appendChild(h('span', { class: 'sep' })); extra.forEach(function (b) { bar.appendChild(b); }); }
    bar.appendChild(h('span', { class: 'sep' }));
    bar.appendChild(spd);
    bar.appendChild(h('span', { class: 'sep' }));
    bar.appendChild(h('button', { title: 'Mute / unmute ALL sound: effects and music (N)', onclick: toggleSound }, UI.sound.isEnabled() ? '🔊' : '🔇'));
    bar.appendChild(h('button', { title: 'Fullscreen (F)', onclick: toggleFullscreen }, '⛶'));
  }

  var hideTimer = null, hintTimer = null;
  /** hide the bar after ms, unless the mouse is on it or a menu / pop-up is open */
  function armHide(ms) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      var bar = $('hostbar');
      if (!$('menu').classList.contains('open') && !UI.builder.isOpen() && !bar.matches(':hover')) bar.classList.add('hide');
    }, ms);
  }
  function showBar(ms) { $('hostbar').classList.remove('hide'); armHide(ms || 3000); }
  function hideBar() { clearTimeout(hideTimer); $('hostbar').classList.add('hide'); }
  /** a small label at the bottom for keyboard actions while the bar is hidden */
  function hint(msg) {
    if (!$('hostbar').classList.contains('hide')) return;
    var k = $('keyhint'); k.textContent = msg; k.classList.add('show');
    clearTimeout(hintTimer); hintTimer = setTimeout(function () { k.classList.remove('show'); }, 1500);
  }

  function setSpeed(v) { UI.time.speed = v; S.pace = v; save(); renderBar(); }
  function cycleSpeed() {
    var opts = D.settings.paceOptions;
    var i = opts.findIndex(function (o) { return o.value === UI.time.speed; });
    var o = opts[(i + 1) % opts.length];
    setSpeed(o.value); hint('Speed: ' + o.label);
  }
  function toggleSound() { UI.sound.setEnabled(!UI.sound.isEnabled()); S.sound = UI.sound.isEnabled(); UI.music.setMuted(!S.sound); save(); renderBar(); UI.sound.play('pop'); }
  function togglePause() { if (phase !== 'battle') return; UI.setPaused(!UI.time.paused); renderBar(); hint(UI.time.paused ? '⏸ Paused (P to continue)' : '▶ Playing'); }
  function skip() { if (phase !== 'battle') return; UI.time.skip = true; UI.setPaused(false); renderBar(); hint('⏭ Skipping to the result…'); }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  }

  // ------------------------------------------------------------------ the flow
  function setPhase(p) {
    phase = p; renderBar();
    if (p === 'finale') UI.music.silence();     // no music while the reveal plays; it fades in near the end (see toFinale)
    else UI.music.setScreen(p, S.roundId);
    if (p === 'battle') hideBar(); else if (p === 'result') showBar();
    if ($('menu').classList.contains('open')) buildMenu();
  }

  async function advance() {
    if (busy) return;
    UI.sound.unlock(); UI.music.unlock();
    busy = true;
    try {
      switch (phase) {
        case 'home': toTitle(); break;
        case 'title': toLineups(); break;
        case 'lineups': if (hasTwist()) toTwist(); else toSchedule(); break;
        case 'twist': toSchedule(); break;
        case 'schedule': await startMatch(0); break;
        case 'result':
          if (matchIdx < result.matches.length - 1) await startMatch(matchIdx + 1);
          else toStandings();
          break;
        case 'standings': toSeason(); break;
        case 'season': toHome(true); break;
        case 'finale': toHome(false); break;
      }
    } finally { busy = false; renderBar(); }
  }

  function toHome(next) {
    UI.backdrop.setTheme($('stage'), 'meadow');
    UI.fx.clear();
    if (next) {
      var i = D.rounds.findIndex(function (r) { return r.id === S.roundId; });
      S.roundId = D.rounds[(i + 1) % D.rounds.length].id;
      // animals are used up each round, so every team starts the next round with an empty lineup
      S.teams.forEach(function (t) { t.locked = false; t.line = []; });
      save();
      // setTimeout(function () { toast('New round. Build your new lineup!'); }, 400);
    }
    result = null; director = null;
    SC.home();
    setPhase('home');
  }

  function toTitle() {
    committed = false; commitDeltas = null;
    UI.backdrop.setTheme($('stage'), round().theme);   // the round's look starts here (title card)
    UI.fx.clear();
    UI.sound.play('drum');
    SC.title(round(), teams(), openBuilder, S.roundsPlayed + 1);
    setPhase('title');
    // setTimeout(function () { if (phase === 'title') toast('Teams are choosing. Click a team card (or use the menu) to build its lineup.'); }, 900);
  }

  function toLineups() {
    var bad = teams().filter(function (t) { return t.line.length < 1; });
    if (bad.length) { toast(bad[0].name + ' has no animals yet. Click its card to build a lineup.'); return; }
    teams().forEach(function (t) { t.locked = true; });
    save();
    var seed = Math.floor(Math.random() * 1e9) + 1;
    result = E.playRound({
      animals: D.animals, effects: round().effects,
      teams: teams().map(function (t) { return { name: t.name, line: t.line }; }),
      seed: seed, hay: D.settings.hay
    });
    SC.lineups(result, teams(), round(), false);
    setPhase('lineups');
  }

  /** a round only has a Twist screen if it actually changes some stats (e.g. "Standard" has none) */
  function hasTwist() {
    var r = round();
    return !!(r && r.effects && r.effects.length);
  }

  /** Back is allowed only on screens that don't change the round's results:
   *  Title -> Home, Twist -> Lineups, Schedule -> Twist (or Lineups if the round has no twist).
   *  Lineups -> Title is NOT allowed: the reveal locks the lineups and rolls the battles, so going back
   *  and forward again would re-roll the round. */
  function canGoBack() {
    return !busy && (phase === 'title' || phase === 'twist' || phase === 'schedule');
  }
  function goBack() {
    if (phase === 'lineups') { toast('Lineups are final once revealed, so you can\'t go back past this screen.'); return; }
    if (!canGoBack()) return;
    if (phase === 'title') { toHome(false); return; }
    if (phase === 'schedule' && hasTwist()) { toTwist(); return; }
    // twist (or a schedule with no twist): back to the lineups, using the same result (no re-roll)
    SC.lineups(result, teams(), round(), false);
    setPhase('lineups');
  }

  function toTwist() {
    var r = round();
    UI.backdrop.setTheme($('stage'), r.theme);
    SC.twist(r, result.effective);
    setPhase('twist');
  }

  function toSchedule() {
    SC.schedule(result, teams());
    setPhase('schedule');
  }

  async function startMatch(i) {
    var my = token;
    matchIdx = i;
    setPhase('battle');
    var m = result.matches[i];
    var root = document.createElement('div');
    root.className = 'arena';
    SC.show(root);
    var base = {};
    D.animalOrder.forEach(function (t) { base[t] = { strength: D.animals[t].strength, defence: D.animals[t].defence, speed: D.animals[t].speed }; });
    director = new UI.Director(root, {
      teams: [teams()[m.a], teams()[m.b]], stats: result.effective.stats, base: base,
      roundTitle: round().title, matchLabel: 'Match ' + (i + 1) + ' of ' + result.matches.length
    });
    UI.time.skip = false;
    try { await director.play(m.result.events); } finally { UI.time.skip = false; UI.setPaused(false); }
    if (my !== token) return;          // the round was restarted while this battle was playing
    setPhase('result');
  }

  async function replay() {
    if (phase !== 'result' || busy) return;
    hint('↺ Replaying');
    busy = true;
    try { await startMatch(matchIdx); } finally { busy = false; renderBar(); }
  }

  function toStandings() {
    UI.fx.clear();
    SC.standings(result, teams(), round().title);
    setPhase('standings');
  }

  /** everything the history screen needs about the round just scored (copied, so later renames/edits don't change it) */
  function snapshot() {
    var r = round(), ts = teams();
    return {
      n: S.roundsPlayed, title: r.title, effects: (r.effects || []).map(effectText),
      teams: ts.map(function (t) { return { name: t.name, color: t.color, emblem: t.emblem, line: t.line.slice() }; }),
      matches: result.matches.map(function (m) { return { a: m.a, b: m.b, winner: m.result.winner, hpLeft: m.result.hpLeft, animalsLeft: m.result.animalsLeft }; }),
      standings: result.standings.map(function (x) { return { team: x.team, rank: x.rank, pts: x.pts, w: x.w, t: x.t, l: x.l, hay: x.hay }; })
    };
  }

  function toSeason() {
    UI.backdrop.setTheme($('stage'), 'meadow');   // the season total goes back to the default farm look
    if (!committed) {
      commitDeltas = [];
      result.standings.forEach(function (row) {
        S.hay[row.team] = Math.round(((S.hay[row.team] || 0) + row.hay) * 100) / 100;
        commitDeltas.push({ team: row.team, hay: row.hay });
      });
      S.roundsPlayed++;
      S.history.push(snapshot());
      committed = true;
      save();
    }
    UI.fx.clear();
    SC.season(teams(), S.hay.slice(0, S.teamCount), S.roundsPlayed);
    setPhase('season');
  }

  // ------------------------------------------------------------------ end of season
  function closeConfirm() { var c = $('confirm'); if (c) c.remove(); }
  /** a simple "are you sure?" card (no browser pop-ups on the projector) */
  function askEndSeason() {
    if (phase !== 'home' && phase !== 'title') return;
    if ($('confirm')) return;
    if (!S.roundsPlayed) { toast('No rounds have been scored yet, so there is no season to end.'); return; }
    var c = h('div', { id: 'confirm', onclick: function (e) { if (e.target === c) closeConfirm(); } },
      h('div', { class: 'ccard' },
        h('h2', null, 'End the season?'),
        h('p', null, 'This shows the final podium based on total hay'),
        h('p', null, '(' + S.roundsPlayed + (S.roundsPlayed === 1 ? ' round' : ' rounds') + ' played).'),
        h('div', { class: 'crow' },
          h('button', { onclick: closeConfirm }, 'Not yet'),
          h('button', { class: 'go', onclick: function () { closeConfirm(); toFinale(); } }, '🏆 Yes, end the season'))));
    document.body.appendChild(c);
  }
  function toFinale() {
    if (phase !== 'home' && phase !== 'title') return;
    UI.backdrop.setTheme($('stage'), 'meadow');
    UI.fx.clear();
    closeMenu();
    SC.finale(teams(), S.hay.slice(0, S.teamCount), S.roundsPlayed, function () {
      if (phase === 'finale') UI.music.setScreen('finale', S.roundId, { fadeIn: 1500 });   // quick fade-in as the fireworks finish
    });
    setPhase('finale');
    hideBar();
  }

  // ------------------------------------------------------------------ restart this round
  /** two clicks within 3.5 seconds: the first arms the button, the second does it (no pop-up dialogs on the projector) */
  function askRestart() {
    if (phase === 'home') { toast('Nothing to restart yet.'); return; }
    if (restartArmed && Date.now() - restartArmed < 3500) { restartArmed = 0; restartRound(); return; }
    restartArmed = Date.now();
    // toast('Click "Really restart?" to go back to the title of this round.');
    renderBar();
    if ($('menu').classList.contains('open')) buildMenu();
    setTimeout(function () { if (restartArmed && Date.now() - restartArmed >= 3500) { restartArmed = 0; renderBar(); if ($('menu').classList.contains('open')) buildMenu(); } }, 3600);
  }

  function restartRound() {
    token++;                                   // any battle still playing will stop
    if (director) director.abort();
    UI.time.skip = false; UI.setPaused(false);
    if (committed && commitDeltas) {           // undo hay if this round had already been scored
      commitDeltas.forEach(function (d) { S.hay[d.team] = Math.round(((S.hay[d.team] || 0) - d.hay) * 100) / 100; });
      S.roundsPlayed = Math.max(0, S.roundsPlayed - 1);
      S.history.pop();                         // the scored round is always the latest entry
    }
    committed = false; commitDeltas = null;
    teams().forEach(function (t) { t.locked = false; });   // unlock so lineups can be fixed
    save();
    result = null; director = null; busy = false;
    closeMenu();
    toTitle();
    toast('Round restarted.');
  }

  // ------------------------------------------------------------------ lineup builder
  function openBuilder(t) {
    if (!canEditLineups()) { toast('Lineups are final once revealed. Use Restart round to change them.'); return; }
    if (typeof t === 'number') t = teams()[t];
    closeMenu();
    UI.builder.setBlur(S.blur);
    UI.builder.open(t, {
      onChange: function () { save(); },
      onBlur: function (b) { S.blur = b; save(); },
      onDone: function () {
        save();
        if (phase === 'title') SC.updateStatus(teams());
        if ($('menu').classList.contains('open')) buildMenu();
        showBar();
      }
    });
  }

  // ------------------------------------------------------------------ menu
  function openMenu() { buildMenu(); $('menu').classList.add('open'); showBar(); clearTimeout(hideTimer); }
  function closeMenu() { $('menu').classList.remove('open'); showBar(); }
  function toggleMenu() { if ($('menu').classList.contains('open')) closeMenu(); else openMenu(); }

  // ------------------------------------------------------------------ animal stats overlay
  // Base stats only, straight from data/animals.js. The twist is never read here, so it can't leak.
  function statsOverlay() {
    var o = $('statsover');
    if (o) return o;
    o = document.createElement('div');
    o.id = 'statsover';
    o.className = 'statsover';
    o.innerHTML = '<h2>Animal stats</h2><div class="so-row"></div><div class="so-hint">Base stats, before any twist.</div>';
    var row = o.querySelector('.so-row');
    D.animalOrder.forEach(function (type) {
      var a = D.animals[type];
      var card = document.createElement('div');
      card.className = 'so-card';
      card.style.setProperty('--team', '#8b7a55');
      card.innerHTML = '<div class="sprite">' + UI.art.animal(type, '#888') + '</div><b>' + a.name + '</b>' +
        ['strength', 'defence', 'speed'].map(function (k) {
          return '<div class="so-stat s-' + k + '">' + UI.art.icon(k) + '<span class="lab">' + D.statNames[k] + '</span><span class="val">' + a[k] + '</span></div>';
        }).join('');
      row.appendChild(card);
    });
    o.addEventListener('click', function () { o.classList.remove('show'); });
    document.body.appendChild(o);
    return o;
  }
  function toggleHistory() {
    if (UI.history.isOpen()) { UI.history.close(); return; }
    if (UI.builder.isOpen()) return;
    closeMenu();
    UI.history.open(S.history);
  }
  function toggleStats() { statsOverlay().classList.toggle('show'); }

  function effectText(e) {
    var n = D.animals[e.animal] ? D.animals[e.animal].name : e.animal;
    return n + ' ' + e.stat + ' ' + (e.by > 0 ? '+' : '') + e.by;
  }

  function buildMenu() {
    var m = $('menu'), keepScroll = m.scrollTop;
    m.innerHTML = '';
    m.appendChild(h('button', { class: 'close', onclick: closeMenu }, '✕ Close'));
    m.appendChild(h('h2', null, 'Host menu'));
    // m.appendChild(h('div', { class: 'small' }, 'Teams can see this panel if your screen is mirrored. Close it (Esc) before the reveal.'));

    // --- round
    m.appendChild(h('h3', null, 'Round'));
    var sel = h('select', { onchange: function (e) { S.roundId = e.target.value; save(); buildMenu(); if (phase === 'title') { UI.backdrop.setTheme($('stage'), round().theme); SC.title(round(), teams(), openBuilder, S.roundsPlayed + 1); } } });
    D.rounds.forEach(function (r, i) { sel.appendChild(h('option', { value: r.id }, (i + 1) + '. ' + r.title)); });
    sel.value = S.roundId;
    sel.disabled = !(phase === 'home' || phase === 'title');
    m.appendChild(sel);
    m.appendChild(h('label', { style: 'margin-top:8px;display:flex;gap:8px;align-items:center' },
      h('input', { type: 'checkbox', checked: S.peek ? true : null, onchange: function (e) { S.peek = e.target.checked; save(); buildMenu(); } }),
      'Show the secret twist effects here'));
    if (S.peek) m.appendChild(h('div', { class: 'effects' }, h('b', null, 'Secret: '), round().effects.length ? round().effects.map(effectText).join(', ') : 'no changes'));

    // --- audio
    m.appendChild(h('h3', null, 'Audio'));
    var vlabel = h('span', null, Math.round(UI.music.volume() * 100) + '%');
    m.appendChild(h('label', { style: 'display:flex;gap:10px;align-items:center' },
      '🎵 Music volume',
      h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(UI.music.volume() * 100), style: 'flex:1',
        oninput: function (e) { var v = e.target.value / 100; UI.music.setVolume(v); S.musicVol = v; vlabel.textContent = e.target.value + '%'; },
        onchange: function () { save(); } }),
      vlabel));

    // --- teams
    m.appendChild(h('h3', null, 'Teams and lineups'));
    var cnt = h('select', { onchange: function (e) { S.teamCount = clamp(e.target.value, 2, 4, 3); save(); buildMenu(); if (phase === 'title') SC.updateStatus(teams()); } });
    [2, 3, 4].forEach(function (n) { cnt.appendChild(h('option', { value: n }, n + ' teams')); });
    cnt.value = S.teamCount;
    cnt.disabled = !(phase === 'home' || phase === 'title' || phase === 'season');
    m.appendChild(cnt);
    var editable = canEditLineups();
    m.appendChild(h('div', { class: 'small', style: 'margin:6px 0 10px' }, editable
      // ? 'Each team builds its lineup in a pop-up (click its card on screen, or use the button below). Locking only hides it from the room; lineups become final when you press Reveal lineups.'
      // : 'Lineups are final: they were revealed. Use ↻ Restart round to go back and change them.'));
      ? 'Click a card on screen or use buttons below to build your lineups.'
      : 'Lineups are final: they were revealed. Use ↻ Restart round to go back and change them.'));

    teams().forEach(function (t) {
      var c = counts(t);
      var box = h('div', { class: 'team' + (t.locked ? ' locked' : '') });
      box.style.setProperty('--team', t.color);
      box.appendChild(h('label', null, 'Team name'));
      box.appendChild(h('input', { type: 'text', value: t.name, maxlength: 24, oninput: function (e) { t.name = e.target.value.slice(0, 24); save(); } }));
      box.appendChild(h('div', { class: 'lsum' }, t.locked ? '🔒 Locked in (hidden)' :
        (t.line.length ? t.line.length + ' animals: ' + D.animalOrder.map(function (a) { return D.animals[a].emoji + ' ' + c[a]; }).join('  ') : 'No lineup yet')));
      box.appendChild(h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'sm primaryb', disabled: !editable, onclick: function () { openBuilder(t); } }, t.line.length ? 'Edit lineup…' : 'Build lineup…'),
        h('button', { class: 'sm', disabled: !editable, onclick: function () {
          if (!t.locked && t.line.length < 1) { toast(t.name + ' needs at least 1 animal'); return; }
          t.locked = !t.locked; save(); buildMenu(); if (phase === 'title') SC.updateStatus(teams()); UI.sound.play('pop');
        } }, t.locked ? 'Unlock' : 'Lock'),
        h('button', { class: 'sm ghost', disabled: !editable, onclick: function () { t.line = []; t.locked = false; save(); buildMenu(); if (phase === 'title') SC.updateStatus(teams()); } }, 'Clear')));
      m.appendChild(box);
    });

    // --- season
    m.appendChild(h('h3', null, 'Season'));
    var tbl = h('table', null, h('tr', null, h('th', null, 'Team'), h('th', null, 'Hay')));
    teams().forEach(function (t, i) { tbl.appendChild(h('tr', null, h('td', null, t.name), h('td', null, String(S.hay[i] || 0)))); });
    m.appendChild(tbl);
    m.appendChild(h('div', { class: 'small', style: 'margin:6px 0' }, S.roundsPlayed + ' round(s) played'));
    m.appendChild(h('div', { class: 'row' },
      h('button', { class: 'sm', disabled: !S.history.length, onclick: toggleHistory }, 'Round history' + (S.history.length ? ' · ' + S.history.length : '')),
      h('button', { class: 'sm', onclick: function () {
        if (!window.confirm('Reset hay, rounds played and round history?')) return;
        S.hay = [0, 0, 0, 0]; S.roundsPlayed = 0; S.history = []; save(); buildMenu();
      } }, 'Reset season')));

    // --- export
    m.appendChild(h('h3', null, 'Export season'));
    m.appendChild(h('div', { class: 'row' },
      h('button', { class: 'sm', disabled: !S.history.length, onclick: function () { UI.exporter.pdf(S.history); } }, 'Download PDF'),
      h('button', { class: 'sm', disabled: !S.history.length, onclick: function () { UI.exporter.xlsx(S.history); } }, 'Download Excel')));
    m.appendChild(h('div', { class: 'small', style: 'margin-top:6px' }, 'Only scored rounds are included.'));

    // --- controls
    m.appendChild(h('h3', null, 'This round'));
    var armed = restartArmed && Date.now() - restartArmed < 3500;
    m.appendChild(h('div', { class: 'row' },
      h('button', { class: 'sm' + (armed ? ' danger' : ''), disabled: phase === 'home', onclick: askRestart }, armed ? 'Really restart?' : '↻ Restart this round'),
      h('button', { class: 'sm', onclick: function () { closeMenu(); if (!busy && phase !== 'battle') toHome(false); }, disabled: busy || phase === 'battle' }, 'Back to home')));
    m.appendChild(h('div', { class: 'small', style: 'margin-top:6px' }, 'Restart goes back to the title screen of this round and keeps the lineups so you can fix them. If the round was already scored, its hay is taken back.'));
    m.appendChild(h('h3', null, 'Reset'));
    m.appendChild(h('button', { class: 'sm', onclick: function () { if (window.confirm('Forget all saved teams, lineups and hay?')) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.reload(); } } }, 'Reset everything'));
    m.appendChild(h('h3', null, 'Shortcuts'));
    m.appendChild(h('div', { class: 'small' }, 'Space / Enter: next step · P: pause · S: skip fight · R: replay match · 1-5: speed · M: menu · A: animal stats · H: round history · F: fullscreen · B: show/hide the control bar (in a battle it shows when the mouse goes to the bottom edge)'));
    m.appendChild(h('div', { class: 'small', style: 'margin-top:8px' }, 'Stats, rounds and timing are edited in the data/ folder (see README.md).'));
    m.scrollTop = keepScroll;
  }

  // ------------------------------------------------------------------ keyboard + init
  function onKey(e) {
    UI.sound.unlock(); UI.music.unlock();    // any key press counts as the "first interaction" browsers require before audio
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'select' || tag === 'textarea';
    if (e.key === 'Escape') { if ($('confirm')) closeConfirm(); else if (UI.history.isOpen()) UI.history.close(); else if (UI.builder.isOpen()) UI.builder.close(false); else closeMenu(); return; }
    if (typing || UI.builder.isOpen() || $('confirm')) return;
    if (UI.history.isOpen()) {                 // while the history is open it owns the keyboard (Space must not advance the show)
      var hk = e.key.toLowerCase();
      if (hk === 'h') UI.history.close();
      else if (hk === 'arrowleft') { e.preventDefault(); UI.history.step(-1); }
      else if (hk === 'arrowright') { e.preventDefault(); UI.history.step(1); }
      else if (hk === ' ' || hk === 'enter') e.preventDefault();
      return;
    }
    // if (phase !== 'battle') showBar();   // during a battle the bar stays out of the way
    var k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter' || k === 'arrowright') { e.preventDefault(); advance(); }
    else if (k === 'p') togglePause();
    else if (k === 'n') { toggleSound(); hint(S.sound ? '🔊 Sound on' : '🔇 All sound muted'); }
    else if (k === 's') skip();
    else if (k === 'r') replay();
    else if (k === 'm') toggleMenu();
    else if (k === 'a') toggleStats();
    else if (k === 'arrowleft') { e.preventDefault(); goBack(); }
    else if (k === 'f') toggleFullscreen();
    else if (k === 'h') toggleHistory();
    else if (k === 'b') { var b = $('hostbar'); if (b.classList.contains('hide')) showBar(6000); else { hideBar(); hint('Control bar hidden (B or mouse to the bottom edge)'); } }
    else if (k >= '1' && k <= '9') { var o = D.settings.paceOptions[parseInt(k, 10) - 1]; if (o) { setSpeed(o.value); hint('Speed: ' + o.label); } }
  }

  function init() {
    UI.backdrop.init($('backdrop'));
    UI.fx.init($('fxlayer'), $('weather'), $('scene'));
    UI.time.speed = S.pace;
    UI.sound.setEnabled(S.sound);
    UI.music.setMuted(!S.sound);
    if (S.musicVol != null) UI.music.setVolume(S.musicVol);
    UI.music.setEnabled((D.music || {}).enabled !== false);   // data/music.js master switch
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousemove', function (e) {
      // NEW (test): the bar only appears at the bottom edge, and tucks away quickly, in every phase
      var bar = $('hostbar'), nearBottom = e.clientY >= window.innerHeight - 110, onBar = bar.matches(':hover');
      if (nearBottom || onBar) showBar(2200);
      else if (!bar.classList.contains('hide')) armHide(350);
      // ORIGINAL (battle-only edge behaviour; outside battles the bar appeared on any mouse move):
      // var bar = $('hostbar'), nearBottom = e.clientY >= window.innerHeight - 110, onBar = bar.matches(':hover');
      // if (phase === 'battle') {
      //   // during a battle the bar only appears at the bottom edge, and tucks away again quickly
      //   if (nearBottom || onBar) showBar(2200);
      //   else if (!bar.classList.contains('hide')) armHide(350);
      //   return;
      // }
      // showBar();
    });
    // NEW (test): leaving the bar hides it quickly in every phase
    $('hostbar').addEventListener('mouseleave', function () { armHide(350); });
    // ORIGINAL:
    // $('hostbar').addEventListener('mouseleave', function () { if (phase === 'battle') armHide(500); else showBar(1500); });
    // after clicking a bar button, drop focus so Space always means "next step"
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#hostbar')) setTimeout(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }, 0);
    });
    window.addEventListener('pointerdown', function () { UI.sound.unlock(); UI.music.unlock(); }, { once: true });
    // click outside the menu to close it. Uses pointerdown (fires before the click re-renders the menu) and skips
    // the menu itself, the control bar (its Menu button toggles), and the lineup pop-up.
    window.addEventListener('pointerdown', function (e) {
      if (!$('menu').classList.contains('open') || UI.builder.isOpen()) return;
      if (e.target.closest && e.target.closest('#menu, #hostbar')) return;
      closeMenu();
    });
    UI.backdrop.setTheme($('stage'), 'meadow');
    SC.home();
    renderBar();
    showBar();
  }

  FW.app = { advance: advance, state: function () { return S; }, phase: function () { return phase; }, openMenu: openMenu, result: function () { return result; },
    restart: restartRound, askRestart: askRestart, openBuilder: openBuilder };
  document.addEventListener('DOMContentLoaded', init);
})();

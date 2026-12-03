/* ============================================================================
 * DIRECTOR: plays one battle on the big screen.
 * It takes the list of events from the engine ("face-off", "strike", "fall"...) and turns each
 * one into animation. It never decides who wins; the engine already did.
 *
 *   var d = new FW.ui.Director(rootElement, cfg);
 *   await d.play(events);
 *
 * cfg = { teams:[{name,color,emblem},{...}], stats (with the round's effects), base (without),
 *         matchLabel:'Match 1 of 3' }
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';

  // ---- stage geometry (1920 x 1080) ----
  var FRONT = { a: { x: 760, y: 955 }, b: { x: 1160, y: 955 } };   // where the two fighting animals stand (feet)
  var LUNGE = 150;                                                   // how far an attacker travels to reach its target
  var WORDS = ['BONK!', 'BOP!', 'WHAM!', 'THUD!', 'BAM!', 'OOF!'];

  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function tf(x, y, r, sx, sy) {
    return 'translate(' + (x || 0) + 'px,' + (y || 0) + 'px) rotate(' + (r || 0) + 'deg) scale(' + (sx == null ? 1 : sx) + ',' + (sy == null ? 1 : sy) + ')';
  }
  function slot(side, idx, n) {
    var f = FRONT[side];
    if (idx === 0) return { x: f.x, y: f.y };
    var dir = side === 'a' ? -1 : 1;
    var q = idx - 1, cols = Math.max(1, Math.ceil((n - 1) / 2));
    var col = Math.floor(q / 2), row = q % 2;
    var gap = Math.min(100, 330 / Math.max(1, cols - 1));
    var x = f.x + dir * (310 + col * gap + (row ? gap / 2 : 0));
    return { x: x, y: row === 0 ? 850 : 995 };
  }

  /** attack animation keyframes by move style. dir = +1 moving right, -1 moving left */
  function moveFrames(kind, dir, dx) {
    var S = tf(0, 0, 0, 1, 1);
    if (kind === 'gallop') {
      var up = tf(-dir * 18, -26, -dir * 14, 1, 1);
      return {
        wind: [S, up],
        dash: [up, tf(dx * 0.45, -34, dir * 2, 1, 1), tf(dx * 0.8, -6, dir * 6, 1, 1), tf(dx, 0, dir * 10, 1, 1)],
        back: [tf(dx, 0, dir * 10, 1, 1), tf(dx * 0.5, -22, 0, 1, 1), S]
      };
    }
    if (kind === 'roll') {
      var sq = tf(-dir * 14, 0, -dir * 12, 1.12, 0.84);
      return {
        wind: [S, sq],
        dash: [sq, tf(dx * 0.5, -12, dir * 180, 1, 1), tf(dx, 0, dir * 360, 1, 1)],
        back: [tf(dx, 0, dir * 360, 1, 1), tf(dx * 0.5, -12, dir * 180, 1, 1), S]
      };
    }
    // headbutt
    var lean = tf(-dir * 30, 0, -dir * 7, 1.04, 0.94), hit = tf(dx, 0, dir * 8, 1.05, 0.98);
    return { wind: [S, lean], dash: [lean, hit], back: [hit, tf(dx * 0.5, -14, 0, 1, 1), S] };
  }

  function Director(root, cfg) {
    this.root = root;
    this.cfg = cfg;
    this.units = {};
    this.lines = { a: [], b: [] };
    this.benchCount = { a: 0, b: 0 };
    this.firstFaceoff = true;
    this.aborted = false;
  }

  Director.prototype.T = function () { return UI.data(); };

  // ------------------------------------------------------------------ build
  Director.prototype.banner = function (i) {
    var t = this.cfg.teams[i], b = el('div', 'tbanner side-' + (i === 0 ? 'a' : 'b'));
    b.style.setProperty('--team', t.color);
    b.innerHTML = '<span class="emb">' + t.emblem + '</span><span class="tinfo"><span class="tname"></span><span class="tleft"></span></span>';
    b.querySelector('.tname').textContent = t.name;
    return b;
  };

  Director.prototype.updateCounts = function () {
    var self = this;
    [0, 1].forEach(function (i) {
      var side = i === 0 ? 'a' : 'b', n = self.lines[side].length;
      var c = self.hud.querySelector('.side-' + side + ' .tleft');
      if (c) c.textContent = n + (n === 1 ? ' animal left' : ' animals left');
    });
  };

  Director.prototype.build = function (start) {
    var self = this, root = this.root;
    root.innerHTML = '';
    this.cam = el('div', 'camera');
    this.hud = el('div', 'hud');
    this.hud.appendChild(this.banner(0));
    var mid = el('div', 'hudmid', '<div class="round"></div><div class="match"></div>');
    var rt = this.cfg.roundTitle || '';
    mid.querySelector('.round').textContent = rt;
    mid.querySelector('.round').style.fontSize = Math.max(34, Math.min(58, Math.floor(620 / (Math.max(1, rt.length) * 0.66)))) + 'px';
    mid.querySelector('.match').textContent = this.cfg.matchLabel || '';
    this.hud.appendChild(mid);
    this.hud.appendChild(this.banner(1));
    this.speedpanel = el('div', 'speedpanel');
    this.unitsEl = el('div', 'units');
    this.benchA = el('div', 'bench side-a'); this.benchB = el('div', 'bench side-b');
    this.caption = el('div', 'caption off');
    this.resultEl = el('div', 'result');
    this.cam.appendChild(this.unitsEl);
    root.appendChild(this.cam);
    root.appendChild(this.hud);
    root.appendChild(this.speedpanel);
    root.appendChild(this.benchA); root.appendChild(this.benchB);
    root.appendChild(this.caption);
    root.appendChild(this.resultEl);

    start.a.forEach(function (u) { self.units[u.id] = self.makeUnit(u, 0); self.lines.a.push(u.id); });
    start.b.forEach(function (u) { self.units[u.id] = self.makeUnit(u, 1); self.lines.b.push(u.id); });
    this.updateCounts();
  };

  Director.prototype.makeUnit = function (u, sideIdx) {
    var cfg = this.cfg, side = sideIdx === 0 ? 'a' : 'b', team = cfg.teams[sideIdx];
    var st = cfg.stats[u.type], base = cfg.base[u.type];
    function stat(k, cls, icon) {
      var v = st[k], b = base[k], cmp = v > b ? ' up' : (v < b ? ' down' : '');
      return '<span class="stat ' + cls + cmp + '">' + UI.art.icon(icon) + '<b>' + v + '</b>' + (cmp ? '<i class="delta">' + (v > b ? '▲' : '▼') + '</i>' : '') + '</span>';
    }
    var e = el('div', 'unit side-' + side + ' queue');
    e.style.setProperty('--team', team.color);
    e.dataset.id = u.id;
    e.innerHTML =
      '<div class="inner">' +
      '<div class="role"></div>' +
      '<div class="name">' + FW.data.animals[u.type].name + '</div>' +
      '<div class="card">' + stat('strength', 's-str', 'strength') + stat('defence', 's-def', 'defence') + stat('speed', 's-spd', 'speed') + '</div>' +
      '<div class="hpwrap"><div class="ghost"></div><div class="bar"></div><span class="hptxt"></span></div>' +
      '<div class="sprite side-' + side + '">' + UI.art.animal(u.type, team.color) + '</div>' +
      '</div><div class="stars"></div>';
    var sprite = e.querySelector('.sprite');
    sprite.style.setProperty('--idle', (-Math.random() * 3).toFixed(2) + 's');
    var unit = {
      id: u.id, type: u.type, side: side, sideIdx: sideIdx, el: e, sprite: sprite, hp: u.hp, max: u.max,
      bar: e.querySelector('.bar'), ghost: e.querySelector('.ghost'), hptxt: e.querySelector('.hptxt'),
      move: (FW.data.animals[u.type] || {}).move
    };
    this.unitsEl.appendChild(e);
    this.setHp(unit, u.hp, true);
    // start off-screen so they march in
    e.style.left = (side === 'a' ? -260 : 2180) + 'px';
    e.style.top = slot(side, 1, 3).y + 'px';
    return unit;
  };

  Director.prototype.setHp = function (u, hp, instant) {
    u.hp = hp;
    var r = Math.max(0, hp) / u.max;
    u.bar.style.width = (r * 100) + '%';
    u.ghost.style.width = (r * 100) + '%';
    u.hptxt.textContent = Math.max(0, hp) + ' / ' + u.max;
    u.el.classList.toggle('low', r <= 0.5 && r > 0.25);
    u.el.classList.toggle('crit', r <= 0.25);
  };

  Director.prototype.place = function () {
    var self = this;
    ['a', 'b'].forEach(function (side) {
      var line = self.lines[side], n = line.length;
      line.forEach(function (id, i) {
        var u = self.units[id], p = slot(side, i, n);
        u.el.style.left = p.x + 'px';
        u.el.style.top = p.y + 'px';
        u.el.style.zIndex = i === 0 ? 20 : 10 - Math.min(9, i);
        u.el.classList.toggle('front', i === 0);
        u.el.classList.toggle('queue', i !== 0);
      });
    });
  };

  /** at slow speeds (Explain / Relaxed) the Director also explains WHY things happen */
  Director.prototype.explaining = function () { return !UI.time.skip && UI.time.speed <= 0.7; };

  Director.prototype.setRole = function (u, text, cls) {
    var r = u.el.querySelector('.role');
    if (r) { r.textContent = text; r.className = 'role show ' + cls; }
  };
  Director.prototype.clearRole = function (u) { var r = u.el.querySelector('.role'); if (r) r.className = 'role'; };
  Director.prototype.pulse = function (u, sel) {
    var c = u.el.querySelector(sel);
    if (!c) return;
    c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
    setTimeout(function () { c.classList.remove('pulse'); }, UI.T(1700));
  };
  /** shows "8 - 4 = 4" on the HP bar for a moment */
  Director.prototype.showMath = function (u, before, dmg, after) {
    var self = this;
    u.hptxt.textContent = before + ' − ' + dmg + (before - dmg < 0 ? ' → 0' : ' = ' + after);
    u.hptxt.classList.add('math');
    setTimeout(function () { u.hptxt.classList.remove('math'); u.hptxt.textContent = Math.max(0, u.hp) + ' / ' + u.max; }, UI.T(1900));
  };

  /** hide the caption: used while a bigger banner or panel is already saying the same thing */
  Director.prototype.hush = function () {
    UI.clearAnim(this.caption);
    this.caption.classList.add('off');
  };

  Director.prototype.say = function (text) {
    this.caption.classList.remove('off');
    this.caption.textContent = text;
    UI.anim(this.caption, [{ transform: 'translateX(-50%) scale(.92)', opacity: 0.3 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }], 220, 'ease-out');
  };

  Director.prototype.unitPos = function (u) {
    var line = this.lines[u.side], i = Math.max(0, line.indexOf(u.id));
    return slot(u.side, i, line.length);
  };

  Director.prototype.name = function (u) {
    return this.cfg.teams[u.sideIdx].name + "'s " + FW.data.animals[u.type].name;
  };

  // ------------------------------------------------------------------ play
  Director.prototype.play = async function (events) {
    for (var i = 0; i < events.length; i++) {
      if (this.aborted) return;
      await UI.gate();
      this.root.style.setProperty('--ts', UI.time.skip ? 0 : (1 / UI.time.speed));
      this.root.classList.toggle('skipping', UI.time.skip);
      // animals that drop in the same moment (e.g. two sheep killing each other in one clash) fall together
      if (events[i].t === 'fall') {
        var batch = [events[i]];
        while (i + 1 < events.length && events[i + 1].t === 'fall') batch.push(events[++i]);
        await Promise.all(batch.map(this.handle.bind(this)));
      } else {
        await this.handle(events[i]);
      }
    }
  };

  Director.prototype.handle = function (ev) {
    switch (ev.t) {
      case 'start': return this.onStart(ev);
      case 'faceoff': return this.onFaceoff(ev);
      case 'strike': return this.onStrike(ev);
      case 'clash': return this.onClash(ev);
      case 'fall': return this.onFall(ev);
      case 'end': return this.onEnd(ev);
    }
    return Promise.resolve();
  };

  Director.prototype.onStart = async function (ev) {
    this.build(ev);
    var self = this;
    // lines march in with a little stagger
    ['a', 'b'].forEach(function (side) {
      self.lines[side].forEach(function (id, i) { self.units[id].el.style.transitionDelay = (i * 70 * (UI.time.skip ? 0 : 1 / UI.time.speed)) + 'ms'; });
    });
    this.root.classList.add('entering');
    this.place();
    UI.sound.play('step');
    var title = el('div', 'matchbanner', '<div class="mb-a"></div><div class="mb-vs">VS</div><div class="mb-b"></div>');
    title.querySelector('.mb-a').textContent = this.cfg.teams[0].name;
    title.querySelector('.mb-b').textContent = this.cfg.teams[1].name;
    title.querySelector('.mb-a').style.color = this.cfg.teams[0].color;
    title.querySelector('.mb-b').style.color = this.cfg.teams[1].color;
    this.root.appendChild(title);
    this.hush();
    UI.sound.play('drum');
    var self2 = this;
    UI.anim(title, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.08)', opacity: 1, offset: .25 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }], UI.data().timing.banner + 400, 'ease-out')
      .then(function () { if (title.parentNode) title.parentNode.removeChild(title); });
    await UI.wait(UI.data().timing.banner + 300);
    this.root.classList.remove('entering');
    ['a', 'b'].forEach(function (side) { self2.lines[side].forEach(function (id) { self2.units[id].el.style.transitionDelay = ''; }); });
  };

  // ------------------------------------------------------------------ face-off
  Director.prototype.onFaceoff = async function (ev) {
    var A = this.units[ev.a], B = this.units[ev.b], tm = UI.data().timing;
    A.el.classList.add('ready'); B.el.classList.add('ready');
    var faster = ev.first === 'both' ? null : (ev.first === 'a' ? A : B);
    var longer = this.firstFaceoff; this.firstFaceoff = false;
    var hold = longer ? tm.faceoffFirst : tm.faceoff;

    // speed comparison panel
    var maxS = Math.max(ev.spdA, ev.spdB, 1);
    function side(u, spd, win) {
      return '<div class="sp-side ' + (win ? 'win' : '') + '">' +
        '<div class="sp-name">' + FW.data.animals[u.type].name + '</div>' +
        '<div class="sp-num">' + UI.art.icon('speed') + '<b>' + spd + '</b></div>' +
        '<div class="sp-bar"><i style="width:' + Math.round((spd / maxS) * 100) + '%"></i></div></div>';
    }
    var verdict = faster ? (FW.data.animals[faster.type].name.toUpperCase() + ' STRIKES FIRST!') : 'SAME SPEED: STRIKE TOGETHER!';
    this.speedpanel.innerHTML = side(A, ev.spdA, ev.first === 'a') + '<div class="sp-mid"><div class="sp-vs">SPEED</div><div class="sp-verdict"></div><div class="sp-why"></div></div>' + side(B, ev.spdB, ev.first === 'b');
    if (this.explaining()) this.speedpanel.querySelector('.sp-why').textContent = faster ? Math.max(ev.spdA, ev.spdB) + ' is higher than ' + Math.min(ev.spdA, ev.spdB) : 'both have speed ' + ev.spdA;
    this.speedpanel.querySelector('.sp-verdict').textContent = verdict;
    this.speedpanel.querySelector('.sp-verdict').style.color = faster ? faster.el.style.getPropertyValue('--team') : '#8a5a00';
    this.speedpanel.classList.add('show');
    this.hush();
    UI.sound.play(longer ? 'ding' : 'drum');
    // ready hop + camera push
    UI.anim(A.sprite, [{ transform: tf(0, 0, 0, 1, 1) }, { transform: tf(0, -26, 0, 1.03, 1.03), offset: .4 }, { transform: tf(0, 0, 0, 1, 1) }], 420, 'ease-out');
    UI.anim(B.sprite, [{ transform: tf(0, 0, 0, 1, 1) }, { transform: tf(0, -26, 0, 1.03, 1.03), offset: .4 }, { transform: tf(0, 0, 0, 1, 1) }], 420, 'ease-out');
    UI.anim(this.cam, [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }], hold, 'ease-out');
    if (faster) { UI.anim(faster.sprite, [{ transform: tf(0, 0, 0, 1, 1) }, { transform: tf(0, -20, 0, 1.06, 1.06), offset: .5 }, { transform: tf(0, 0, 0, 1, 1) }], 600, 'ease-out'); }
    await UI.wait(hold);
    this.speedpanel.classList.remove('show');
    await UI.wait(120);
    UI.anim(this.cam, [{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 250, 'ease-out');
  };

  // ------------------------------------------------------------------ strike
  Director.prototype.reactHit = function (tgt, dir, ev, willFall) {
    tgt.sprite.classList.add('flash', 'hurt');
    var self = this;
    setTimeout(function () { tgt.sprite.classList.remove('flash'); }, UI.T(140));
    if (!willFall) setTimeout(function () { tgt.sprite.classList.remove('hurt'); }, UI.T(620));
    var far = willFall ? 62 : 44;
    return UI.anim(tgt.sprite, [
      { transform: tf(dir * 8, 0, dir * 3, 0.95, 0.93) },
      { transform: tf(dir * far, -8, dir * 12, 1.05, 0.95), offset: 0.35 },
      { transform: tf(dir * (far - 14), 0, dir * 5, 0.98, 1.03), offset: 0.7 },
      { transform: tf(dir * (willFall ? 30 : 0), 0, dir * (willFall ? 6 : 0), 1, 1) }
    ], 380, 'ease-out');
  };

  Director.prototype.impactFx = function (att, tgt, dmg, ratio) {
    var p = this.unitPos(tgt), dir = att.side === 'a' ? 1 : -1;
    var x = p.x - dir * 105, y = p.y - 125;
    var big = ratio >= 0.5;
    UI.fx.burst(x, y, big ? '#ffd23f' : '#ffffff', big ? 12 : 8);
    UI.fx.word(x, y - 30, WORDS[Math.floor(Math.random() * WORDS.length)], big ? 1.25 : 1);
    UI.fx.floater(p.x, p.y - 470, '-' + dmg, 'dmg');
    UI.fx.shake(5 + dmg * 1.8, 280 + dmg * 20);
    UI.sound.play('bonk');
  };

  Director.prototype.onStrike = async function (ev) {
    var att = this.units[ev.from], tgt = this.units[ev.to];
    var dir = att.side === 'a' ? 1 : -1, tm = UI.data().timing;
    var dist = Math.abs(FRONT.b.x - FRONT.a.x) - 400 + LUNGE;
    var dx = dir * dist;
    var mv = moveFrames(att.move, dir, dx);
    var willFall = ev.hp <= 0;
    var explain = this.explaining(), hpBefore = tgt.hp;
    att.el.style.zIndex = 40;
    if (explain) {
      this.setRole(att, 'ATTACKS', 'atk'); this.setRole(tgt, 'DEFENDS', 'def');
      this.pulse(att, '.s-str');
      this.say(FW.data.animals[att.type].name + ' attacks! Damage = its Strength: ' + ev.dmg + '.');
    } else {
      this.say(FW.data.animals[att.type].name + ' hits ' + FW.data.animals[tgt.type].name + ' for ' + ev.dmg + '!');
    }

    // wind-up (attacker) + brace (defender)
    UI.sound.play('whoosh');
    await Promise.all([
      UI.anim(att.sprite, mv.wind, tm.anticipate, 'ease-out'),
      UI.anim(tgt.sprite, [{ transform: tf(0, 0, 0, 1, 1) }, { transform: tf(dir * 8, 0, dir * 3, 0.95, 0.93) }], tm.anticipate, 'ease-out')
    ]);
    // dash
    await UI.anim(att.sprite, mv.dash, tm.dash, 'cubic-bezier(.5,0,.9,.5)');
    // impact
    this.setHp(tgt, ev.hp);
    this.impactFx(att, tgt, ev.dmg, ev.dmg / tgt.max);
    var react = this.reactHit(tgt, dir, ev, willFall);
    if (explain) {
      this.showMath(tgt, hpBefore, ev.dmg, ev.hp);
      this.say(ev.hp > 0 ? FW.data.animals[tgt.type].name + ' is still standing, so it strikes back!' : FW.data.animals[tgt.type].name + ' has no HP left: it is out!');
    }
    await UI.wait(tm.impact + (explain ? 450 : 0));
    // return
    await Promise.all([UI.anim(att.sprite, mv.back, tm.recover, 'ease-in-out'), react]);
    att.el.style.zIndex = 20;
    if (explain) { this.clearRole(att); this.clearRole(tgt); }
    if (!willFall) UI.clearAnim(tgt.sprite);
    await UI.wait(tm.gap + (explain ? 250 : 0));
  };

  Director.prototype.onClash = async function (ev) {
    var A = this.units[ev.a.id], B = this.units[ev.b.id], tm = UI.data().timing;
    var half = (Math.abs(FRONT.b.x - FRONT.a.x) - 400 + LUNGE) / 2;
    var mA = moveFrames(A.move, 1, half), mB = moveFrames(B.move, -1, -half);
    this.say(FW.data.animals[A.type].name + ' and ' + FW.data.animals[B.type].name + ' strike at the same time!');
    A.el.style.zIndex = B.el.style.zIndex = 40;
    UI.sound.play('whoosh');
    await Promise.all([UI.anim(A.sprite, mA.wind, tm.anticipate, 'ease-out'), UI.anim(B.sprite, mB.wind, tm.anticipate, 'ease-out')]);
    await Promise.all([UI.anim(A.sprite, mA.dash, tm.dash, 'cubic-bezier(.5,0,.9,.5)'), UI.anim(B.sprite, mB.dash, tm.dash, 'cubic-bezier(.5,0,.9,.5)')]);
    // collision in the middle
    var cx = (FRONT.a.x + FRONT.b.x) / 2, cy = FRONT.a.y - 120;
    UI.fx.burst(cx, cy, '#ffd23f', 14);
    UI.fx.word(cx, cy - 30, 'CLASH!', 1.4);
    UI.fx.shake(14, 400);
    UI.fx.flash('#fffbe0', 220);
    UI.sound.play('clash');
    var hpA0 = A.hp, hpB0 = B.hp;
    this.setHp(A, ev.a.hp); this.setHp(B, ev.b.hp);
    if (this.explaining()) {
      this.showMath(A, hpA0, ev.a.dmg, ev.a.hp); this.showMath(B, hpB0, ev.b.dmg, ev.b.hp);
      this.say('Both hit at once: each loses the other\'s Strength (' + ev.a.dmg + ' and ' + ev.b.dmg + ').');
    }
    UI.fx.floater(this.unitPos(A).x, this.unitPos(A).y - 470, '-' + ev.a.dmg, 'dmg');
    UI.fx.floater(this.unitPos(B).x, this.unitPos(B).y - 470, '-' + ev.b.dmg, 'dmg');
    A.sprite.classList.add('hurt'); B.sprite.classList.add('hurt');
    await UI.wait(tm.impact + 120);
    await Promise.all([UI.anim(A.sprite, mA.back, tm.recover, 'ease-in-out'), UI.anim(B.sprite, mB.back, tm.recover, 'ease-in-out')]);
    if (ev.a.hp > 0) A.sprite.classList.remove('hurt');
    if (ev.b.hp > 0) B.sprite.classList.remove('hurt');
    A.el.style.zIndex = 20; B.el.style.zIndex = 20;
    await UI.wait(tm.gap);
  };

  // ------------------------------------------------------------------ fall
  Director.prototype.onFall = async function (ev) {
    var u = this.units[ev.id], tm = UI.data().timing, name = FW.data.animals[u.type].name;
    this.say(FW.data.animals[u.type].name + ' is all tuckered out!');
    u.sprite.classList.add('hurt');
    u.el.classList.add('dizzy');
    u.el.querySelector('.stars').innerHTML = [0, 1, 2].map(function (i) { return '<span style="--i:' + i + '">' + UI.art.icon('star') + '</span>'; }).join('');
    UI.sound.play('fall');
    // wobble while dizzy
    UI.anim(u.sprite, [
      { transform: tf(0, 0, -8, 1, 1) }, { transform: tf(0, 0, 8, 1, 1), offset: 0.25 }, { transform: tf(0, 0, -6, 1, 1), offset: 0.5 },
      { transform: tf(0, 0, 6, 1, 1), offset: 0.75 }, { transform: tf(0, 0, -4, 1, 1) }
    ], tm.dizzy, 'ease-in-out');
    await UI.wait(tm.dizzy);
    // spin away in a puff
    var p = this.unitPos(u);
    UI.fx.poof(p.x, p.y - 90);
    UI.sound.play('poof');
    await UI.anim(u.sprite, [
      { transform: tf(0, 0, 0, 1, 1), opacity: 1 },
      { transform: tf(0, -40, 360, 0.7, 0.7), opacity: 0.8, offset: 0.6 },
      { transform: tf(0, -60, 720, 0, 0), opacity: 0 }
    ], tm.vanish, 'ease-in');
    u.el.style.opacity = 0;
    // line closes up, animal goes to the hay-bale bench
    var line = this.lines[u.side], i = line.indexOf(u.id);
    if (i >= 0) line.splice(i, 1);
    this.addToBench(u);
    this.place();
    this.updateCounts();
    var self = this;
    setTimeout(function () { if (u.el.parentNode) u.el.parentNode.removeChild(u.el); }, 50);
    // the next animal hops up to the front
    var next = this.units[line[0]];
    if (next) {
      next.el.classList.remove('ready');
      UI.anim(next.sprite, [{ transform: tf(0, 0, 0, 0.6, 0.6) }, { transform: tf(0, -50, 0, 1.08, 1.08), offset: 0.5 }, { transform: tf(0, 0, 0, 1, 1) }], tm.shift + 200, 'cubic-bezier(.3,1.4,.5,1)');
    }
    await UI.wait(tm.shift);
    self = null;
  };

  Director.prototype.addToBench = function (u) {
    var host = u.side === 'a' ? this.benchA : this.benchB;
    var m = el('div', 'bm');
    m.innerHTML = '<div class="sprite side-' + u.side + ' hurt">' + UI.art.animal(u.type, this.cfg.teams[u.sideIdx].color) + '</div><span class="zz">' + UI.art.icon('zzz') + '</span>';
    host.appendChild(m);
    UI.anim(m, [{ transform: 'scale(0) translateY(-40px)', opacity: 0 }, { transform: 'scale(1.15) translateY(0)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], 500, 'ease-out');
  };

  // ------------------------------------------------------------------ end
  Director.prototype.onEnd = async function (ev) {
    var wasSkip = UI.time.skip;
    UI.time.skip = false;          // always show the result properly
    this.root.classList.remove('skipping');
    this.root.style.setProperty('--ts', 1 / UI.time.speed);
    var cfg = this.cfg, self = this;
    this.speedpanel.classList.remove('show');
    var title, sub;
    if (ev.winner === null) {
      title = 'DRAW!'; sub = 'Both teams are tuckered out.';
      UI.sound.play('pop');
    } else {
      var team = cfg.teams[ev.winner], n = ev.survivors.length;
      title = team.name.toUpperCase() + ' WINS!';
      sub = n + (n === 1 ? ' animal' : ' animals') + ' left standing';
      this.resultEl.style.setProperty('--team', team.color);
      var side = ev.winner === 0 ? 'a' : 'b';
      this.lines[side].forEach(function (id) { self.units[id].sprite.classList.add('cheer'); });
      UI.fx.confetti(ev.winner === 0 ? 480 : 1440, 600, 120);
      UI.fx.confetti(null, null, 70);
      UI.sound.play('fanfare');
      setTimeout(function () { UI.sound.play('cheer'); }, UI.T(500));
    }
    this.resultEl.innerHTML = '<div class="r-title"></div><div class="r-sub"></div>';
    this.resultEl.querySelector('.r-title').textContent = title;
    // long team names: shrink the font (down to 64px) and let it wrap, so it stays on screen
    this.resultEl.querySelector('.r-title').style.fontSize = Math.round(Math.max(64, Math.min(120, 1.6 * 1500 / (title.length * 0.64)))) + 'px';
    this.resultEl.querySelector('.r-sub').textContent = sub;
    this.resultEl.classList.add('show');
    this.hush();
    await UI.wait(700);
    UI.time.skip = wasSkip && false;
  };

  Director.prototype.abort = function () { this.aborted = true; };

  UI.Director = Director;
  UI.data = function () { return FW.data.settings; };
})(FW.ui);

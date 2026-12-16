/* ============================================================================
 * MUSIC: background music player. What plays where is configured in data/music.js.
 * FW.ui.music.setScreen(phase, roundId)  called by app.js on every screen change
 * FW.ui.music.duck()                     briefly lowers the music (used under fanfares)
 * FW.ui.music.unlock() / toggle() / isEnabled() / setEnabled(b)
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var cfg = function () { return FW.data.music || {}; };
  var enabled = true, muted = false, unlocked = false;   // enabled = the 🎵 preference; muted = the master 🔊 mute (silences music without changing the preference)
  function active() { return enabled && !muted; }
  var cur = null;            // { list, name, order, i, el, vol }
  var wantedFade = null;
  var wanted = null;         // playlist name we should be playing (remembered until audio is unlocked)
  var ducking = 1, duckTimer = null;
  var userVol = null;        // host's slider setting (0..1); null = use the volume in data/music.js
  function baseVol() { return userVol != null ? userVol : (cfg().volume == null ? 0.3 : cfg().volume); }

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  /** per-track level from data/music.js (trackVolume), 0..1; unlisted files play at 1 */
  function trackGain(file) {
    var g = (cfg().trackVolume || {})[file];
    return typeof g === 'number' && g >= 0 ? Math.min(1, g) : 1;
  }
  function target(el) { return clamp01(baseVol() * ducking * (el && el._gain != null ? el._gain : 1)); }
  function fade() { return Math.max(0, cfg().fadeMs == null ? 1200 : cfg().fadeMs); }

  /** smoothly move an <audio> element's volume; optionally stop it at the end */
  function ramp(el, to, ms, then) {
    clearInterval(el._ramp);
    var from = el.volume, t0 = Date.now();
    if (ms <= 0) { el.volume = clamp01(to); if (then) then(); return; }
    el._ramp = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / ms);
      try { el.volume = clamp01(from + (to - from) * p); } catch (e) { /* ignore */ }
      if (p >= 1) { clearInterval(el._ramp); if (then) then(); }
    }, 40);
  }

  /** playlist name -> index (in its list) of the song that played most recently. Used to take turns:
   *  each time a playlist is switched to, it starts from the song AFTER this one. */
  var lastPlayed = {};

  function stop(c, ms) {
    if (!c) return;
    c.dead = true;
    ramp(c.el, 0, ms, function () { try { c.el.pause(); c.el.removeAttribute('src'); c.el.load(); } catch (e) { /* ignore */ } });
  }

  /** start playing track number c.i of the current playlist; skips files that are missing or broken */
  function playTrack(c, firstFade, failures) {
    if (c.dead || !c.list.length) return;
    failures = failures || 0;
    if (failures >= c.list.length) return;            // every file in this playlist failed: stay silent
    var idx = c.i % c.list.length, file = c.list[idx];
    lastPlayed[c.name] = idx;
    var el = new Audio((cfg().folder || '') + file);
    el.preload = 'auto';
    el.volume = 0;
    el._gain = trackGain(file);
    c.el = el;
    var failed = false;
    function next(ok) {
      if (c.dead || c.el !== el) return;
      c.i++;                      // song finished (or was missing): on to the next one in the list, looping
      playTrack(c, 0, ok ? 0 : failures + 1);
    }
    el.addEventListener('error', function () { if (!failed) { failed = true; next(false); } });
    el.addEventListener('ended', function () { next(true); });
    var p = el.play();
    if (p && p.then) p.then(function () { if (!c.dead && c.el === el) ramp(el, target(el), firstFade == null ? fade() : firstFade); },
                            function () { /* blocked or missing: 'error' handler deals with missing files */ });
    else ramp(el, target(el), firstFade == null ? fade() : firstFade);
  }

  function start(name, fadeIn) {
    var list = (cfg().playlists || {})[name];
    var old = cur;
    if (!Array.isArray(list) || !list.length) { cur = null; stop(old, fade()); return; }
    // take turns: start from the song after the one this playlist played last time (first time: the first song)
    var first = lastPlayed[name] == null ? 0 : (lastPlayed[name] + 1) % list.length;
    cur = { list: list.slice(), name: name, i: first, el: null, dead: false };
    stop(old, fade());
    playTrack(cur, fadeIn);
  }

  function resolve(phase, roundId) {
    var m = cfg(), over = (m.byRound || {})[roundId] || {};
    return Object.prototype.hasOwnProperty.call(over, phase) ? over[phase] : (m.screens || {})[phase];
  }

  /** the screen changed: switch playlists if this screen wants a different one */
  function setScreen(phase, roundId, opts) {
    var want = resolve(phase, roundId);
    if (want === 'keep' || want === undefined) return;
    wanted = want || null;
    wantedFade = opts && opts.fadeIn != null ? opts.fadeIn : null;   // optional one-off fade-in length (ms)
    apply();
  }

  /** fade everything out and stay silent until the next setScreen */
  function silence() { wanted = null; wantedFade = null; apply(); }

  function apply() {
    if (!active() || !unlocked) return;
    if (!wanted) { if (cur) { var o = cur; cur = null; stop(o, fade()); } return; }
    if (cur && cur.name === wanted && !cur.dead) return;      // same playlist: carry on
    var f = wantedFade; wantedFade = null;
    start(wanted, f == null ? undefined : f);
  }

  function sync() {
    if (!active()) {
      if (cur) {
        var o = cur; cur = null; stop(o, 400);
        // muted, not switched away: when sound comes back, replay this song rather than skipping to the next
        lastPlayed[o.name] = (lastPlayed[o.name] - 1 + o.list.length) % o.list.length;
      }
    }
    else apply();
  }

  UI.music = {
    setScreen: setScreen,
    silence: silence,
    unlock: function () { if (unlocked) return; unlocked = true; apply(); },
    isEnabled: function () { return enabled; },
    volume: function () { return baseVol(); },
    /** set the music volume (0..1) live; the host's slider uses this */
    setVolume: function (v) { userVol = clamp01(Number(v) || 0); if (cur && cur.el) ramp(cur.el, target(cur.el), 60); },
    setEnabled: function (b) { enabled = !!b; sync(); },
    /** master mute (the 🔊 button): silences the music without changing the 🎵 setting */
    setMuted: function (b) { muted = !!b; sync(); },
    isMuted: function () { return muted; },
    toggle: function () { UI.music.setEnabled(!enabled); return enabled; },
    /** dip the music for a moment (fanfares, big reveals) */
    duck: function (ms) {
      ducking = 0.3;
      if (cur && cur.el) ramp(cur.el, target(cur.el), 150);
      clearTimeout(duckTimer);
      duckTimer = setTimeout(function () { ducking = 1; if (cur && cur.el) ramp(cur.el, target(cur.el), 900); }, ms || 2200);
    }
  };
})(FW.ui);

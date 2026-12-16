/* ============================================================================
 * SOUND: all effects are synthesised in the browser (WebAudio). No audio files needed.
 * FW.ui.sound.play('bonk')  names: whoosh bonk clash poof drum ding fanfare cheer reveal fall pop up down step
 * season finale: roll({dur,vol}) crash({vol}) boom({vol}) firework({delay})
 * Browsers only allow sound after a click or key press, so it starts working after your first button press.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var ctx = null, master = null, enabled = true, noiseBuf = null, realtime = false;
  function spd() { return realtime ? 1 : UI.time.speed; }

  function ensure() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }

  function noiseBuffer() {
    if (noiseBuf) return noiseBuf;
    var len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function env(g, t0, attack, dur, vol) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var t0 = ctx.currentTime + (delay || 0) / spd();
    var d = dur / spd();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + d);
    env(g, t0, 0.01, d, vol || 0.3);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + d + 0.05);
  }

  function noise(dur, f0, f1, vol, type, delay, q) {
    var t0 = ctx.currentTime + (delay || 0) / spd();
    var d = dur / spd();
    var s = ctx.createBufferSource(); s.buffer = noiseBuffer();
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass';
    f.Q.value = q || 1.2;
    f.frequency.setValueAtTime(f0, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    var g = ctx.createGain();
    env(g, t0, Math.min(0.03, d / 3), d, vol || 0.3);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.05);
  }

  var lib = {
    whoosh: function () { noise(0.28, 500, 2200, 0.35, 'bandpass', 0, 0.8); },
    bonk: function () { tone(240, 0.22, 'sine', 0.55, 70); noise(0.08, 1400, 400, 0.4, 'lowpass'); },
    clash: function () { tone(180, 0.3, 'triangle', 0.5, 60); tone(1400, 0.25, 'sine', 0.18, 900); noise(0.14, 3000, 800, 0.4, 'bandpass'); },
    poof: function () { noise(0.5, 900, 120, 0.5, 'lowpass', 0, 0.6); tone(300, 0.3, 'sine', 0.15, 120); },
    drum: function () { tone(110, 0.3, 'triangle', 0.6, 45); noise(0.06, 900, 300, 0.25, 'lowpass'); },
    ding: function () { tone(880, 0.5, 'sine', 0.25); tone(1320, 0.5, 'sine', 0.15, null, 0.04); },
    fanfare: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.45, 'triangle', 0.3, null, i * 120); tone(f * 2, 0.4, 'sine', 0.08, null, i * 120); }); tone(1047, 0.9, 'triangle', 0.3, null, 520); },
    cheer: function () { noise(1.1, 1200, 2000, 0.35, 'bandpass', 0, 0.5); noise(1.1, 700, 1200, 0.25, 'bandpass', 0.1, 0.5); },
    reveal: function () { tone(220, 0.8, 'sawtooth', 0.15, 880); noise(0.8, 300, 3000, 0.2, 'bandpass'); },
    fall: function () { tone(700, 0.55, 'sine', 0.25, 160); tone(710, 0.55, 'sine', 0.1, 150, 0.02); },
    pop: function () { tone(520, 0.12, 'sine', 0.3, 900); },
    up: function () { tone(440, 0.35, 'triangle', 0.3, 880); },
    down: function () { tone(520, 0.4, 'triangle', 0.3, 160); },
    step: function () { tone(150, 0.1, 'sine', 0.25, 90); },

    // ---- season finale (real-time: they ignore the speed setting) ----
    /** one sharp snare hit */
    _snare: function (delay, vol) {
      var t0 = ctx.currentTime + delay;
      var s = ctx.createBufferSource(); s.buffer = noiseBuffer();
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 2400;
      var g = ctx.createGain(); env(g, t0, 0.004, 0.09, vol);
      s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + 0.12);
      tone(190, 0.08, 'triangle', vol * 0.45, 110, delay);
    },
    /** drum roll that speeds up and swells. opts: dur (s), vol (0..1+) */
    roll: function (o) {
      o = o || {};
      var dur = o.dur || 2, vol = o.vol || 1, t = 0;
      while (t < dur) {
        var p = t / dur;
        lib._snare(t, (0.07 + 0.33 * p * p) * vol * (Math.random() < 0.5 ? 1 : 0.8));
        t += 0.14 - 0.105 * p;               // 140ms apart at the start, 35ms at the end
      }
      // low timpani rumble swelling under the roll
      var t0 = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(52, t0); osc.frequency.linearRampToValueAtTime(70, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.35 * vol, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.15);
      osc.connect(g); g.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.2);
    },
    /** cymbal crash. opts: vol */
    crash: function (o) {
      var v = (o && o.vol) || 1;
      noise(2.2, 7000, 3500, 0.4 * v, 'highpass', 0, 0.5);
      noise(1.4, 9000, 5000, 0.25 * v, 'bandpass', 0, 0.6);
    },
    /** big drum hit + sub boom. opts: vol */
    boom: function (o) {
      var v = (o && o.vol) || 1;
      tone(90, 0.9, 'sine', 0.8 * v, 32);
      tone(150, 0.35, 'triangle', 0.5 * v, 60);
      noise(0.25, 1200, 200, 0.5 * v, 'lowpass');
    },
    /** firework: rising whistle, then a bang with crackle. opts: delay (s) before the bang (default 0.45) */
    firework: function (o) {
      var d = (o && o.delay != null) ? o.delay : 0.45;
      tone(500, d, 'sine', 0.12, 2200);
      noise(0.5, 2500, 500, 0.4, 'bandpass', d, 0.6);
      tone(120, 0.3, 'sine', 0.35, 50, d);
      for (var i = 0; i < 6; i++) noise(0.05, 5000 + Math.random() * 3000, 3000, 0.12, 'highpass', d + 0.1 + Math.random() * 0.45);
    }
  };
  var REALTIME = { roll: 1, crash: 1, boom: 1, firework: 1 };

  UI.sound = {
    play: function (name, opts) {
      if (!enabled || UI.time.skip || name.charAt(0) === '_') return;
      if (name === 'fanfare' && UI.music) UI.music.duck();   // dip the background music under fanfares
      if (!ensure()) return;
      var f = lib[name];
      realtime = !!REALTIME[name];
      if (f) { try { f(opts); } catch (e) { /* never let sound break the show */ } }
      realtime = false;
    },
    unlock: function () { ensure(); },
    setEnabled: function (b) { enabled = !!b; },
    isEnabled: function () { return enabled; }
  };
})(FW.ui);

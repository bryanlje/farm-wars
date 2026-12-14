/* ============================================================================
 * SOUND: all effects are synthesised in the browser (WebAudio). No audio files needed.
 * FW.ui.sound.play('bonk')  names: whoosh bonk clash poof drum ding fanfare cheer reveal fall pop up down step
 * Browsers only allow sound after a click or key press, so it starts working after your first button press.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var ctx = null, master = null, enabled = true, noiseBuf = null;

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
    var t0 = ctx.currentTime + (delay || 0) / UI.time.speed;
    var d = dur / UI.time.speed;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + d);
    env(g, t0, 0.01, d, vol || 0.3);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + d + 0.05);
  }

  function noise(dur, f0, f1, vol, type, delay, q) {
    var t0 = ctx.currentTime + (delay || 0) / UI.time.speed;
    var d = dur / UI.time.speed;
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
    step: function () { tone(150, 0.1, 'sine', 0.25, 90); }
  };

  UI.sound = {
    play: function (name) {
      if (!enabled || UI.time.skip) return;
      if (name === 'fanfare' && UI.music) UI.music.duck();   // dip the background music under fanfares
      if (!ensure()) return;
      var f = lib[name]; if (f) { try { f(); } catch (e) { /* never let sound break the show */ } }
    },
    unlock: function () { ensure(); },
    setEnabled: function (b) { enabled = !!b; },
    isEnabled: function () { return enabled; }
  };
})(FW.ui);

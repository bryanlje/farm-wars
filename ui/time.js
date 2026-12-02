/* ============================================================================
 * TIME: one place that controls how fast everything animates.
 *   FW.ui.time.speed   1 = Moderate. 2 = twice as fast.
 *   FW.ui.time.skip    true = finish instantly (used by the Skip button)
 *   FW.ui.time.paused  true = hold at the next step
 * Every animation and pause in the game goes through these helpers.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var time = UI.time = { speed: 1, skip: false, paused: false, _resume: null };

  /** ms at 1x -> real ms */
  UI.T = function (ms) { return time.skip ? 0 : ms / time.speed; };

  /** wait (respects speed and skip) */
  UI.wait = function (ms) {
    return new Promise(function (resolve) { setTimeout(resolve, UI.T(ms)); });
  };

  /** resolves immediately unless paused; used between animation steps */
  UI.gate = function () {
    if (!time.paused || time.skip) return Promise.resolve();
    return new Promise(function (resolve) { time._resume = resolve; });
  };

  UI.setPaused = function (p) {
    time.paused = p;
    if (!p && time._resume) { var r = time._resume; time._resume = null; r(); }
  };

  /**
   * Animate an element with the Web Animations API. Resolves when done.
   * The previous animation on the same element is cancelled once the new one has started,
   * so chained moves (wind-up, dash, return) never flash back to the start.
   */
  UI.anim = function (el, keyframes, ms, easing, fill) {
    if (!el) return Promise.resolve();
    var a;
    try {
      a = el.animate(keyframes, { duration: UI.T(ms), easing: easing || 'ease-out', fill: fill || 'forwards' });
    } catch (e) { return Promise.resolve(); }
    var prev = el._anim;
    el._anim = a;
    if (prev) { try { prev.cancel(); } catch (e) { /* ignore */ } }
    return a.finished.catch(function () { /* cancelled */ });
  };

  /** drop any held animation state on an element */
  UI.clearAnim = function (el) {
    if (el && el._anim) { try { el._anim.cancel(); } catch (e) { /* ignore */ } el._anim = null; }
  };
})(FW.ui);

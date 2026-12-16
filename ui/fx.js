/* ============================================================================
 * FX: bursts, damage numbers, comic words, poofs, confetti, weather, screen shake.
 * Everything is positioned in stage pixels (the stage is 1920 x 1080).
 * None of it is bloody: white flashes, stars, clouds.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var layer = null, canvas = null, ctx = null, shakeEl = null;
  var parts = [], drops = [], weather = null, raf = null, last = 0;
  var COLORS = ['#ff6b6b', '#ffd23f', '#4ecdc4', '#5b8def', '#b57bff', '#ff9f43', '#7bd88f'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function add(cls, html, x, y) {
    var d = document.createElement('div');
    d.className = cls;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    if (html != null) d.innerHTML = html;
    layer.appendChild(d);
    return d;
  }
  function anim(d, kf, ms, easing) {
    return UI.anim(d, kf, ms, easing, 'forwards').then(function () { if (d.parentNode) d.parentNode.removeChild(d); });
  }

  var fx = UI.fx = {
    init: function (fxLayer, canvasEl, shakeTarget) {
      layer = fxLayer; canvas = canvasEl; shakeEl = shakeTarget;
      ctx = canvas.getContext('2d');
    },

    /** star burst at a point */
    burst: function (x, y, color, count, spread) {
      if (UI.time.skip || !layer) return;
      count = count || 9;
      for (var i = 0; i < count; i++) {
        var s = add('fx-star', UI.art.icon('star'), x, y);
        s.style.color = color || '#ffd23f';
        var ang = (i / count) * Math.PI * 2 + rnd(-0.2, 0.2), dist = rnd(70, 150) * (spread || 1);
        var size = rnd(0.6, 1.3) * (spread ? Math.sqrt(spread) : 1);
        anim(s, [
          { transform: 'translate(-50%,-50%) scale(0.2) rotate(0deg)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + Math.sin(ang) * dist + 'px)) scale(' + size + ') rotate(' + rnd(-200, 200) + 'deg)', opacity: 0.9, offset: 0.6 },
          { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist * 1.25 + 'px), calc(-50% + ' + Math.sin(ang) * dist * 1.25 + 'px)) scale(0.1) rotate(' + rnd(-300, 300) + 'deg)', opacity: 0 }
        ], rnd(520, 760), 'cubic-bezier(.2,.8,.3,1)');
      }
    },

    /** floating number, e.g. -3 */
    floater: function (x, y, text, cls) {
      if (UI.time.skip || !layer) return;
      var d = add('fx-floater ' + (cls || ''), text, x, y);
      anim(d, [
        { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
        { transform: 'translate(-50%,-90%) scale(1.25)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%,-140%) scale(1)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%,-200%) scale(0.9)', opacity: 0 }
      ], 1300, 'ease-out');
    },

    /** comic word like BONK! */
    word: function (x, y, text, scale) {
      if (UI.time.skip || !layer) return;
      var d = add('fx-word', text, x, y);
      var rot = rnd(-12, 12), sc = scale || 1;
      anim(d, [
        { transform: 'translate(-50%,-50%) scale(0.2) rotate(' + rot + 'deg)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(' + (1.25 * sc) + ') rotate(' + rot + 'deg)', opacity: 1, offset: 0.25 },
        { transform: 'translate(-50%,-62%) scale(' + sc + ') rotate(' + rot + 'deg)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%,-90%) scale(' + (0.9 * sc) + ') rotate(' + rot + 'deg)', opacity: 0 }
      ], 900, 'cubic-bezier(.2,1.2,.4,1)');
    },

    /** soft cloud when an animal is out */
    poof: function (x, y) {
      if (UI.time.skip || !layer) return;
      for (var i = 0; i < 9; i++) {
        var c = add('fx-puff', '', x + rnd(-30, 30), y + rnd(-30, 30));
        var size = rnd(60, 110);
        c.style.width = c.style.height = size + 'px';
        anim(c, [
          { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 0.95 },
          { transform: 'translate(calc(-50% + ' + rnd(-90, 90) + 'px), calc(-50% + ' + rnd(-110, -20) + 'px)) scale(1.2)', opacity: 0.8, offset: 0.5 },
          { transform: 'translate(calc(-50% + ' + rnd(-130, 130) + 'px), calc(-50% + ' + rnd(-160, -60) + 'px)) scale(1.6)', opacity: 0 }
        ], rnd(700, 1000), 'ease-out');
      }
    },

    /** full-stage flash */
    flash: function (color, ms) {
      if (UI.time.skip || !layer) return;
      var d = add('fx-flash', '', 0, 0);
      d.style.background = color || '#fff';
      anim(d, [{ opacity: 0.85 }, { opacity: 0 }], ms || 350, 'ease-out');
    },

    /** shake the arena (amp in px) */
    shake: function (amp, ms) {
      if (UI.time.skip || !shakeEl) return;
      var kf = [], n = 8;
      for (var i = 0; i <= n; i++) {
        var f = 1 - i / n;
        kf.push({ transform: 'translate(' + rnd(-amp, amp) * f + 'px,' + rnd(-amp, amp) * f + 'px)' });
      }
      kf[n] = { transform: 'translate(0,0)' };
      var a = shakeEl.animate(kf, { duration: UI.T(ms || 300), easing: 'linear' });
      a.finished.catch(function () { /* ignore */ });
    },

    /** confetti from a point (or the whole top of the stage if no point) */
    confetti: function (x, y, n) {
      if (UI.time.skip || !ctx) return;
      n = n || 90;
      for (var i = 0; i < n; i++) {
        parts.push({
          x: x != null ? x : rnd(0, 1920), y: y != null ? y : -20,
          vx: rnd(-6, 6) * (x != null ? 1 : 0.4), vy: x != null ? rnd(-16, -5) : rnd(1, 5),
          g: 0.28, rot: rnd(0, 6.3), vr: rnd(-0.3, 0.3), w: rnd(10, 20), h: rnd(6, 12),
          color: pick(COLORS), life: rnd(140, 240), age: 0
        });
      }
      start();
    },

    /** 'rain' | 'snow' | null */
    setWeather: function (kind) {
      weather = kind || null;
      drops = [];
      if (weather) {
        var n = weather === 'rain' ? 170 : 110;
        for (var i = 0; i < n; i++) drops.push({ x: rnd(0, 1920), y: rnd(0, 1080), s: rnd(0.6, 1.4), p: rnd(0, 6.3) });
        start();
      }
    },

    clear: function () { parts = []; if (ctx) ctx.clearRect(0, 0, 1920, 1080); }
  };

  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  function loop(now) {
    var dt = Math.min(2.5, (now - last) / 16.67); last = now;
    ctx.clearRect(0, 0, 1920, 1080);

    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(210,230,255,.55)'; ctx.lineWidth = 2.5; ctx.beginPath();
      drops.forEach(function (d) {
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 7 * d.s, d.y + 34 * d.s);
        d.y += 30 * d.s * dt * UI.time.speed * 0.8 + 6; d.x -= 5 * d.s * dt;
        if (d.y > 1090) { d.y = -40; d.x = rnd(0, 2000); }
      });
      ctx.stroke();
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      drops.forEach(function (d) {
        ctx.beginPath(); ctx.arc(d.x, d.y, 4 * d.s + 1.5, 0, 6.3); ctx.fill();
        d.y += 2.2 * d.s * dt; d.p += 0.03 * dt; d.x += Math.sin(d.p) * 1.2 * dt;
        if (d.y > 1090) { d.y = -10; d.x = rnd(0, 1920); }
      });
    }

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.age += dt;
      if (p.age > p.life || p.y > 1120) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, (p.life - p.age) / 40);
      ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    if (weather || parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; ctx.clearRect(0, 0, 1920, 1080); }
  }
})(FW.ui);

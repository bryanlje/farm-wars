/* ============================================================================
 * BACKDROP: the farm scenery (SVG) and the round's theme (weather, time of day).
 * Themes are set with a class on the stage (theme-meadow, theme-mud, ...); the colours live in
 * css/style.css. Weather particles (rain, snow) come from FW.ui.fx.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';

  function cloud(x, y, s) {
    return '<g class="cloud" transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="0" rx="120" ry="42"/><ellipse cx="-70" cy="10" rx="70" ry="34"/><ellipse cx="70" cy="12" rx="80" ry="34"/><ellipse cx="10" cy="-30" rx="70" ry="38"/></g>';
  }

  function fence() {
    var s = '';
    for (var x = -20; x < 1960; x += 120) {
      s += '<rect x="' + x + '" y="690" width="22" height="86" rx="6" class="fp"/>';
    }
    s += '<rect x="-20" y="712" width="2000" height="14" rx="5" class="fp"/><rect x="-20" y="742" width="2000" height="14" rx="5" class="fp"/>';
    return '<g class="fence">' + s + '</g>';
  }

  function tufts() {
    var s = '', seed = 7;
    function r() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var i = 0; i < 70; i++) {
      var x = r() * 1920, y = 790 + r() * 280, sc = 0.6 + r() * 0.9;
      s += '<g class="tuft" transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + sc.toFixed(2) + ')">' +
        '<path d="M-10 0 L-4 -22 L0 0 Z M0 0 L6 -28 L10 0 Z M8 0 L16 -18 L18 0 Z"/></g>';
    }
    for (var j = 0; j < 22; j++) {
      var fx = r() * 1920, fy = 800 + r() * 260, col = ['#ffd23f', '#ff8fb1', '#ffffff', '#c9a7ff'][Math.floor(r() * 4)];
      s += '<g class="flower" transform="translate(' + fx.toFixed(0) + ' ' + fy.toFixed(0) + ')"><circle r="9" fill="' + col + '"/><circle r="4" fill="#ffb300"/></g>';
    }
    return s;
  }

  var svg =
    '<svg viewBox="0 0 1920 1080" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><radialGradient id="sunglow"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>' +
    '<g class="stars">' + (function () { var s = '', seed = 3; function r() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; } for (var i = 0; i < 60; i++) s += '<circle cx="' + (r() * 1920).toFixed(0) + '" cy="' + (r() * 420).toFixed(0) + '" r="' + (1 + r() * 2.2).toFixed(1) + '" fill="#fff"/>'; return s; })() + '</g>' +
    '<g class="sun"><circle cx="1560" cy="200" r="190" fill="url(#sunglow)"/><circle class="sundisc" cx="1560" cy="200" r="80"/></g>' +
    '<g class="clouds">' + cloud(300, 150, 1) + cloud(980, 90, 0.8) + cloud(1380, 260, 0.7) + '</g>' +
    '<path class="hill far" d="M0 560 C240 470 480 540 760 500 C1040 460 1300 540 1580 500 C1760 470 1860 500 1920 520 L1920 800 L0 800Z"/>' +
    '<g class="barn" transform="translate(1480 470)"><rect x="0" y="40" width="200" height="130" class="bw"/><polygon points="-14,46 100,-30 214,46" class="br"/><rect x="62" y="92" width="76" height="78" class="bd"/><path d="M62 92 L138 170 M138 92 L62 170" class="bx"/><rect x="226" y="10" width="46" height="160" class="bs"/><ellipse cx="249" cy="10" rx="23" ry="12" class="br"/></g>' +
    '<path class="hill mid" d="M0 640 C300 590 620 650 960 620 C1300 590 1620 650 1920 610 L1920 820 L0 820Z"/>' +
    fence() +
    '<rect class="ground" x="0" y="770" width="1920" height="310"/>' +
    '<ellipse class="arena" cx="960" cy="948" rx="900" ry="150"/>' +
    '<g class="puddles"><ellipse cx="560" cy="960" rx="120" ry="20"/><ellipse cx="1360" cy="990" rx="150" ry="24"/><ellipse cx="960" cy="1020" rx="100" ry="16"/></g>' +
    '<g class="tufts">' + tufts() + '</g>' +
    '</svg>';

  UI.backdrop = {
    init: function (container) { container.innerHTML = svg; },
    /** theme: meadow | mud | storm | snow | sun | dusk */
    setTheme: function (stage, theme) {
      var themes = ['meadow', 'mud', 'swamp', 'storm', 'snow', 'sun', 'dusk'];
      themes.forEach(function (t) { stage.classList.remove('theme-' + t); });
      if (themes.indexOf(theme) < 0) theme = 'meadow';
      stage.classList.add('theme-' + theme);
      UI.fx.setWeather(theme === 'storm' ? 'rain' : (theme === 'snow' ? 'snow' : null));
    }
  };
})(FW.ui);

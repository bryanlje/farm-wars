/* ============================================================================
 * ART: the three cartoon animals (SVG) and the stat icons.
 * Every animal faces RIGHT; the right-hand team is flipped by CSS.
 * Parts have classes so the stylesheet can animate them: .p-head .p-tail .eye-open .eye-hurt
 * The scarf takes the team's colour, so teams are easy to tell apart.
 *
 * To replace the art: change what FW.ui.art.animal(type, teamColor) returns
 * (any SVG or <img>), keep the same viewBox ratio (240 x 180) and it will all still work.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var O = '#3b3333';   // outline colour

  function shadow() { return '<ellipse cx="120" cy="172" rx="88" ry="8" fill="rgba(40,30,20,.24)"/>'; }

  function eyes(cx, cy, r) {
    return '<g class="eye-open"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fff" stroke="' + O + '" stroke-width="3"/>' +
      '<circle cx="' + (cx + 2) + '" cy="' + (cy + 1) + '" r="' + (r * 0.52) + '" fill="' + O + '"/>' +
      '<circle cx="' + (cx + 3.5) + '" cy="' + (cy - 1.5) + '" r="' + (r * 0.2) + '" fill="#fff"/></g>' +
      '<g class="eye-hurt"><path d="M' + (cx - r) + ' ' + (cy - r * 0.9) + ' L' + (cx + r * 0.8) + ' ' + cy + ' L' + (cx - r) + ' ' + (cy + r * 0.9) +
      '" fill="none" stroke="' + O + '" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>';
  }

  function leg(x, y, w, h, fill, hoof) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (w / 2.4) + '" fill="' + fill + '" stroke="' + O + '" stroke-width="4"/>' +
      '<rect x="' + x + '" y="' + (y + h - 11) + '" width="' + w + '" height="11" rx="4" fill="' + hoof + '" stroke="' + O + '" stroke-width="3"/>';
  }

  function cow(c) {
    return '<svg class="animal cow" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg">' + shadow() +
      '<g class="p-tail"><path d="M46 90 C20 86 12 112 24 136" fill="none" stroke="' + O + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M24 128 q-10 10 -3 25 q14 -4 14 -23 z" fill="' + O + '"/></g>' +
      leg(80, 118, 17, 48, '#e4ddd0', O) + leg(150, 118, 17, 48, '#e4ddd0', O) +
      '<rect x="38" y="64" width="148" height="72" rx="36" fill="#fffaf0" stroke="' + O + '" stroke-width="4"/>' +
      '<path d="M60 80 q20 -14 34 2 q8 18 -12 24 q-24 2 -22 -26z" fill="' + O + '"/>' +
      '<path d="M122 102 q18 -12 36 4 q6 16 -12 22 q-26 0 -24 -26z" fill="' + O + '"/>' +
      '<path d="M104 70 q10 -6 18 2 q2 8 -8 10 q-12 -2 -10 -12z" fill="' + O + '"/>' +
      leg(58, 118, 17, 50, '#fffaf0', O) + leg(132, 118, 17, 50, '#fffaf0', O) +
      '<g class="p-head">' +
      '<path d="M190 38 q-4 -18 11 -22 q3 12 -3 24z" fill="#f4dc92" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<ellipse cx="172" cy="58" rx="17" ry="9" transform="rotate(-28 172 58)" fill="' + O + '"/>' +
      '<rect x="164" y="40" width="64" height="64" rx="26" fill="#fffaf0" stroke="' + O + '" stroke-width="4"/>' +
      '<path d="M170 44 q18 -10 34 0 q-8 14 -34 12z" fill="' + O + '"/>' +
      '<ellipse cx="208" cy="88" rx="21" ry="15" fill="#f6b3b3" stroke="' + O + '" stroke-width="4"/>' +
      '<ellipse cx="201" cy="88" rx="3.2" ry="4.5" fill="#b86a6a"/><ellipse cx="214" cy="88" rx="3.2" ry="4.5" fill="#b86a6a"/>' +
      eyes(194, 66, 9) + '</g>' +
      '<path d="M160 90 q16 18 34 0 l-3 17 q-14 10 -28 0z" fill="' + c + '" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function sheep(c) {
    var puffs = [[112, 98, 46, 70], [58, 94, 27], [76, 68, 27], [110, 58, 29], [146, 68, 27], [168, 94, 26], [72, 124, 24], [114, 134, 26], [152, 124, 24]];
    function shapes(stroke) {
      return puffs.map(function (p) {
        if (p.length === 5) return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[3] + '" ry="' + p[2] + '" ' + stroke + '/>';
        return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" ' + stroke + '/>';
      }).join('');
    }
    return '<svg class="animal sheep" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg">' + shadow() +
      '<g class="p-tail"><circle cx="34" cy="96" r="13" fill="#fff" stroke="' + O + '" stroke-width="4"/></g>' +
      leg(92, 124, 11, 44, '#5a4d4d', O) + leg(158, 124, 11, 44, '#5a4d4d', O) +
      '<g>' + shapes('fill="#fff" stroke="' + O + '" stroke-width="12"') + '</g>' +
      '<g>' + shapes('fill="#fffefb"') + '</g>' +
      leg(72, 124, 11, 46, '#4a3f3f', O) + leg(138, 124, 11, 46, '#4a3f3f', O) +
      '<g class="p-head">' +
      '<ellipse cx="178" cy="86" rx="15" ry="7" transform="rotate(25 178 86)" fill="#4a3f3f" stroke="' + O + '" stroke-width="3.5"/>' +
      '<ellipse cx="200" cy="94" rx="25" ry="30" fill="#5a4d4d" stroke="' + O + '" stroke-width="4"/>' +
      '<circle cx="194" cy="62" r="15" fill="#fffefb" stroke="' + O + '" stroke-width="4"/>' +
      '<circle cx="208" cy="64" r="11" fill="#fffefb" stroke="' + O + '" stroke-width="4"/>' +
      '<circle cx="194" cy="62" r="12" fill="#fffefb"/>' +
      '<ellipse cx="214" cy="110" rx="10" ry="7" fill="#f2b6b6" stroke="' + O + '" stroke-width="3"/>' +
      eyes(204, 88, 8) + '</g>' +
      '<path d="M170 104 q14 16 30 2 l-2 14 q-14 8 -26 0z" fill="' + c + '" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function horse(c) {
    return '<svg class="animal horse" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg">' + shadow() +
      '<g class="p-tail"><path d="M50 82 C16 74 6 122 26 152 C36 128 42 112 56 102 Z" fill="#4a2c20" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/></g>' +
      leg(66, 116, 13, 52, '#9c5f30', '#4a2c20') + leg(150, 116, 13, 52, '#9c5f30', '#4a2c20') +
      '<ellipse cx="112" cy="92" rx="70" ry="37" fill="#bb7640" stroke="' + O + '" stroke-width="4"/>' +
      leg(50, 116, 13, 54, '#bb7640', '#4a2c20') + leg(134, 116, 13, 54, '#bb7640', '#4a2c20') +
      '<rect x="84" y="58" width="38" height="28" rx="7" fill="' + c + '" stroke="' + O + '" stroke-width="3.5"/>' +
      '<rect x="84" y="68" width="38" height="7" fill="rgba(255,255,255,.55)"/>' +
      '<g class="p-head">' +
      '<path d="M146 84 C150 56 164 36 182 28 L216 50 C210 70 192 88 176 104 Z" fill="#bb7640" stroke="' + O + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M170 30 C156 40 148 58 146 84 L158 86 C158 66 166 50 180 38 Z" fill="#4a2c20" stroke="' + O + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<ellipse cx="206" cy="54" rx="27" ry="17" transform="rotate(30 206 54)" fill="#bb7640" stroke="' + O + '" stroke-width="4"/>' +
      '<ellipse cx="224" cy="68" rx="12" ry="10" fill="#ecc9a0" stroke="' + O + '" stroke-width="3.5"/>' +
      '<ellipse cx="226" cy="68" rx="2.6" ry="3.4" fill="#8a5a3a"/>' +
      '<path d="M190 34 L196 12 L206 36z" fill="#bb7640" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M200 38 C206 44 212 50 218 58" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>' +
      eyes(204, 48, 7.5) + '</g>' +
      '<path d="M156 84 q14 14 28 -4 l-3 16 q-12 8 -24 0z" fill="' + c + '" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '</svg>';
  }

  var icons = {
    strength: '<svg viewBox="0 0 24 24" class="ico"><rect x="1.5" y="7" width="4.5" height="10" rx="1.4" fill="currentColor"/><rect x="18" y="7" width="4.5" height="10" rx="1.4" fill="currentColor"/><rect x="5" y="9.5" width="14" height="5" rx="1" fill="currentColor"/></svg>',
    defence: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 2 L21 5.2 V12 C21 17 17.2 20.6 12 22.4 C6.8 20.6 3 17 3 12 V5.2 Z" fill="currentColor"/></svg>',
    speed: '<svg viewBox="0 0 24 24" class="ico"><path d="M13.5 1.5 L4 13.5 H11 L9.5 22.5 L20 9.5 H13 Z" fill="currentColor"/></svg>',
    heart: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 1.5 L15 8.6 L22.5 9.3 L16.8 14.3 L18.6 21.8 L12 17.9 L5.4 21.8 L7.2 14.3 L1.5 9.3 L9 8.6 Z" fill="currentColor"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" class="ico"><path d="M7 2h10v6a5 5 0 0 1-10 0zM3 4h4v3a3 3 0 0 1-3 3H3zm14 0h4v6h-1a3 3 0 0 1-3-3zM10.5 14h3v4h3v3h-9v-3h3z" fill="currentColor"/></svg>',
    zzz: '<svg viewBox="0 0 24 24" class="ico"><path d="M4 5h8l-8 8h8M13 12h6l-6 6h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  UI.art = {
    animal: function (type, teamColor) {
      var c = teamColor || '#2f6fe0';
      if (type === 'cow') return cow(c);
      if (type === 'sheep') return sheep(c);
      return horse(c);
    },
    icon: function (name) { return icons[name] || ''; }
  };
})(FW.ui);

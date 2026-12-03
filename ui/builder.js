/* ============================================================================
 * LINEUP BUILDER: the pop-up where a team builds its line.
 *   - click an animal (or drag it) to add it to the line
 *   - drag animals in the line to reorder them; the animal on the LEFT fights first
 *   - ✕ removes an animal (or drag it onto the animal shelf)
 *   - there is no limit on how many animals: counting is done in person
 * The line is stored on the team object as team.line = ['cow', 'sheep', ...] (front first).
 *
 *   FW.ui.builder.open(team, { onChange, onDone })
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var D = FW.data;
  var root = null, team = null, cbs = {}, drag = null, blurOn = true;

  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function counts() {
    var c = {};
    D.animalOrder.forEach(function (t) { c[t] = 0; });
    team.line.forEach(function (t) { if (c[t] != null) c[t]++; });
    return c;
  }
  function changed() { if (cbs.onChange) cbs.onChange(team); render(); }

  // ---- editing operations (also used by the tests) ----
  var api = {
    add: function (type, at) {
      if (!D.animals[type]) return;
      if (at == null || at > team.line.length) at = team.line.length;
      team.line.splice(at, 0, type); changed();
    },
    remove: function (i) { if (i >= 0 && i < team.line.length) { team.line.splice(i, 1); changed(); } },
    move: function (from, to) {
      if (from < 0 || from >= team.line.length) return;
      var t = team.line.splice(from, 1)[0];
      if (from < to) to--;
      to = Math.max(0, Math.min(team.line.length, to));
      team.line.splice(to, 0, t); changed();
    },
    clear: function () { team.line.length = 0; changed(); },
    shuffle: function () {
      var rng = FW.engine.mulberry32(Math.floor(Math.random() * 1e9));
      FW.engine.shuffle(team.line, rng); changed();
    },
    fill: function (c, shuffled) {
      team.line.length = 0;
      D.animalOrder.forEach(function (t) { for (var i = 0; i < (c[t] || 0); i++) team.line.push(t); });
      if (shuffled) FW.engine.shuffle(team.line, FW.engine.mulberry32(Math.floor(Math.random() * 1e9)));
      changed();
    },
    line: function () { return team ? team.line.slice() : null; }
  };

  // ---- drag and drop ----
  function indexAt(strip, x, y) {
    var toks = strip.querySelectorAll('.btok');
    for (var i = 0; i < toks.length; i++) {
      var r = toks[i].getBoundingClientRect();
      if (y < r.top) return i;
      if (y <= r.bottom && x < r.left + r.width / 2) return i;
    }
    return toks.length;
  }
  function showInsert(strip, idx) {
    var toks = strip.querySelectorAll('.btok');
    toks.forEach(function (t) { t.classList.remove('ins-left', 'ins-right'); });
    if (idx == null) return;
    if (idx < toks.length) toks[idx].classList.add('ins-left');
    else if (toks.length) toks[toks.length - 1].classList.add('ins-right');
  }

  function render() {
    if (!root) return;
    var c = counts();
    var strip = root.querySelector('.strip');
    strip.innerHTML = '';
    if (!team.line.length) strip.appendChild(el('div', 'empty', 'Drag animals here, or click them above.'));
    team.line.forEach(function (type, i) {
      var tok = el('div', 'btok');
      tok.draggable = true;
      tok.dataset.i = i;
      tok.innerHTML = '<span class="num">' + (i + 1) + '</span><button class="x" title="Remove" aria-label="Remove">×</button>' +
        '<div class="sprite side-a">' + UI.art.animal(type, team.color) + '</div>' +
        (i === 0 ? '<span class="tag">FRONT</span>' : (i === team.line.length - 1 && team.line.length > 1 ? '<span class="tag">BACK</span>' : ''));
      tok.querySelector('.x').addEventListener('click', function (e) { e.stopPropagation(); api.remove(i); });
      tok.addEventListener('dragstart', function (e) {
        drag = { kind: 'move', from: i };
        try { e.dataTransfer.setData('text/plain', 'move'); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ignore */ }
        setTimeout(function () { tok.classList.add('dragging'); }, 0);
      });
      tok.addEventListener('dragend', function () { drag = null; tok.classList.remove('dragging'); showInsert(strip, null); });
      strip.appendChild(tok);
    });
    root.querySelector('.bcount').textContent = team.line.length + (team.line.length === 1 ? ' animal' : ' animals') +
      (team.line.length ? ':  ' + D.animalOrder.map(function (t) { return D.animals[t].emoji + ' ' + c[t]; }).join('   ') : '');
    root.querySelector('.done').disabled = team.line.length < 1;
  }

  function build() {
    root = el('div', 'bmodal');
    root.id = 'builder';
    root.hidden = true;
    root.innerHTML =
      '<div class="bcard">' +
      '<div class="bhead"><span class="emb"></span><h2></h2><button class="bclose" title="Close without locking">✕ Close</button></div>' +
      '<p class="bhelp">Click an animal (or drag it) into the line. Drag animals in the line to reorder. <b>The animal on the left fights first.</b></p>' +
      '<div class="shelf" title="Drop an animal here to remove it"></div>' +
      '<div class="stripwrap"><div class="strip"></div></div>' +
      '<div class="bcount"></div>' +
      '<div class="brow">' +
      // QUICK FILL (hidden for now). To bring it back, uncomment these 3 lines:
      // '<span class="bq">Quick fill:</span>' +
      // D.animalOrder.map(function (t) { return '<label>' + D.animals[t].emoji + ' <input type="number" min="0" max="99" value="0" data-q="' + t + '"></label>'; }).join('') +
      // '<button data-act="fill">In order</button><button data-act="fillshuf">Shuffled</button>' +
      // SHUFFLE LINE (hidden for now). To bring it back, uncomment the next line and delete the live line after it:
      // '<span class="spacer"></span><button data-act="shuffle">🔀 Shuffle line</button><button data-act="clear">Clear</button></div>' +
      '<span class="spacer"></span><button data-act="clear">Clear</button></div>' +
      '<label class="bblur"><input type="checkbox" class="blurbox"> 🙈 Hide the line while building (hover to peek)</label>' +
      '<div class="bfoot"><button class="done">Lock in ✔</button></div>' +
      '</div>';
    document.body.appendChild(root);

    // shelf of animals
    var shelf = root.querySelector('.shelf');
    D.animalOrder.forEach(function (type) {
      var p = el('div', 'ptok');
      p.draggable = true;
      var a = D.animals[type];   // base stats only (the twist is never shown here)
      var stats = '<div class="pstats">' +
        '<span class="ps-str">' + UI.art.icon('strength') + ' ' + a.strength + '</span>' +
        '<span class="ps-def">' + UI.art.icon('defence') + ' ' + a.defence + '</span>' +
        '<span class="ps-spd">' + UI.art.icon('speed') + ' ' + a.speed + '</span></div>';
      p.innerHTML = '<div class="sprite side-a">' + UI.art.animal(type, '#888') + '</div><b>' + a.name + '</b>' + stats + '<span class="phint">click or drag</span>';
      p.addEventListener('click', function () { api.add(type); });
      p.addEventListener('dragstart', function (e) {
        drag = { kind: 'new', type: type };
        try { e.dataTransfer.setData('text/plain', 'new'); e.dataTransfer.effectAllowed = 'copy'; } catch (er) { /* ignore */ }
      });
      p.addEventListener('dragend', function () { drag = null; showInsert(root.querySelector('.strip'), null); });
      shelf.appendChild(p);
    });
    shelf.addEventListener('dragover', function (e) { if (drag && drag.kind === 'move') { e.preventDefault(); shelf.classList.add('over'); } });
    shelf.addEventListener('dragleave', function () { shelf.classList.remove('over'); });
    shelf.addEventListener('drop', function (e) {
      e.preventDefault(); shelf.classList.remove('over');
      if (drag && drag.kind === 'move') api.remove(drag.from);
      drag = null;
    });

    var strip = root.querySelector('.strip');
    strip.addEventListener('dragover', function (e) {
      if (!drag) return;
      e.preventDefault();
      showInsert(strip, indexAt(strip, e.clientX, e.clientY));
    });
    strip.addEventListener('dragleave', function (e) { if (!strip.contains(e.relatedTarget)) showInsert(strip, null); });
    strip.addEventListener('drop', function (e) {
      e.preventDefault();
      var idx = indexAt(strip, e.clientX, e.clientY);
      showInsert(strip, null);
      if (!drag) return;
      if (drag.kind === 'new') api.add(drag.type, idx);
      else api.move(drag.from, idx);
      drag = null;
    });

    root.addEventListener('click', function (e) {
      var act = e.target.getAttribute && e.target.getAttribute('data-act');
      if (!act) return;
      var q = {};
      root.querySelectorAll('[data-q]').forEach(function (i) { q[i.getAttribute('data-q')] = Math.max(0, Math.min(99, parseInt(i.value, 10) || 0)); });
      if (act === 'fill') api.fill(q, false);
      else if (act === 'fillshuf') api.fill(q, true);
      else if (act === 'shuffle') api.shuffle();
      else if (act === 'clear') api.clear();
    });
    root.querySelector('.bclose').addEventListener('click', function () { UI.builder.close(false); });
    root.querySelector('.done').addEventListener('click', function () { UI.builder.close(true); });
    root.querySelector('.blurbox').addEventListener('change', function (e) {
      blurOn = e.target.checked;
      root.classList.toggle('blurred', blurOn);
      if (cbs.onBlur) cbs.onBlur(blurOn);
    });
    root.addEventListener('mousedown', function (e) { if (e.target === root) UI.builder.close(false); });
  }

  UI.builder = {
    api: api,
    isOpen: function () { return !!(root && !root.hidden); },
    setBlur: function (b) { blurOn = !!b; },
    open: function (t, callbacks) {
      if (!root) build();
      team = t; cbs = callbacks || {};
      root.style.setProperty('--team', t.color);
      root.querySelector('.emb').textContent = t.emblem;
      root.querySelector('.emb').style.background = t.color;
      root.querySelector('h2').textContent = t.name + "'s lineup";
      root.querySelectorAll('.shelf .ptok .sprite').forEach(function (sp, i) { sp.innerHTML = UI.art.animal(D.animalOrder[i], t.color); });
      root.querySelector('.blurbox').checked = blurOn;
      root.classList.toggle('blurred', blurOn);
      root.querySelectorAll('[data-q]').forEach(function (i) { i.value = 0; });
      root.hidden = false;
      render();
    },
    close: function (lock) {
      if (!root || root.hidden) return;
      root.hidden = true;
      var t = team;
      if (lock && t) t.locked = true;
      if (cbs.onDone) cbs.onDone(t, !!lock);
      team = null;
    }
  };
})(FW.ui);

/* ============================================================================
 * EXPORT: the season history as a PDF or an Excel file (.xlsx), both downloaded straight away.
 * No libraries: the PDF (built-in Helvetica) and the .xlsx (XML files in an uncompressed zip) are written by hand.
 *
 *   FW.ui.exporter.pdf(history)    FW.ui.exporter.xlsx(history)    (history = the same entries as the History screen)
 * Plain text only: no sprites, no icons.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

(function (UI) {
  'use strict';
  var D = FW.data;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fileBase() {
    var d = new Date();
    return 'farm-wars-season-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
  }
  function aname(a) { return D.animals[a] ? D.animals[a].name : a; }
  function lineText(line) { return line.map(aname).join(', '); }
  function winnerName(e, m) { return (m.winner === 0 || m.winner === 1) ? e.teams[m.winner === 0 ? m.a : m.b].name : 'Tie'; }
  function round2(v) { return Math.round(v * 100) / 100; }

  /** one row per team slot: name (from the latest round that had it), hay per round, total */
  function seasonRows(list) {
    var slots = 0; list.forEach(function (x) { slots = Math.max(slots, x.teams.length); });
    var rows = [];
    for (var s = 0; s < slots; s++) {
      var name = '', total = 0, cells = [];
      list.forEach(function (x) {
        var r = x.standings.filter(function (q) { return q.team === s; })[0];
        if (x.teams[s]) name = x.teams[s].name;
        if (r) total += r.hay;
        cells.push(r ? r.hay : null);
      });
      rows.push({ name: name, cells: cells, total: round2(total) });
    }
    return rows;
  }

  // ------------------------------------------------------------------ download helper
  function download(bytes, mime, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ------------------------------------------------------------------ PDF, written by hand (plain text, built-in Helvetica)
  var PW = 595, PH = 842, MX = 40, TOP = 800, BOTTOM = 50;     // A4 in points

  function Pdf() {
    this.pages = []; this.cur = null; this.y = 0;
    this.newPage();
  }
  Pdf.prototype.newPage = function () { this.cur = []; this.pages.push(this.cur); this.y = TOP; };
  /** keep to Latin-1 (what the built-in font can show) and escape the PDF string characters */
  function clean(t) {
    return String(t).replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/[\\()]/g, '\\$&');
  }
  Pdf.prototype.text = function (x, y, t, size, bold, gray) {
    this.cur.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + (gray ? '0.35 g' : '0 g') + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Td (' + clean(t) + ') Tj ET');
  };
  Pdf.prototype.rule = function () { this.cur.push('0.8 G 0.5 w ' + MX + ' ' + this.y.toFixed(1) + ' m ' + (PW - MX) + ' ' + this.y.toFixed(1) + ' l S'); };
  Pdf.prototype.need = function (h) { if (this.y - h < BOTTOM) this.newPage(); };
  /** rough text width (Helvetica averages about half the font size per character) */
  function wrap(t, width, size) {
    var per = Math.max(1, Math.floor(width / (size * 0.56))), words = String(t).split(' '), lines = [], line = '';
    words.forEach(function (w) {
      if (line && (line + ' ' + w).length > per) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
    });
    lines.push(line);
    return lines;
  }
  Pdf.prototype.title = function (t, size) { this.need(size + 10); this.y -= size; this.text(MX, this.y, t, size, true); this.y -= 6; };
  Pdf.prototype.heading = function (t) { this.need(34); this.y -= 22; this.text(MX, this.y, t.toUpperCase(), 9, true, true); this.y -= 4; };
  /** cells: [{x, w, t, bold}] ; w = wrap width (optional) */
  Pdf.prototype.row = function (cells, size, header) {
    var lines = 1, wrapped = cells.map(function (c) { var l = c.w ? wrap(c.t, c.w, size) : [String(c.t)]; lines = Math.max(lines, l.length); return l; });
    var lh = size + 3, h = lines * lh + 5;
    this.need(h);
    this.y -= lh;
    for (var i = 0; i < cells.length; i++) for (var k = 0; k < wrapped[i].length; k++) this.text(cells[i].x, this.y - k * lh, wrapped[i][k], size, cells[i].bold || header, header);
    this.y -= (lines - 1) * lh + 4;
    this.rule();
  };
  Pdf.prototype.bytes = function () {
    var objs = [], self = this;
    function add(body) { objs.push(body); return objs.length; }
    add('<< /Type /Catalog /Pages 2 0 R >>');                     // 1
    add('PAGES');                                                  // 2 (filled in below)
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');        // 3
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');   // 4
    var kids = [];
    this.pages.forEach(function (ops, i) {
      var stream = ops.join('\n') + '\n' + 'BT /F1 8 Tf 0.5 g ' + (PW - MX - 40) + ' 28 Td (Page ' + (i + 1) + ' of ' + self.pages.length + ') Tj ET';
      var content = add('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
      var page = add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + content + ' 0 R >>');
      kids.push(page + ' 0 R');
    });
    objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    var out = '%PDF-1.4\n', offs = [];
    objs.forEach(function (body, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('');
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var u = new Uint8Array(out.length);
    for (var i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
    return u;
  };

  function pdf(list) {
    if (!list.length) return;
    var d = new Pdf(), W = PW - 2 * MX;
    d.title('Farm Wars - Season history', 20);
    d.y -= 6; d.text(MX, d.y, list.length + ' round' + (list.length === 1 ? '' : 's') + ' played', 11, false, true);
    d.y -= 10;
    list.forEach(function (e, idx) {
      if (idx > 0) d.newPage(); else d.y -= 14;
      d.title('Round ' + e.n + ' - ' + e.title, 16);
      d.y -= 4;
      wrap(e.effects.length ? e.effects.join('  |  ') : 'No stat changes', W, 11).forEach(function (l) { d.y -= 14; d.text(MX, d.y, l, 11, true); });

      d.heading('Lineups (front to back)');
      e.teams.forEach(function (t) { d.row([{ x: MX, t: t.name, bold: true }, { x: MX + 130, w: W - 130, t: lineText(t.line) }], 11); });

      d.heading('Round robin');
      e.matches.forEach(function (m, i) {
        var res = (m.winner === 0 || m.winner === 1) ? winnerName(e, m) + ' wins (' + m.animalsLeft + ' animals, ' + m.hpLeft + ' HP left)' : 'Tie';
        d.row([{ x: MX, t: 'Match ' + (i + 1) }, { x: MX + 70, t: e.teams[m.a].name + ' vs ' + e.teams[m.b].name, w: 190 }, { x: MX + 270, t: res, w: W - 270, bold: true }], 11);
      });

      d.heading('Results');
      var cx = [MX, MX + 30, MX + 280, MX + 340, MX + 420];
      d.row([{ x: cx[0], t: '#' }, { x: cx[1], t: 'Team' }, { x: cx[2], t: 'Pts' }, { x: cx[3], t: 'W-T-L' }, { x: cx[4], t: 'Hay won' }], 9, true);
      e.standings.forEach(function (r) {
        d.row([{ x: cx[0], t: r.rank }, { x: cx[1], t: e.teams[r.team].name, w: 240 }, { x: cx[2], t: r.pts }, { x: cx[3], t: r.w + '-' + r.t + '-' + r.l }, { x: cx[4], t: '+' + r.hay, bold: true }], 11);
      });
    });

    // season totals: team, hay per round, total
    d.newPage();
    d.title('Season totals', 16);
    d.heading('Hay won per round');
    var n = list.length, size = n > 8 ? 8 : 11, nameW = 130, totW = 60, colW = Math.min(50, (W - nameW - totW) / n);
    function totalsRow(name, vals, total, header) {
      var cells = [{ x: MX, t: name, bold: !header, w: nameW - 8 }];
      vals.forEach(function (v, i) { cells.push({ x: MX + nameW + i * colW, t: v }); });
      cells.push({ x: MX + nameW + n * colW + 10, t: total, bold: true });
      d.row(cells, size, header);
    }
    totalsRow('Team', list.map(function (x) { return 'R' + x.n; }), 'Total', true);
    seasonRows(list).forEach(function (r) { totalsRow(r.name, r.cells.map(function (c) { return c == null ? '-' : '+' + c; }), r.total, false); });

    download(d.bytes(), 'application/pdf', fileBase() + '.pdf');
  }

  // ------------------------------------------------------------------ Excel (.xlsx), written by hand
  var crcTable = null;
  function crc32(b) {
    if (!crcTable) { crcTable = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < b.length; i++) crc = crcTable[(crc ^ b[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }

  /** files: [{name, text}] -> Uint8Array of a zip with no compression ("stored"), which Excel accepts */
  function zip(files) {
    var enc = new TextEncoder(), out = [], central = [], offset = 0;
    function push(arr) { out.push(arr instanceof Uint8Array ? arr : new Uint8Array(arr)); offset += out[out.length - 1].length; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data), start = offset;
      push([].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)));
      push(name); push(data);
      central.push({ name: name, crc: crc, size: data.length, offset: start });
    });
    var cdStart = offset;
    central.forEach(function (c) {
      push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset)));
      push(c.name);
    });
    var cdSize = offset - cdStart;
    push([].concat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length), u32(cdSize), u32(cdStart), u16(0)));
    var all = new Uint8Array(offset), p = 0;
    out.forEach(function (a) { all.set(a, p); p += a.length; });
    return all;
  }

  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /** rows: array of arrays (strings / numbers / null). The first row is the bold header. */
  function sheetXml(rows) {
    var widths = [];
    rows.forEach(function (r) { r.forEach(function (v, i) { widths[i] = Math.max(widths[i] || 8, Math.min(60, String(v == null ? '' : v).length + 2)); }); });
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>';
    rows.forEach(function (r, ri) {
      x += '<row r="' + (ri + 1) + '">';
      r.forEach(function (v, ci) {
        if (v == null || v === '') return;
        var ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
        if (typeof v === 'number') x += '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        else x += '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      x += '</row>';
    });
    return x + '</sheetData></worksheet>';
  }

  function xlsx(list) {
    if (!list.length) return;
    var season = [['Team'].concat(list.map(function (x) { return 'Round ' + x.n + ' hay'; }), ['Total hay'])];
    seasonRows(list).forEach(function (r) { season.push([r.name].concat(r.cells, [r.total])); });

    var rounds = [['Round', 'Title', 'Stat changes']];
    var lineups = [['Round', 'Team', 'Lineup (front to back)', 'Animals'].concat(D.animalOrder.map(aname))];
    var matches = [['Round', 'Match', 'Team A', 'Team B', 'Winner', 'Animals left', 'HP left']];
    var standings = [['Round', 'Rank', 'Team', 'Points', 'Wins', 'Ties', 'Losses', 'Hay won']];
    list.forEach(function (e) {
      rounds.push([e.n, e.title, e.effects.join('; ') || 'None']);
      e.teams.forEach(function (t) {
        lineups.push([e.n, t.name, lineText(t.line), t.line.length].concat(D.animalOrder.map(function (a) { return t.line.filter(function (x) { return x === a; }).length; })));
      });
      e.matches.forEach(function (m, i) {
        var tie = !(m.winner === 0 || m.winner === 1);
        matches.push([e.n, i + 1, e.teams[m.a].name, e.teams[m.b].name, winnerName(e, m), tie ? null : m.animalsLeft, tie ? null : m.hpLeft]);
      });
      e.standings.forEach(function (r) { standings.push([e.n, r.rank, e.teams[r.team].name, r.pts, r.w, r.t, r.l, r.hay]); });
    });
    var sheets = [['Season', season], ['Rounds', rounds], ['Lineups', lineups], ['Matches', matches], ['Standings', standings]];

    var NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', HDR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    var RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    var files = [
      { name: '[Content_Types].xml', text: HDR + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { name: '_rels/.rels', text: HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + RELS + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: HDR + '<workbook ' + NS + ' xmlns:r="' + RELS + '"><sheets>' +
        sheets.map(function (s, i) { return '<sheet name="' + s[0] + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + RELS + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + RELS + '/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: HDR + '<styleSheet ' + NS + '><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
    ];
    sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: sheetXml(s[1]) }); });

    download(zip(files), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', fileBase() + '.xlsx');
  }

  UI.exporter = { pdf: pdf, xlsx: xlsx };
})(FW.ui);

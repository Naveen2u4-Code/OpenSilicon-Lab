/* The Python Arcade: levels where the learner's real Python moves Bit Bot. Needs runtime.js, cells.js
   (PyEd), arcade-levels.js and python-course.js. Mount point: <div id="arcade"></div>.
   Progress is kept in localStorage "pyarcade:v1": { lv: { "1-2": { stars, done, hint, code } } }. */
(function () {
  "use strict";
  var A = window.ARCADE, C = window.PYCOURSE, KEY = "pyarcade:v1", CELL = 52;
  var SVGNS = "http://www.w3.org/2000/svg";

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sv(tag, attrs, parent) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { lv: {} }; } catch (e) { return { lv: {} }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* private mode: progress lasts for this visit only */ } }
  var P = load();
  function rec(id) { return P.lv[id] || (P.lv[id] = { stars: 0, done: false, hint: false, code: null }); }

  function published(n) {
    var ok = false;
    C.phases.forEach(function (ph) { ph.lessons.forEach(function (l) { if (l.n === n && l.page) ok = true; }); });
    return ok;
  }
  function playable(L) { return !!((L.grid || L.kind) && published(L.lesson)); }
  function pid(n) { return "P" + String(n).padStart(2, "0"); }
  function codeLines(src) { return src.split("\n").filter(function (l) { return l.trim() && !/^\s*#/.test(l); }).length; }
  function xp() { var t = 0; for (var k in P.lv) if (P.lv[k].done) t += 50 + 25 * P.lv[k].stars; return t; }

  // Python that defines Bit Bot's commands for one level. It runs before the learner's code.
  function botSetup(L, v) {
    var g = gridOf(L, v), world = { w: g.w, h: g.h, x: g.bot[0], y: g.bot[1], d: g.bot[2], pads: g.pads, blocks: g.blocks, moves: 0 };
    return [
      "import json as _json",
      "class BumpError(Exception):",
      "    '''Bit Bot hit the edge of the die or a keep-out area.'''",
      "_S = _json.loads(" + JSON.stringify(JSON.stringify(world)) + ")",
      "_DIR = {'E': (1, 0), 'S': (0, 1), 'W': (-1, 0), 'N': (0, -1)}",
      "def _ahead():",
      "    dx, dy = _DIR[_S['d']]",
      "    return _S['x'] + dx, _S['y'] + dy",
      "def _free(x, y):",
      "    return 0 <= x < _S['w'] and 0 <= y < _S['h'] and [x, y] not in _S['blocks']",
      "def move():",
      "    '''Roll one square forward.'''",
      "    nx, ny = _ahead()",
      "    if not (0 <= nx < _S['w'] and 0 <= ny < _S['h']):",
      "        _emit('bump', nx, ny); raise BumpError('Bit Bot would roll off the edge of the die')",
      "    if [nx, ny] in _S['blocks']:",
      "        _emit('bump', nx, ny); raise BumpError('Bit Bot bumped into the keep-out area')",
      "    _S['moves'] += 1",
      "    if _S['moves'] > 1000: raise RuntimeError('more than 1000 moves: is Bit Bot going round in circles?')",
      "    _S['x'], _S['y'] = nx, ny",
      "    _emit('move', nx, ny)",
      "def turn_left():",
      "    '''Turn a quarter turn to the left.'''",
      "    _S['d'] = {'E': 'N', 'N': 'W', 'W': 'S', 'S': 'E'}[_S['d']]",
      "    _emit('turn', _S['d'])",
      "def turn_right():",
      "    '''Turn a quarter turn to the right.'''",
      "    _S['d'] = {'E': 'S', 'S': 'W', 'W': 'N', 'N': 'E'}[_S['d']]",
      "    _emit('turn', _S['d'])",
      "def probe():",
      "    '''Touch the square below with the probe needle. True on a pad.'''",
      "    ok = [_S['x'], _S['y']] in _S['pads']",
      "    _emit('probe', _S['x'], _S['y'], ok)",
      "    return ok",
      "def say(*words):",
      "    '''Show the words in a speech bubble.'''",
      "    _emit('say', ' '.join(str(w) for w in words))",
      "def front_is_clear():",
      "    '''True if Bit Bot can move forward.'''",
      "    return _free(*_ahead())",
      "def on_pad():",
      "    '''True if Bit Bot is standing on a pad.'''",
      "    return [_S['x'], _S['y']] in _S['pads']"
    ].join("\n");
  }
  // a level's starting variables (values are written as Python source, e.g. "0b1000_0010"), then Bit Bot if the level has a grid
  // a variant may bring its own die layout in "$grid"; keys starting with $ are not Python variables
  function gridOf(L, v) { return (v && v.$grid) || L.grid; }
  // a variant's "$files" (World 3) are put in an empty folder before the run
  function putFiles(files) {
    return ["import os as _os, shutil as _sh, json as _js", "_os.chdir('/')", "_sh.rmtree('/home/pyodide/level', ignore_errors=True)", "_os.makedirs('/home/pyodide/level')", "_os.chdir('/home/pyodide/level')",
      "for _n, _t in _js.loads(" + JSON.stringify(JSON.stringify(files)) + ").items():",
      "    with open(_n, 'w', encoding='utf-8', newline='') as _f: _f.write(_t)"].join("\n");
  }
  function setup(L, v) {
    var vars = Object.keys(v || {}).filter(function (k) { return k.charAt(0) !== "$"; }).map(function (k) { return k + " = " + (typeof v[k] === "string" ? v[k] : JSON.stringify(v[k])); }).join("\n");
    // L.pre: extra Python for this level only, after Bit Bot is set up (e.g. "del turn_right");
    // L.post: extra Python after the variables are set (e.g. wrap a list so that every read is counted and shown)
    return (v && v.$files ? putFiles(v.$files) + "\n" : "") + (L.grid ? botSetup(L, v) + "\n" : "") + (L.pre ? L.pre + "\n" : "") + vars + (L.post ? "\n" + L.post : "");
  }
  // after the program: report the variables the checks look at
  function teardown(L) {
    var names = [];
    (L.checks || []).forEach(function (c) { if ((c.t === "var" || c.t === "route") && names.indexOf(c.name) < 0) names.push(c.name); });
    return (L.after ? L.after + "\n" : "") + names.map(function (n) {
      return "_v = globals().get(" + JSON.stringify(n) + ", '__missing__')\n_emit('var', " + JSON.stringify(n) + ", _v if isinstance(_v, (int, float, str, bool)) else repr(_v))";
    }).concat((L.checks || []).filter(function (c) { return c.t === "json"; }).map(function (c) {
      return "try:\n    with open(" + JSON.stringify(c.name) + ", encoding='utf-8') as _f: _emit('file', " + JSON.stringify(c.name) + ", _f.read())\nexcept OSError:\n    _emit('file', " + JSON.stringify(c.name) + ", None)";
    })).join("\n");
  }

  // ---------------------------------------------------------------- board
  function Board(svgHost) {
    var b = {}, g, botG, trail, padMarks = {}, bubble, bubbleT, L;
    var ANG = { E: 0, S: 90, W: 180, N: 270 };
    var G0;
    b.draw = function (lv, v) {
      L = lv; var G = G0 = gridOf(lv, v), W = G.w * CELL, H = G.h * CELL;
      svgHost.innerHTML = "";
      var s = sv("svg", { viewBox: "-6 -6 " + (W + 12) + " " + (H + 12), width: "100%", role: "img", "aria-label": "The level's die: a grid with Bit Bot, pads and keep-out areas" }, svgHost);
      s.style.maxHeight = "380px";
      var defs = sv("defs", {}, s), pat = sv("pattern", { id: "ko", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
      sv("rect", { width: 8, height: 8, fill: "#1b2040" }, pat); sv("line", { x1: 0, y1: 0, x2: 0, y2: 8, stroke: "#39406a", "stroke-width": 3 }, pat);
      sv("rect", { x: -6, y: -6, width: W + 12, height: H + 12, rx: 12, fill: "#14182a" }, s);
      for (var x = 0; x <= G.w; x++) sv("line", { x1: x * CELL, y1: 0, x2: x * CELL, y2: H, stroke: "#262c48" }, s);
      for (var y = 0; y <= G.h; y++) sv("line", { x1: 0, y1: y * CELL, x2: W, y2: y * CELL, stroke: "#262c48" }, s);
      G.blocks.forEach(function (c) { sv("rect", { x: c[0] * CELL + 1, y: c[1] * CELL + 1, width: CELL - 2, height: CELL - 2, fill: "url(#ko)" }, s); });
      padMarks = {};
      G.pads.forEach(function (c) {
        sv("rect", { x: c[0] * CELL + 11, y: c[1] * CELL + 11, width: CELL - 22, height: CELL - 22, rx: 4, fill: "#e5b80b" }, s);
        var t = sv("text", { x: c[0] * CELL + CELL / 2, y: c[1] * CELL + CELL / 2 + 6, "text-anchor": "middle", "font-size": 18, "font-weight": 800, fill: "#14532d", opacity: 0 }, s);
        t.textContent = "✓"; padMarks[c[0] + "," + c[1]] = t;
      });
      trail = sv("polyline", { points: "", fill: "none", stroke: "#7aa2ff", "stroke-width": 2.5, "stroke-dasharray": "6 5", opacity: 0.8 }, s);
      g = sv("g", {}, s); g.style.transition = "transform 0.2s ease";
      botG = sv("g", {}, g); botG.style.transition = "transform 0.2s ease";
      sv("circle", { r: 17, fill: "#7aa2ff" }, botG);
      sv("rect", { x: 3, y: -9, width: 11, height: 18, rx: 4, fill: "#14182a" }, botG);
      sv("circle", { cx: 9, cy: -4, r: 2.2, fill: "#8fe0b8" }, botG); sv("circle", { cx: 9, cy: 4, r: 2.2, fill: "#8fe0b8" }, botG);
      sv("path", { d: "M17 0 L24 -5 L24 5 Z", fill: "#7aa2ff" }, botG);
      bubble = sv("g", { opacity: 0 }, s);
      sv("rect", { x: 0, y: 0, width: 10, height: 26, rx: 7, fill: "#fff" }, bubble);
      bubbleT = sv("text", { x: 8, y: 17, "font-size": 13, fill: "#14182a", "font-family": "system-ui, sans-serif" }, bubble);
      b.reset();
    };
    b.reset = function () {
      var G = G0; b.x = G.bot[0]; b.y = G.bot[1]; b.d = G.bot[2]; b.ang = ANG[b.d]; b.pts = [[b.x, b.y]]; b.probed = {};
      Object.keys(padMarks).forEach(function (k) { padMarks[k].setAttribute("opacity", 0); });
      bubble.setAttribute("opacity", 0);
      place(true);
    };
    function place(now) {
      var tr = "translate(" + (b.x * CELL + CELL / 2) + "px," + (b.y * CELL + CELL / 2) + "px)";
      if (now) { g.style.transition = botG.style.transition = "none"; }
      g.style.transform = tr; botG.style.transform = "rotate(" + b.ang + "deg)";
      if (now) { g.getBoundingClientRect(); g.style.transition = botG.style.transition = "transform 0.2s ease"; }
      trail.setAttribute("points", b.pts.map(function (p) { return (p[0] * CELL + CELL / 2) + "," + (p[1] * CELL + CELL / 2); }).join(" "));
    }
    b.apply = function (ev) {
      var k = ev[0];
      if (k === "move") { b.x = ev[1]; b.y = ev[2]; b.pts.push([b.x, b.y]); place(); }
      else if (k === "turn") {
        var target = ANG[ev[1]], diff = ((target - b.ang) % 360 + 540) % 360 - 180;   // shortest way round
        b.ang += diff; b.d = ev[1]; place();
      } else if (k === "probe") {
        if (ev[3]) { b.probed[ev[1] + "," + ev[2]] = 1; padMarks[ev[1] + "," + ev[2]].setAttribute("opacity", 1); }
        botG.animate([{ transform: "rotate(" + b.ang + "deg) scale(1)" }, { transform: "rotate(" + b.ang + "deg) scale(0.8)" }, { transform: "rotate(" + b.ang + "deg) scale(1)" }], { duration: 220 });
      } else if (k === "bump") {
        g.animate([{ transform: g.style.transform + " translateX(0)" }, { transform: g.style.transform + " translateX(-4px)" }, { transform: g.style.transform + " translateX(4px)" }, { transform: g.style.transform + " translateX(0)" }], { duration: 260, iterations: 2 });
      } else if (k === "say") {
        bubbleT.textContent = ev[1].length > 40 ? ev[1].slice(0, 39) + "…" : ev[1];
        var w = bubbleT.getComputedTextLength() + 16, bx = Math.min(Math.max(b.x * CELL + CELL / 2 - w / 2, -4), G0.w * CELL - w + 4), by = b.y * CELL - 22;
        bubble.firstChild.setAttribute("width", w);
        bubble.setAttribute("transform", "translate(" + bx + "," + Math.max(by, -4) + ")"); bubble.setAttribute("opacity", 1);
      }
    };
    return b;
  }

  // ---------------------------------------------------------------- boards for calculation levels
  function num(x) { return typeof x === "number" ? x : Number(String(x).replace(/_/g, "")); }
  function expectedOf(L, name, vi) {
    var c = (L.checks || []).filter(function (c) { return (c.t === "var" || c.t === "expect") && c.name === name; })[0];
    return c ? c.values[Math.min(vi || 0, c.values.length - 1)] : undefined;
  }

  // a register drawn bit by bit: start value, target and the learner's result (L.reg names the variable)
  function RegBoard(host) {
    var b = {}, L, n, mask, target, yours, note;
    function row(label, val, cls) {
      var h = '<div class="pa-rrow ' + (cls || "") + '"><span class="pa-rlab">' + label + "</span>";
      for (var i = n - 1; i >= 0; i--) {
        var bit = val == null ? "" : (val >> i) & 1, ok = val != null && cls === "yours" ? (bit === ((target >> i) & 1) ? " ok" : " bad") : "";
        h += '<span class="pa-rbit' + ok + (bit === 1 ? " one" : "") + '">' + bit + "</span>";
      }
      return h + '<span class="pa-rval">' + (val == null ? "" : "0x" + (val >>> 0).toString(16).toUpperCase().padStart(Math.ceil(n / 4), "0")) + "</span></div>";
    }
    b.draw = function (lv, v) {
      L = lv; n = L.bits || 8; mask = Math.pow(2, n) - 1;
      var start = num(v[L.reg]); target = expectedOf(L, L.reg, 0);
      var names = "", nums = "";
      for (var i = n - 1; i >= 0; i--) {
        names += '<span class="pa-rname">' + ((L.names && L.names[i]) || "") + "</span>";
        nums += '<span class="pa-rnum">' + i + "</span>";
      }
      host.innerHTML = '<div class="pa-reg"><div class="pa-rtitle">' + esc(L.reg) + " · " + n + "-bit register</div>" +
        '<div class="pa-rrow"><span class="pa-rlab"></span>' + names + '<span class="pa-rval"></span></div>' +
        '<div class="pa-rrow"><span class="pa-rlab">bit</span>' + nums + '<span class="pa-rval"></span></div>' +
        row("start", start) + row("target", target, "target") + '<div class="pa-ryours">' + row("yours", null, "yours") + "</div>" +
        '<div class="pa-rnote"></div></div>';
      yours = host.querySelector(".pa-ryours"); note = host.querySelector(".pa-rnote");
    };
    b.reset = function () { yours.innerHTML = row("yours", null, "yours"); note.textContent = ""; };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.reg) return;
      var v = ev[2];
      if (typeof v !== "number" || v !== Math.floor(v)) { note.textContent = L.reg + " is " + (v === "__missing__" ? "not defined" : "not a whole number: " + v); return; }
      yours.innerHTML = row("yours", v & mask, "yours");
      note.textContent = v < 0 ? L.reg + " = " + v + " is negative: ~ flipped every bit of Python's unlimited integer. Mask it: & 0x" + mask.toString(16).toUpperCase() :
        v > mask ? L.reg + " = " + v + " has bits above bit " + (n - 1) + "; a real " + n + "-bit register would lose them." :
        v === target ? "Matches the target." : "";
    };
    return b;
  }

  // a die of w × h squares with a pad on every edge square; the learner computes how many
  function DieBoard(host) {
    var b = {}, L, cap, want;
    b.draw = function (lv, v) {
      L = lv; var w = num(v.w), h = num(v.h), C = 34, W = w * C, H = h * C;
      want = expectedOf(L, L.show || "pads", 0);
      var s = '<svg viewBox="-6 -6 ' + (W + 12) + " " + (H + 12) + '" width="100%" style="max-height:330px" role="img" aria-label="A die of ' + w + " by " + h + ' squares with pads on its edge">' +
        '<rect x="-6" y="-6" width="' + (W + 12) + '" height="' + (H + 12) + '" rx="10" fill="#14182a"/>';
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        s += edge ? '<rect x="' + (x * C + 5) + '" y="' + (y * C + 5) + '" width="' + (C - 10) + '" height="' + (C - 10) + '" rx="3" fill="#e5b80b"/>' :
          '<rect x="' + (x * C + 1) + '" y="' + (y * C + 1) + '" width="' + (C - 2) + '" height="' + (C - 2) + '" fill="#1b2040"/>';
      }
      if (w > 2 && h > 2) s += '<text x="' + W / 2 + '" y="' + (H / 2 + 5) + '" text-anchor="middle" fill="#6b7397" font-size="13" font-family="monospace">core</text>';
      host.innerHTML = s + '</svg><div class="pa-diecap"><span>w = ' + w + ", h = " + h + '</span><span class="pa-dieres"></span></div>';
      cap = host.querySelector(".pa-dieres");
    };
    b.reset = function () { cap.textContent = ""; cap.className = "pa-dieres"; };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== (L.show || "pads")) return;
      var v = ev[2];
      cap.textContent = v === "__missing__" ? "no variable " + ev[1] + " yet" : "your " + ev[1] + " = " + v;
      cap.className = "pa-dieres " + (v === want ? "ok" : "bad");
    };
    return b;
  }

  // a variant value is Python source: "\"N\"" is the text N, "0b1010" a number
  function pyval(x) { return typeof x === "string" && /^["']/.test(x) ? x.slice(1, -1) : num(x); }

  // a serial line: the bit string drawn as a waveform, cut into bytes; the decoded text appears under each byte
  function SignalBoard(host) {
    var b = {}, L, bits, out, want, T = 22, X0 = 10;
    b.draw = function (lv, v) {
      L = lv; bits = String(pyval(v[L.sig])); want = String(expectedOf(L, L.show, 0));
      var W = X0 * 2 + bits.length * T, H = 128, hi = 40, lo = 72, d = "M" + X0 + " " + (bits[0] === "1" ? hi : lo);
      for (var i = 0; i < bits.length; i++) {
        var y = bits[i] === "1" ? hi : lo, x = X0 + i * T;
        d += " L" + x + " " + y + " L" + (x + T) + " " + y;
      }
      var s = '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Waveform of the received bits">' +
        '<rect width="' + W + '" height="' + H + '" rx="10" fill="#14182a"/>';
      for (var k = 0; k <= bits.length; k += 8) s += '<line x1="' + (X0 + k * T) + '" y1="14" x2="' + (X0 + k * T) + '" y2="' + (H - 8) + '" stroke="#3a4268" stroke-dasharray="4 4"/>';
      for (i = 0; i < bits.length; i++) s += '<text x="' + (X0 + i * T + T / 2) + '" y="28" text-anchor="middle" font-size="12" font-family="monospace" fill="#9aa3c7">' + bits[i] + "</text>";
      s += '<path d="' + d + '" fill="none" stroke="#7aa2ff" stroke-width="2.5"/>';
      for (k = 0; k < bits.length / 8; k++) s += '<text class="pa-sigch" data-k="' + k + '" x="' + (X0 + (k * 8 + 4) * T) + '" y="104" text-anchor="middle" font-size="20" font-weight="800" font-family="monospace" fill="#3a4268">?</text>';
      host.innerHTML = s + '</svg><div class="pa-diecap"><span>bits = "' + esc(bits) + '"</span><span class="pa-dieres"></span></div>';
      out = host.querySelector(".pa-dieres");
    };
    b.reset = function () {
      out.textContent = ""; out.className = "pa-dieres";
      [].forEach.call(host.querySelectorAll(".pa-sigch"), function (t) { t.textContent = "?"; t.setAttribute("fill", "#3a4268"); });
    };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2], text = typeof v === "string" ? v : null;
      out.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + (text != null ? '"' + text + '"' : v);
      out.className = "pa-dieres " + (v === want ? "ok" : "bad");
      [].forEach.call(host.querySelectorAll(".pa-sigch"), function (t) {
        var k = +t.dataset.k, c = text != null ? text.charAt(k) : "";
        t.textContent = c ? c : "?";
        t.setAttribute("fill", c && c === want.charAt(k) ? "#5fd39a" : c ? "#ff9b85" : "#3a4268");
      });
    };
    return b;
  }

  // a die with 16 pads on each side; the pad at (side, index) is the one to label
  function PadBoard(host) {
    var b = {}, L, res, want, lab, P = 16;
    b.draw = function (lv, v) {
      L = lv; want = expectedOf(L, L.show, 0);
      var side = pyval(v.side), idx = pyval(v.index), C = 20, S = P * C, M = 40, W = S + 2 * M;
      var s = '<svg viewBox="0 0 ' + W + " " + W + '" width="100%" style="max-height:340px" role="img" aria-label="A die with pads on four sides; one pad is highlighted">' +
        '<rect width="' + W + '" height="' + W + '" rx="10" fill="#14182a"/><rect x="' + M + '" y="' + M + '" width="' + S + '" height="' + S + '" fill="#1b2040" stroke="#3a4268"/>';
      var hx = 0, hy = 0;
      ["N", "E", "S", "W"].forEach(function (sd) {
        for (var i = 0; i < P; i++) {
          var x = sd === "N" || sd === "S" ? M + i * C : sd === "W" ? M - C + 2 : M + S - 2,
              y = sd === "E" || sd === "W" ? M + i * C : sd === "N" ? M - C + 2 : M + S - 2, on = sd === side && i === idx;
          if (on) { hx = x + C / 2; hy = y + C / 2; }
          s += '<rect x="' + (x + 3) + '" y="' + (y + 3) + '" width="' + (C - 6) + '" height="' + (C - 6) + '" rx="2" fill="' + (on ? "#ff7a45" : "#e5b80b") + '"' + (on ? ' stroke="#fff" stroke-width="2"' : ' opacity="0.55"') + "/>";
        }
        var tx = sd === "N" || sd === "S" ? M + S / 2 : sd === "W" ? 14 : W - 14, ty = sd === "E" || sd === "W" ? M + S / 2 : sd === "N" ? 14 : W - 8;
        s += '<text x="' + tx + '" y="' + ty + '" text-anchor="middle" font-size="12" font-weight="700" fill="#9aa3c7" font-family="monospace">' + sd + "</text>";
      });
      var lx = Math.min(Math.max(hx, M + 70), W - M - 70), ly = Math.min(Math.max(hy + (side === "N" ? 34 : side === "S" ? -26 : 4), M + 22), W - M - 12);
      s += '<line x1="' + hx + '" y1="' + hy + '" x2="' + lx + '" y2="' + (ly - 6) + '" stroke="#ff7a45" stroke-dasharray="3 3"/>' +
        '<text class="pa-padlab" x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="15" font-weight="800" font-family="monospace" fill="#3a4268">?</text>';
      host.innerHTML = s + '</svg><div class="pa-diecap"><span>side = ' + esc(v.side) + ", index = " + idx + ", net = " + esc(v.net) + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres"); lab = host.querySelector(".pa-padlab");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; lab.textContent = "?"; lab.setAttribute("fill", "#3a4268"); };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2], ok = v === want;
      lab.textContent = v === "__missing__" ? "?" : String(v);
      lab.setAttribute("fill", ok ? "#5fd39a" : "#ff9b85");
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + (typeof v === "string" ? '"' + v + '"' : v);
      res.className = "pa-dieres " + (ok ? "ok" : "bad");
    };
    return b;
  }

  // World 2: a wafer. A list of delays is drawn as numbered dies; a list of rows as a round wafer map.
  // The learner's answer (L.show) is drawn on it: chosen dies outlined (with their rank for L.rank), or the worst row marked.
  function WaferBoard(host) {
    var b = {}, L, data, map, want, res, svgEl, C = 46;
    function parse(x) { try { return JSON.parse(String(x).replace(/'/g, '"')); } catch (e) { return null; } }
    function pos(i) { return map ? null : [(i % 8) * C, Math.floor(i / 8) * C]; }
    b.draw = function (lv, v) {
      L = lv; data = parse(v[L.list]) || []; map = Array.isArray(data[0]); want = expectedOf(L, L.show, 0);
      var W, H, s = "";
      if (map) {
        var n = data.length, m = data[0].length, c = 34; W = m * c + 70; H = n * c + 12;
        s += '<circle cx="' + (m * c / 2 + 6) + '" cy="' + (H / 2) + '" r="' + (Math.max(m, n) * c / 2 + 3) + '" fill="#232a4d" stroke="#3a4268"/>';
        data.forEach(function (row, y) {
          row.forEach(function (d, x) {
            if (d === ".") return;
            s += '<rect x="' + (x * c + 8) + '" y="' + (y * c + 8) + '" width="' + (c - 4) + '" height="' + (c - 4) + '" rx="3" fill="' + (d === "P" ? "#1f9d6b" : "#c2410c") + '"/>' +
              '<text x="' + (x * c + 6 + c / 2) + '" y="' + (y * c + 6 + c / 2 + 5) + '" text-anchor="middle" font-size="13" font-weight="700" font-family="monospace" fill="#fff">' + d + "</text>";
          });
          s += '<text class="pa-wrow" data-r="' + y + '" x="' + (m * c + 30) + '" y="' + (y * c + 6 + c / 2 + 5) + '" font-size="12" font-family="monospace" fill="#6b7397">row ' + y + "</text>";
        });
        s += '<rect class="pa-wmark" x="4" y="0" width="' + (m * c + 62) + '" height="' + c + '" rx="6" fill="none" stroke="#ffd166" stroke-width="2.5" visibility="hidden"/>';
      } else {
        var rows = Math.ceil(data.length / 8); W = Math.min(data.length, 8) * C + 8; H = rows * C + 8;
        data.forEach(function (d, i) {
          var p = pos(i), ok = L.list === "delays" && v.limit != null ? d <= num(v.limit) : true;
          s += '<g class="pa-wdie" data-i="' + i + '"><rect x="' + (p[0] + 6) + '" y="' + (p[1] + 6) + '" width="' + (C - 6) + '" height="' + (C - 6) + '" rx="4" fill="#1b2040" stroke="#3a4268" stroke-width="2"/>' +
            '<text x="' + (p[0] + 10) + '" y="' + (p[1] + 18) + '" font-size="9" font-family="monospace" fill="#6b7397">' + i + "</text>" +
            '<text x="' + (p[0] + 3 + C / 2) + '" y="' + (p[1] + 6 + C / 2 + 6) + '" text-anchor="middle" font-size="12" font-weight="700" font-family="monospace" fill="' + (ok ? "#dfe3f5" : "#9aa3c7") + '">' + d + "</text>" +
            '<text class="pa-wrank" x="' + (p[0] + C - 4) + '" y="' + (p[1] + 18) + '" text-anchor="end" font-size="10" font-weight="800" font-family="monospace" fill="#ffd166"></text></g>';
        });
      }
      host.innerHTML = '<svg viewBox="-4 -4 ' + (W + 8) + " " + (H + 8) + '" width="100%" style="max-height:340px" role="img" aria-label="' + (map ? "A wafer map of passed and failed dies" : "The dies of a wafer, numbered, with their measured delays") + '">' +
        '<rect x="-4" y="-4" width="' + (W + 8) + '" height="' + (H + 8) + '" rx="10" fill="#14182a"/>' + s + "</svg>" +
        '<div class="pa-diecap"><span>' + (map ? data.length + " rows × " + data[0].length + " columns" : data.length + " dies" + (v.limit != null ? ", limit = " + esc(v.limit) + " ns" : "")) + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres"); svgEl = host.querySelector("svg");
    };
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres";
      [].forEach.call(svgEl.querySelectorAll(".pa-wdie rect"), function (r) { r.setAttribute("stroke", "#3a4268"); });
      [].forEach.call(svgEl.querySelectorAll(".pa-wrank"), function (t) { t.textContent = ""; });
      var mk = svgEl.querySelector(".pa-wmark"); if (mk) mk.setAttribute("visibility", "hidden");
    };
    b.apply = function (ev) {
      if (ev[0] !== "var") return;
      var v = ev[2];
      if (map) {
        if (ev[1] === "yield_pct" && v !== "__missing__") res.textContent = "yield_pct = " + v + "  ";
        if (ev[1] !== L.show) return;
        var mk = svgEl.querySelector(".pa-wmark");
        if (typeof v === "number" && v >= 0 && v < data.length) {
          mk.setAttribute("y", v * 34 + 6); mk.setAttribute("visibility", "visible"); mk.setAttribute("stroke", v === want ? "#5fd39a" : "#ff9b85");
        }
        res.textContent += v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + v;
        res.className = "pa-dieres " + (v === want ? "ok" : "bad");
        return;
      }
      if (ev[1] !== L.show) return;
      var got = typeof v === "string" ? parse(v) : null, should = parse(want) || [];
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + v;
      res.className = "pa-dieres " + (v === want ? "ok" : "bad");
      if (!Array.isArray(got)) return;
      [].forEach.call(svgEl.querySelectorAll(".pa-wdie"), function (g) {
        var i = +g.dataset.i, mine = got.indexOf(i), right = should.indexOf(i);
        g.querySelector("rect").setAttribute("stroke", mine >= 0 ? (right >= 0 && (!L.rank || right === mine) ? "#5fd39a" : "#ff9b85") : right >= 0 ? "#ffd166" : "#3a4268");
        g.querySelector(".pa-wrank").textContent = L.rank && mine >= 0 ? "#" + (mine + 1) : "";
      });
    };
    return b;
  }

  // ---------------------------------------------------------------- the game
  // World 2, P07: a netlist. Each cell is a card with its inputs on the left and its output on the right.
  // The learner's answer (L.show) is drawn on it: a net name or a list of nets is outlined wherever it appears,
  // and a cell type (L.show "top") outlines every cell of that type. Green: right; red: wrong; yellow: what was missed.
  function NetBoard(host) {
    var b = {}, L, cells, want, res, root;
    function parse(x) { try { return JSON.parse(String(x).replace(/'/g, '"')); } catch (e) { return null; } }
    function chip(n) { return '<span class="pa-net" data-net="' + esc(n) + '">' + esc(n) + "</span>"; }
    b.draw = function (lv, v) {
      L = lv; cells = parse(v[L.net]) || {}; want = expectedOf(L, L.show, 0);
      var names = Object.keys(cells);
      var h = names.map(function (k) {
        var c = cells[k], type = typeof c === "string" ? c : c.length === 3 && Array.isArray(c[1]) ? c[0] : "",
          ins = typeof c === "string" ? null : Array.isArray(c[1]) ? c[1] : c, out = Array.isArray(c) && c.length === 3 && Array.isArray(c[1]) ? c[2] : null;
        return '<div class="pa-cell" data-type="' + esc(type) + '"><div class="pa-ch"><b>' + esc(k) + "</b>" + (type ? "<span>" + esc(type) + "</span>" : "") + "</div>" +
          (ins ? '<div class="pa-pins"><span class="pa-ins">' + ins.map(chip).join("") + "</span>" + (out ? '<span class="pa-arrow">→</span><span class="pa-out">' + chip(out) + "</span>" : "") + "</div>" : "") + "</div>";
      }).join("");
      var extra = Object.keys(v).filter(function (k) { return k !== L.net && k.charAt(0) !== "$"; }).map(function (k) {
        var t = String(v[k]);   // a long lookup table is cut short in the caption
        return k + " = " + esc(t.length > 40 ? t.slice(0, 34) + " …" + t.slice(-1) : t);
      }).join(" · ");
      host.innerHTML = '<div class="pa-netlist" role="img" aria-label="The netlist: one card per cell, with its input and output nets">' + h + "</div>" +
        '<div class="pa-diecap"><span>' + names.length + " cells" + (extra ? " · " + extra : "") + '</span><span class="pa-dieres"></span></div>';
      root = host.querySelector(".pa-netlist"); res = host.querySelector(".pa-dieres");
    };
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres";
      [].forEach.call(root.querySelectorAll(".mk-ok, .mk-bad, .mk-miss"), function (e) { e.classList.remove("mk-ok", "mk-bad", "mk-miss"); });
    };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2], ok = typeof v === "number" ? Math.abs(v - want) < 1e-9 : v === want;
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + (typeof v === "string" && L.show !== "floating" ? '"' + v + '"' : v);
      res.className = "pa-dieres " + (ok ? "ok" : "bad");
      if (v === "__missing__") return;
      // a set instead of a list still gets its nets marked: {'a', 'b'} is read as ['a', 'b']
      var got = L.show === "floating" ? parse(typeof v === "string" && v.charAt(0) === "{" ? "[" + v.slice(1, -1) + "]" : v) : [v], should = L.show === "floating" ? parse(want) || [] : [want];
      if (!Array.isArray(got)) return;
      var sel = L.show === "top" ? ".pa-cell" : ".pa-net", attr = L.show === "top" ? "type" : "net";
      [].forEach.call(root.querySelectorAll(sel), function (e) {
        var x = e.dataset[attr], mine = got.indexOf(x) >= 0, right = should.indexOf(x) >= 0;
        var cls = mine ? (right ? "mk-ok" : "mk-bad") : right ? "mk-miss" : "";
        if (cls) e.classList.add(cls);
      });
    };
    return b;
  }

  // World 2, P08: a queue of jobs. L.list is drawn as cards in submission order ("next" events as small
  // markers). A list answer (the run order) puts #1, #2, ... on the cards: green where the position is right.
  // A number answer (the makespan) draws the licences as a Gantt chart, with the learner's minute marked.
  function JobBoard(host) {
    var b = {}, L, items, want, res, root, gantt, lic;
    function parse(x) { try { return JSON.parse(String(x).replace(/'/g, '"').replace(/\(/g, "[").replace(/\)/g, "]")); } catch (e) { return null; } }
    function nameOf(it) { return Array.isArray(it) ? it[0] : it; }
    b.draw = function (lv, v) {
      L = lv; items = parse(v[L.list]) || []; want = expectedOf(L, L.show, 0); lic = v.licences != null ? num(v.licences) : 1;
      var h = items.map(function (it, i) {
        if (it === "next") return '<div class="pa-job next" title="the licence is free: the front job gets it">next ▸</div>';
        var name = nameOf(it), extra = Array.isArray(it) ? (L.show === "order" ? "priority " + it[1] : it[1] + " min") : "";
        return '<div class="pa-job" data-name="' + esc(name) + '"><span class="pa-jrank"></span><b>' + esc(name) + "</b>" + (extra ? "<small>" + esc(extra) + "</small>" : "") + "</div>";
      }).join("");
      host.innerHTML = '<div class="pa-jobs" role="img" aria-label="The job queue, in the order the jobs were submitted">' + h + '</div><div class="pa-gantt"></div>' +
        '<div class="pa-diecap"><span>' + (L.list === "events" ? items.length + " events" : items.length + " jobs") + (v.licences != null ? " · licences = " + esc(v.licences) : "") + '</span><span class="pa-dieres"></span></div>';
      root = host.querySelector(".pa-jobs"); gantt = host.querySelector(".pa-gantt"); res = host.querySelector(".pa-dieres");
    };
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres"; gantt.innerHTML = "";
      [].forEach.call(root.querySelectorAll(".pa-job"), function (e) { e.classList.remove("mk-ok", "mk-bad", "mk-miss"); var r = e.querySelector(".pa-jrank"); if (r) r.textContent = ""; });
    };
    // the right schedule, for the Gantt chart: each job in queue order on the licence that is free first
    function plan() {
      var free = [], out = [];
      for (var k = 0; k < lic; k++) free.push(0);
      items.forEach(function (it) {
        var best = 0;
        for (var k = 1; k < lic; k++) if (free[k] < free[best]) best = k;
        out.push([nameOf(it), best, free[best], free[best] + num(it[1])]);
        free[best] += num(it[1]);
      });
      return out;
    }
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2], ok = typeof v === "number" ? v === want : v === want;
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + v;
      res.className = "pa-dieres " + (ok ? "ok" : "bad");
      if (v === "__missing__") return;
      if (L.show === "makespan") {
        var pl = plan(), end = Math.max.apply(null, pl.map(function (x) { return x[3]; })), span = Math.max(end, typeof v === "number" ? v : 0) || 1;
        var W = 560, x = function (t) { return 70 + (W - 110) * t / span; }, H = 26 * lic + 34, s = "";
        for (var k = 0; k < lic; k++) s += '<text x="4" y="' + (26 * k + 30) + '" class="lab">licence ' + (k + 1) + "</text>";
        pl.forEach(function (j) {
          s += '<rect x="' + x(j[2]) + '" y="' + (26 * j[1] + 14) + '" width="' + Math.max(1, x(j[3]) - x(j[2]) - 2) + '" height="22" rx="4"/>' +
            '<text x="' + (x(j[2]) + 4) + '" y="' + (26 * j[1] + 29) + '">' + esc(j[0]) + "</text>";
        });
        if (typeof v === "number") s += '<line class="' + (ok ? "ok" : "bad") + '" x1="' + x(v) + '" y1="6" x2="' + x(v) + '" y2="' + (H - 12) + '"/><text class="mark ' + (ok ? "ok" : "bad") + '" x="' + x(v) + '" y="' + (H - 1) + '">' + v + " min</text>";
        gantt.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="When each job runs on each licence">' + s + "</svg>";
        return;
      }
      var got = parse(v), should = parse(want) || [];
      if (!Array.isArray(got)) return;
      [].forEach.call(root.querySelectorAll(".pa-job[data-name]"), function (e) {
        var n = e.dataset.name, mine = got.indexOf(n), right = should.indexOf(n);
        e.querySelector(".pa-jrank").textContent = mine >= 0 ? "#" + (mine + 1) : "";
        var cls = mine >= 0 ? (mine === right ? "mk-ok" : "mk-bad") : right >= 0 ? "mk-miss" : "";
        if (cls) e.classList.add(cls);
      });
    };
    return b;
  }

  // World 2, P09: algorithms. L.view "search": the sorted ids as a grid, each probe ("read" event) numbered on it;
  // "bars": a list drawn as bars, redrawn at each write ("set"/"all" events) while the learner's sort runs;
  // "tree": a design hierarchy as an indented tree, with the learner's total and depth below.
  function AlgoBoard(host) {
    var b = {}, L, v0, data, res, box, want;
    function parse(x) { try { return JSON.parse(String(x).replace(/'/g, '"')); } catch (e) { return null; } }
    b.draw = function (lv, v) {
      L = lv; v0 = v; data = parse(v[L.list]); want = expectedOf(L, L.show, 0);
      var h = "", cap = "";
      if (L.view === "search") {
        h = '<div class="pa-ids">' + data.map(function (d, i) { return '<span data-i="' + i + '">' + d + "</span>"; }).join("") + "</div>";
        cap = data.length + " die IDs · target = " + esc(v.target) + " · probes left: 8";
      } else if (L.view === "bars") {
        h = '<div class="pa-bars"></div>';
        cap = data.length + " delays, in ps";
      } else {
        var rows = [];
        (function walk(m, d) {
          rows.push('<div class="pa-mod" style="padding-left:' + (d * 1.3) + 'rem"><span class="pa-tw">' + (d ? "└ " : "") + "</span><b>" + esc(m.name) + "</b> <small>" + m.cells + " cells</small></div>");
          m.subs.forEach(function (sm) { walk(sm, d + 1); });
        })(data, 0);
        h = '<div class="pa-tree">' + rows.join("") + "</div>";
        cap = rows.length + " modules";
      }
      host.innerHTML = h + '<div class="pa-diecap"><span class="pa-cap">' + cap + '</span><span class="pa-dieres"></span></div>';
      box = host.firstChild; res = host.querySelector(".pa-dieres");
      if (L.view === "bars") bars(data, -1);
    };
    function bars(a, hot) {
      var max = Math.max.apply(null, data), min = Math.min.apply(null, data);
      box.innerHTML = a.map(function (x, i) {
        var hgt = 18 + 82 * (x - min) / Math.max(1, max - min);
        return '<div class="pa-bar' + (i === hot ? " hot" : "") + '"><i style="height:' + hgt + '%"></i><small>' + x + "</small></div>";
      }).join("");
    }
    var cur = null, reads = 0;
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres"; reads = 0;
      if (L.view === "search") {
        [].forEach.call(box.children, function (c) { c.className = ""; c.removeAttribute("data-n"); });
        host.querySelector(".pa-cap").textContent = data.length + " die IDs · target = " + v0.target + " · probes left: 8";
      }
      if (L.view === "bars") { cur = data.slice(); bars(cur, -1); }
    };
    b.apply = function (ev) {
      if (L.view === "search" && ev[0] === "read") {
        var c = box.children[ev[1]];
        if (c) { c.className = "rd"; c.setAttribute("data-n", ev[2]); }
        reads = ev[2];
        host.querySelector(".pa-cap").textContent = data.length + " die IDs · target = " + v0.target + " · probes left: " + Math.max(0, 8 - reads);
        return;
      }
      if (L.view === "bars" && (ev[0] === "set" || ev[0] === "all")) {
        if (!cur) cur = data.slice();
        if (ev[0] === "set") cur[ev[1]] = ev[2]; else cur = parse(ev[1]) || cur;
        bars(cur, ev[0] === "set" ? ev[1] : -1);
        return;
      }
      if (ev[0] !== "var") return;
      var v = ev[2];
      if (L.view === "tree") {
        if (ev[1] !== "total" && ev[1] !== "depth") return;
        var w = expectedOf(L, ev[1], 0), ok = v === w;
        res.textContent = (res.textContent ? res.textContent + "  " : "") + (v === "__missing__" ? "no " + ev[1] + " yet" : ev[1] + " = " + v);
        res.className = "pa-dieres " + (ok && res.className.indexOf("bad") < 0 ? "ok" : "bad");
        return;
      }
      if (ev[1] !== L.show) return;
      var good = v === want;
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : (L.view === "bars" ? L.show + (good ? " is sorted" : " is not sorted yet") : L.show + " = " + v);
      res.className = "pa-dieres " + (good ? "ok" : "bad");
      if (L.view === "search" && typeof v === "number" && v >= 0 && box.children[v]) box.children[v].className = good ? "hit" : "miss";
    };
    return b;
  }

  // World 2, P10. Python source for lists, tuples, strings and None, read as JSON.
  function pyjson(x) {
    try { return JSON.parse(String(x).replace(/'/g, '"').replace(/\(/g, "[").replace(/,?\)/g, "]").replace(/\bNone\b/g, "null")); } catch (e) { return null; }
  }
  // what is wrong with a route through the maze of variant v, or "" if it is right (len: the shortest, -1 for none)
  function routeFault(got, v, len, name) {
    if (got === undefined || got === "__missing__") return "Store the route in a variable called " + name + ".";
    var p = pyjson(got), grid = pyjson(v.grid), s = pyjson(v.start), t = pyjson(v.goal);
    if (!Array.isArray(p) || p.some(function (q) { return !Array.isArray(q) || q.length !== 2; })) return name + " must be a list of (row, column) squares.";
    function eq(a, b) { return a[0] === b[0] && a[1] === b[1]; }
    if (len < 0) return p.length ? "There is no route on this die, so " + name + " must be an empty list." : "";
    if (!p.length) return name + " is empty, but there is a route.";
    if (!eq(p[0], s) || !eq(p[p.length - 1], t)) return name + " must begin at start and end at goal; yours goes from (" + p[0].join(", ") + ") to (" + p[p.length - 1].join(", ") + ").";
    for (var i = 0; i < p.length; i++) {
      if (!grid[p[i][0]] || grid[p[i][0]][p[i][1]] !== ".") return name + " goes through (" + p[i].join(", ") + "), which is blocked or off the die.";
      if (i && Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]) !== 1) return name + " jumps from (" + p[i - 1].join(", ") + ") to (" + p[i].join(", ") + "): move one square up, down, left or right.";
    }
    return p.length - 1 > len ? name + " takes " + (p.length - 1) + " steps, but the shortest takes " + len + ". Breadth-first search (a queue) finds it." : "";
  }

  // a graph: the nodes of L.list (a dict of name -> name or None, or name -> list of the names that drive it) on an oval,
  // with arrows. A list answer L.show is marked on it, numbered if L.rank; green: right, red: wrong, yellow: missed.
  function GraphBoard(host) {
    var b = {}, L, want, res, svg;
    b.draw = function (lv, v) {
      L = lv; want = expectedOf(L, L.show, 0);
      var g = pyjson(v[L.list]) || {}, names = Object.keys(g), W = 560, H = 330, at = {}, lines = "", nodes = "";
      names.forEach(function (n, i) { var a = 2 * Math.PI * i / names.length - Math.PI / 2; at[n] = [W / 2 + 225 * Math.cos(a), H / 2 + 128 * Math.sin(a)]; });
      function arrow(a, c) {
        if (!at[a] || !at[c]) return;
        var dx = at[c][0] - at[a][0], dy = at[c][1] - at[a][1], d = Math.hypot(dx, dy) || 1, cut = Math.min(36 / Math.abs(dx || 0.01), 21 / Math.abs(dy || 0.01));
        lines += '<line x1="' + at[a][0] + '" y1="' + at[a][1] + '" x2="' + (at[c][0] - dx * cut) + '" y2="' + (at[c][1] - dy * cut) + '" marker-end="url(#pa-ah)"/>';
      }
      names.forEach(function (n) { if (Array.isArray(g[n])) g[n].forEach(function (d) { arrow(d, n); }); else if (g[n] != null) arrow(n, g[n]); });
      names.forEach(function (n) {
        var x = at[n][0], y = at[n][1];
        nodes += '<g class="pa-gn' + (pyval(v.first) === n ? " first" : "") + '" data-n="' + esc(n) + '"><rect x="' + (x - 31) + '" y="' + (y - 16) + '" width="62" height="32" rx="7"/><text x="' + x + '" y="' + (y + 5) + '">' + esc(n) + '</text><text class="rk" x="' + (x + 40) + '" y="' + (y - 9) + '"></text></g>';
      });
      host.innerHTML = '<svg class="pa-graph" viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="A graph: ' + names.length + ' named boxes joined by arrows"><defs><marker id="pa-ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 Z"/></marker></defs>' + lines + nodes + "</svg>" +
        '<div class="pa-diecap"><span>' + names.length + (v.first ? " flip-flops · first = " + esc(v.first) : " gates · an arrow runs from a gate to one it drives") + '</span><span class="pa-dieres"></span></div>';
      svg = host.querySelector("svg"); res = host.querySelector(".pa-dieres");
    };
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres";
      [].forEach.call(svg.querySelectorAll(".pa-gn"), function (e) { e.classList.remove("mk-ok", "mk-bad", "mk-miss"); e.querySelector(".rk").textContent = ""; });
    };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2], got = pyjson(v), should = pyjson(want) || [];
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + (v === want ? " is right" : " is not right yet");
      res.className = "pa-dieres " + (v === want ? "ok" : "bad");
      if (!Array.isArray(got)) return;
      [].forEach.call(svg.querySelectorAll(".pa-gn"), function (e) {
        var n = e.dataset.n, mine = got.indexOf(n), right = should.indexOf(n), cls = mine >= 0 ? (L.rank ? mine === right : right >= 0) ? "mk-ok" : "mk-bad" : right >= 0 ? "mk-miss" : "";
        if (cls) e.classList.add(cls);
        if (L.rank && mine >= 0) e.querySelector(".rk").textContent = mine + 1;
      });
    };
    return b;
  }

  // the maze router: a grid of "." and "#", S and T, and the learner's path drawn on it as a wire
  function MazeBoard(host) {
    var b = {}, L, v0, want, res, wire, C = 34;
    function xy(q) { return (q[1] * C + C / 2) + "," + (q[0] * C + C / 2); }
    b.draw = function (lv, v) {
      L = lv; v0 = v; want = expectedOf(L, "length", 0);
      var g = pyjson(v.grid), s = pyjson(v.start), t = pyjson(v.goal), W = g[0].length * C, H = g.length * C, h = "";
      g.forEach(function (row, r) { row.split("").forEach(function (x, c) { h += '<rect class="' + (x === "." ? "f" : "b") + '" x="' + (c * C + 1) + '" y="' + (r * C + 1) + '" width="' + (C - 2) + '" height="' + (C - 2) + '"/>'; }); });
      function pin(q, n) { return '<rect class="pin" x="' + (q[1] * C + 5) + '" y="' + (q[0] * C + 5) + '" width="' + (C - 10) + '" height="' + (C - 10) + '" rx="4"/><text x="' + (q[1] * C + C / 2) + '" y="' + (q[0] * C + C / 2 + 6) + '">' + n + "</text>"; }
      host.innerHTML = '<svg class="pa-maze" viewBox="-4 -4 ' + (W + 8) + " " + (H + 8) + '" width="100%" role="img" aria-label="The routing grid, with the start pin S, the goal pin T and blocked squares">' + h + '<polyline points="" pathLength="100"/>' + pin(s, "S") + pin(t, "T") + "</svg>" +
        '<div class="pa-diecap"><span>' + g.length + " rows × " + g[0].length + " columns · start = " + esc(v.start) + " · goal = " + esc(v.goal) + '</span><span class="pa-dieres"></span></div>';
      wire = host.querySelector("polyline"); res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; wire.setAttribute("points", ""); wire.setAttribute("class", ""); };
    b.apply = function (ev) {
      if (ev[0] !== "var") return;
      var v = ev[2];
      if (ev[1] === "length") {
        res.textContent = v === "__missing__" ? "no variable length yet" : "length = " + v;
        res.className = "pa-dieres " + (v === want ? "ok" : "bad");
      }
      if (ev[1] === "path") {
        var p = pyjson(v);
        if (!Array.isArray(p) || !p.every(function (q) { return Array.isArray(q) && q.length === 2; })) return;
        wire.setAttribute("points", p.map(xy).join(" "));
        wire.setAttribute("class", routeFault(v, v0, want, "path") ? "bad" : "ok");
      }
    };
    return b;
  }

  // World 3, P11: the files of the level as sheets of paper, the learner's answer L.show below, and any file the level asks for
  function FileBoard(host) {
    var b = {}, L, want, res, outs;
    function sheet(n, t, cls) { return '<div class="pa-sheet ' + (cls || "") + '"><b>' + esc(n) + "</b><pre>" + (t === "" ? "(empty file)" : esc(t)) + "</pre></div>"; }
    b.draw = function (lv, v) {
      L = lv; want = expectedOf(L, L.show, (L.variants || []).indexOf(v));
      var f = v.$files || {}, names = Object.keys(f);
      host.innerHTML = '<div class="pa-files">' + names.map(function (n) { return sheet(n, f[n]); }).join("") + (names.length ? "" : '<div class="pa-sheet none">the folder is empty</div>') + '<div class="pa-outs"></div></div>' +
        '<div class="pa-diecap"><span>' + names.length + " file" + (names.length === 1 ? "" : "s") + ' in the folder</span><span class="pa-dieres"></span></div>';
      outs = host.querySelector(".pa-outs"); res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; outs.innerHTML = ""; };
    b.apply = function (ev) {
      if (ev[0] === "file") outs.innerHTML = ev[2] == null ? sheet(ev[1], "(you have not written this file yet)", "none") : sheet(ev[1] + " (yours)", ev[2], "mine");
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var v = ev[2];
      res.textContent = v === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + v;
      res.className = "pa-dieres " + (v === want ? "ok" : "bad");
    };
    return b;
  }
  // what is wrong with a JSON file the learner wrote, or ""
  function jsonFault(text, want, name) {
    if (text == null) return "Your program must write a file called " + name + ".";
    var got;
    try { got = JSON.parse(text); } catch (e) { return name + " is not valid JSON. Write it with json.dump()."; }
    function canon(x) { return x && typeof x === "object" && !Array.isArray(x) ? "{" + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ": " + canon(x[k]); }).join(", ") + "}" : Array.isArray(x) ? "[" + x.map(canon).join(", ") + "]" : JSON.stringify(x); }
    return canon(got) === canon(want) ? "" : name + " holds " + canon(got) + ", but it should hold " + canon(want) + ".";
  }

  // World 3, P12: an XOR built from four NANDs, and the truth table the learner's classes give
  function GatesBoard(host) {
    var b = {}, L, res, WANT = [0, 1, 1, 0];
    function nand(x, y, n) { return '<path class="g" d="M' + x + " " + (y - 22) + " h24 a22 22 0 0 1 0 44 h-24 Z\"/><circle class=\"g\" cx=\"" + (x + 51) + '" cy="' + y + '" r="5"/><text x="' + (x + 20) + '" y="' + (y + 5) + '">' + n + "</text>"; }
    function table(t, used) {
      return '<table class="pa-tt"><tr><th>a</th><th>b</th><th>out</th></tr>' + WANT.map(function (w, i) {
        var v = t ? t[i] : null;
        return "<tr><td>" + (i >> 1) + "</td><td>" + (i & 1) + '</td><td class="' + (v == null ? "" : v === w ? "ok" : "bad") + '">' + (v == null ? "?" : esc(v)) + "</td></tr>";
      }).join("") + "</table>";
    }
    b.draw = function (lv) {
      L = lv;
      host.innerHTML = '<div class="pa-gates"><svg viewBox="0 0 400 190" width="100%" role="img" aria-label="Inputs a and b go to NAND 0. Its output goes to NAND 1 with a, and to NAND 2 with b. Their outputs go to NAND 3.">' +
        '<path d="M22 40 H205 M22 150 H205 M50 40 V83 H85 M50 150 V107 H85 M141 95 H175 M175 62 V128 M175 62 H205 M175 128 H205 M261 51 H285 V83 H300 M261 139 H285 V107 H300 M356 95 H390"/>' +
        '<text x="12" y="45">a</text><text x="12" y="155">b</text>' + nand(85, 95, 0) + nand(205, 51, 1) + nand(205, 139, 2) + nand(300, 95, 3) + '</svg><div class="pa-ttbox">' + table(null) + "</div></div>" +
        '<div class="pa-diecap"><span>the numbers are places in the list gates</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; host.querySelector(".pa-ttbox").innerHTML = table(null); };
    b.apply = function (ev) {
      if (ev[0] !== "var") return;
      var v = pyjson(ev[2]);
      if (ev[1] === "table") host.querySelector(".pa-ttbox").innerHTML = table(Array.isArray(v) ? v : null);
      if (ev[1] === "used" && Array.isArray(v)) { res.textContent = "uses of gates 0 to " + (v.length - 1) + ": " + v.join(", "); res.className = "pa-dieres " + (ev[2] === "[4, 4, 4, 4]" ? "ok" : "bad"); }
    };
    return b;
  }

  // World 3, P12: a block of cells, macros and fillers drawn to scale, side by side
  function FloorBoard(host) {
    var b = {}, L, want, res;
    b.draw = function (lv, v) {
      L = lv; want = expectedOf(L, L.show, Math.max(0, (L.variants || []).indexOf(v)));
      var rows = pyjson(v[L.list]) || [], U = 16, x = 0, hmax = 2, s = "";
      rows.forEach(function (r) { hmax = Math.max(hmax, r[0] === "macro" ? r[3] : 2); });
      rows.forEach(function (r) {
        var w = r[2], h = r[0] === "macro" ? r[3] : 2;
        s += '<g class="' + esc(r[0]) + '"><rect x="' + (x * U + 1) + '" y="' + ((hmax - h) * U + 1) + '" width="' + (w * U - 2) + '" height="' + (h * U - 2) + '" rx="2"/><text x="' + ((x + w / 2) * U) + '" y="' + (hmax * U + 12) + '">' + esc(r[1]) + "</text></g>";
        x += w;
      });
      var W = Math.max(x, 20) * U;
      host.innerHTML = '<svg class="pa-floor" viewBox="-6 -6 ' + (W + 12) + " " + (hmax * U + 26) + '" width="100%" role="img" aria-label="The block\'s cells, macros and fillers, drawn to scale"><rect class="bg" x="-6" y="-6" width="' + (W + 12) + '" height="' + (hmax * U + 26) + '" rx="10"/>' + s + "</svg>" +
        '<div class="pa-diecap"><span><i class="pa-key c"></i> cell <i class="pa-key m"></i> macro <i class="pa-key f"></i> filler</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      res.textContent = ev[2] === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + ev[2];
      res.className = "pa-dieres " + (ev[2] === want ? "ok" : "bad");
    };
    return b;
  }

  // World 3, P13: a stream of samples that never ends, drawn as a strip chart while the learner's program takes them one by one
  function StreamBoard(host) {
    var b = {}, L, lim, want, res, plot, n;
    function x(i) { return 14 + i * 13; }
    function y(v) { return 150 - v * 1.35; }
    b.draw = function (lv, v) {
      L = lv; lim = v.limit; want = expectedOf(L, L.show, Math.max(0, (L.variants || []).indexOf(v)));
      host.innerHTML = '<svg class="pa-stream" viewBox="0 0 400 165" width="100%" role="img" aria-label="A strip chart of the samples taken so far, with a line at the limit"><rect class="bg" width="400" height="165" rx="10"/><line x1="0" x2="400" y1="' + y(lim) + '" y2="' + y(lim) + '"/><text x="394" y="' + (y(lim) - 5) + '">limit ' + lim + "</text><g></g></svg>" +
        '<div class="pa-diecap"><span>samples taken: <b class="pa-taken">0</b></span><span class="pa-dieres"></span></div>';
      plot = host.querySelector("g"); res = host.querySelector(".pa-dieres"); b.reset();
    };
    b.reset = function () { n = 0; plot.innerHTML = ""; host.querySelector(".pa-taken").textContent = 0; res.textContent = ""; res.className = "pa-dieres"; };
    b.apply = function (ev) {
      if (ev[0] === "take") {
        n++;
        var c = sv("circle", { cx: x(ev[1]), cy: y(ev[2]), r: 4.5 }, plot);
        sv("line", { x1: x(ev[1]), x2: x(ev[1]), y1: y(0), y2: y(ev[2]) }, plot).setAttribute("class", "stem" + (ev[2] > lim ? " hot" : ""));
        if (ev[2] > lim) c.setAttribute("class", "hot");
        host.querySelector(".pa-taken").textContent = n;
      }
      if (ev[0] === "var" && ev[1] === "taken" && typeof ev[2] === "number") host.querySelector(".pa-taken").textContent = ev[2];
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      res.textContent = ev[2] === "__missing__" ? "no variable " + L.show + " yet" : L.show + " = " + ev[2];
      res.className = "pa-dieres " + (ev[2] === want ? "ok" : "bad");
    };
    return b;
  }

  // World 3, P13: test sites whose contacts fail a few times; a mark for every time the learner's program touches one
  function ProbeBoard(host) {
    var b = {}, L, rows, want, res;
    b.draw = function (lv, v) {
      L = lv; rows = pyjson(String(v.contacts).replace(/\(/g, "[").replace(/\)/g, "]")) || []; want = expectedOf(L, L.show, Math.max(0, (L.variants || []).indexOf(v)));
      host.innerHTML = '<div class="pa-sites">' + rows.map(function (r) { return '<div class="pa-site" data-s="' + esc(r[0]) + '"><b>' + esc(r[0]) + '</b><span class="pa-marks"></span><em></em></div>'; }).join("") + "</div>" +
        '<div class="pa-diecap"><span>✗ no contact &nbsp; ✓ a reading</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () {
      res.textContent = ""; res.className = "pa-dieres";
      [].forEach.call(host.querySelectorAll(".pa-site"), function (d) { d.className = "pa-site"; d.querySelector(".pa-marks").textContent = ""; d.querySelector("em").textContent = ""; });
    };
    b.apply = function (ev) {
      if (ev[0] === "touch") {
        var d = host.querySelector('.pa-site[data-s="' + ev[1] + '"]');
        if (!d) return;
        d.querySelector(".pa-marks").textContent += ev[2] == null ? "✗" : "✓";
        d.className = "pa-site " + (ev[2] == null ? "bad" : "ok");
        if (ev[2] != null) d.querySelector("em").textContent = ev[2] + " V";
      }
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      res.textContent = ev[2] === "__missing__" ? "no list " + L.show + " yet" : ev[2] === want ? L.show + ": all right" : L.show + ": not right yet";
      res.className = "pa-dieres " + (ev[2] === want ? "ok" : "bad");
    };
    return b;
  }

  // World 3, P14: labels to catch or leave alone with one regular expression
  function HuntBoard(host) {
    var b = {}, L, all, want, res;
    b.draw = function (lv, v) {
      L = lv; all = pyjson(v.labels) || []; want = pyjson(expectedOf(L, "caught", Math.max(0, (L.variants || []).indexOf(v)))) || [];
      host.innerHTML = '<div class="pa-hunt">' + all.map(function (s) { return '<span class="pa-lab ' + (want.indexOf(s) >= 0 ? "yes" : "no") + '">' + esc(s).replace(/ /g, "␣") + "</span>"; }).join("") + "</div>" +
        '<div class="pa-diecap"><span><i class="pa-key y"></i> catch <i class="pa-key n"></i> leave alone</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; [].forEach.call(host.querySelectorAll(".pa-lab"), function (d) { d.classList.remove("ok", "bad"); }); };
    b.apply = function (ev) {
      if (ev[0] !== "var" || ev[1] !== "caught") return;
      var got = pyjson(ev[2]);
      if (!Array.isArray(got)) return;
      [].forEach.call(host.querySelectorAll(".pa-lab"), function (d, i) { d.classList.add((got.indexOf(all[i]) >= 0) === (want.indexOf(all[i]) >= 0) ? "ok" : "bad"); });
      var right = all.filter(function (s) { return (got.indexOf(s) >= 0) === (want.indexOf(s) >= 0); }).length;
      res.textContent = right + " of " + all.length + " labels right"; res.className = "pa-dieres " + (right === all.length ? "ok" : "bad");
    };
    return b;
  }

  // World 3, P15: a list of commands or tests on a console, and what the learner's program made of each
  function DeckBoard(host) {
    var b = {}, L, names, want, res;
    function text(x) { return Array.isArray(x) ? x.join("  ") : String(x); }
    b.draw = function (lv, v) {
      L = lv; names = pyjson(v[L.list]) || []; want = pyjson(expectedOf(L, L.show, Math.max(0, (L.variants || []).indexOf(v)))) || [];
      host.innerHTML = '<div class="pa-deck">' + names.map(function (n) { return '<div class="pa-dk"><code>' + (L.prompt || "") + esc(text(n)) + "</code><span></span></div>"; }).join("") + "</div>" +
        '<div class="pa-diecap"><span>' + (L.cap || "") + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; res.className = "pa-dieres"; [].forEach.call(host.querySelectorAll(".pa-dk"), function (d) { d.className = "pa-dk"; d.lastChild.textContent = ""; }); };
    b.apply = function (ev) {
      if (ev[0] === "start") { var k = names.indexOf(ev[1]); [].forEach.call(host.querySelectorAll(".pa-dk"), function (d, i) { d.classList.toggle("run", i === k); }); }
      if (ev[0] !== "var" || ev[1] !== L.show) return;
      var got = pyjson(ev[2]);
      [].forEach.call(host.querySelectorAll(".pa-dk"), function (d, i) {
        var g = Array.isArray(got) ? got[i] : undefined, ok = g !== undefined && JSON.stringify(g) === JSON.stringify(want[i]);
        d.className = "pa-dk " + (ok ? "ok" : "bad"); d.lastChild.textContent = g === undefined ? "no answer" : g;
      });
      res.textContent = ev[2] === expectedOf(L, L.show, 0) ? "all right" : "not right yet"; res.className = "pa-dieres " + (res.textContent === "all right" ? "ok" : "bad");
    };
    return b;
  }

  // World 4, P16: the learner's array maths against a loop that does the same; both times are measured
  function RaceBoard(host) {
    var b = {}, res, lanes;
    b.draw = function (lv) {
      host.innerHTML = '<div class="pa-race">' + ["a loop", "you"].map(function (n) { return '<div class="pa-lane"><b>' + n + '</b><div><i></i></div><span></span></div>'; }).join("") + "</div>" +
        '<div class="pa-diecap"><span>' + (lv.cap || "") + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres"); lanes = host.querySelectorAll(".pa-lane");
    };
    b.reset = function () { res.textContent = ""; [].forEach.call(lanes, function (l) { l.querySelector("i").style.width = 0; l.querySelector("span").textContent = ""; }); };
    b.apply = function (ev) {
      if (ev[0] !== "race") return;
      var top = Math.max(ev[1], ev[2], 0.001);
      [ev[1], ev[2]].forEach(function (ms, k) { lanes[k].querySelector("i").style.width = Math.max(0.5, 100 * ms / top) + "%"; lanes[k].querySelector("span").textContent = ms.toFixed(ms < 10 ? 1 : 0) + " ms"; });
      if (ev[2] < ev[1]) { var x = ev[1] / Math.max(ev[2], 0.1); res.textContent = x.toFixed(x < 10 ? 1 : 0) + " times as fast"; }
    };
    return b;
  }
  // World 4, P16: a signal before and after the learner's program
  function ScopeBoard(host) {
    var b = {}, res;
    b.draw = function (lv) {
      host.innerHTML = '<div class="pa-scope">' + [["x", "what the probe sees"], ["clean", "what you made of it"]].map(function (n) { return '<div><small><b>' + n[0] + "</b>: " + n[1] + '</small><svg viewBox="0 0 400 90" width="100%" role="img" aria-label="' + n[1] + '"><polyline class="' + n[0] + '" points=""/></svg></div>'; }).join("") + "</div>" +
        '<div class="pa-diecap"><span>' + (lv.cap || "") + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres");
    };
    b.reset = function () { res.textContent = ""; [].forEach.call(host.querySelectorAll("polyline"), function (p) { p.setAttribute("points", ""); }); };
    b.apply = function (ev) {
      if (ev[0] === "var" && ev[1] === "quality") { res.textContent = ev[2] === "clean" ? "clean" : "not clean yet"; res.className = "pa-dieres " + (ev[2] === "clean" ? "ok" : "bad"); }
      if (ev[0] !== "scope") return;
      var y = ev[2], n = Math.max(1, y.length - 1);
      host.querySelector("polyline." + ev[1]).setAttribute("points", y.map(function (v, k) { return (400 * k / n).toFixed(1) + "," + (90 - 90 * (Math.max(-2, Math.min(4, v)) + 2) / 6).toFixed(1); }).join(" "));
    };
    return b;
  }

  // World 4, P17: a lot of wafers, drawn from a "lot" event: [[name, [[x, y, passed]...]]...]
  function LotBoard(host) {
    var b = {}, L, res, maps;
    b.draw = function (lv) {
      L = lv;
      host.innerHTML = '<div class="pa-lot"><p>Press Run to load the lot.</p></div><div class="pa-diecap"><span>' + (L.cap || "") + '</span><span class="pa-dieres"></span></div>';
      res = host.querySelector(".pa-dieres"); maps = host.querySelector(".pa-lot");
    };
    b.reset = function () { res.textContent = ""; };
    b.apply = function (ev) {
      if (ev[0] === "lot") maps.innerHTML = ev[1].map(function (w) {
        return '<div data-w="' + esc(w[0]) + '"><svg viewBox="-3.6 -3.6 7.2 7.2" role="img" aria-label="wafer ' + esc(w[0]) + '"><circle r="3.45" class="w"/>' + w[1].map(function (d) { return '<rect x="' + (d[0] - 0.42) + '" y="' + (d[1] - 0.42) + '" width="0.84" height="0.84" rx="0.12" class="' + (d[2] ? "ok" : "bad") + '"/>'; }).join("") + "</svg><b>" + esc(w[0]) + "</b></div>";
      }).join("");
      if (ev[0] === "var" && ev[1] === L.show) [].forEach.call(maps.querySelectorAll("[data-w]"), function (d) { d.classList.toggle("pickd", d.dataset.w === ev[2]); });
    };
    return b;
  }

  function Game(root) {
    var cur = null, board, ed, busy = false, speed = 250, runToken = 0;
    root.innerHTML =
      '<div class="pa-top">' +
        '<div class="pa-worlds" role="tablist"></div>' +
        '<div class="pa-score"><span class="pa-xp"></span><span id="pyrt-badge" class="pyrt-badge">Python loads when you press Run</span></div>' +
      '</div>' +
      '<div class="pa-levels"></div>' +
      '<div class="pa-play">' +
        '<div class="pa-head"><span class="pa-wname"></span><b class="pa-title"></b><span class="pa-best"></span></div>' +
        '<div class="pa-body">' +
          '<div class="pa-left">' +
            '<div class="pa-brief"></div>' +
            '<div class="pa-goals"></div>' +
            '<div class="pa-ed"><textarea></textarea></div>' +
            '<div class="pa-btns">' +
              '<button type="button" class="pa-run">▶ Run</button>' +
              '<button type="button" class="pa-reset">Reset code</button>' +
              '<button type="button" class="pa-hint">Hint (−1 ★)</button>' +
              '<label class="pa-speed">Speed <select><option value="500">slow</option><option value="250" selected>normal</option><option value="70">fast</option></select></label>' +
            '</div>' +
            '<div class="pa-hinttext" hidden></div>' +
          '</div>' +
          '<div class="pa-right">' +
            '<div class="pa-board"></div>' +
            '<pre class="pa-console"></pre>' +
            '<div class="pa-result" hidden></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    var $ = function (s) { return root.querySelector(s); };
    board = null;
    ed = PyEd.make($(".pa-ed textarea"));
    ed.onrun = run;
    $(".pa-run").onclick = run;
    $(".pa-reset").onclick = function () { if (busy) return; ed.set(cur.start || ""); persist(); };
    $(".pa-hint").onclick = function () {
      var r = rec(cur.id); r.hint = true; save();
      $(".pa-hinttext").hidden = false; $(".pa-hinttext").textContent = cur.hint;
      $(".pa-hint").textContent = "Hint shown"; goals();
    };
    $(".pa-speed select").onchange = function () { speed = +this.value; };
    $(".pa-ed textarea").addEventListener("input", function () { persist(); });
    $(".pa-ed textarea").addEventListener("focus", function () { PyRT.warm(); });
    function persist() { if (cur) { rec(cur.id).code = ed.get(); save(); } }

    function worldsBar() {
      $(".pa-worlds").innerHTML = A.worlds.map(function (w) {
        var any = A.levels.some(function (L) { return L.world === w.n && playable(L); });
        return '<button type="button" class="pa-wtab' + (cur && cur.world === w.n ? " on" : "") + (any ? "" : " locked") + '" style="--wc:' + w.color + '" data-w="' + w.n + '"' + (any ? "" : " disabled") + '>' +
          "World " + w.n + ": " + esc(w.name) + (any ? "" : " 🔒") + "</button>";
      }).join("");
      $(".pa-xp").innerHTML = "★ <b>" + xp() + "</b> XP · " + A.levels.filter(function (L) { return rec(L.id).done; }).length + " levels cleared";
    }
    function levelsBar() {
      var w = cur.world;
      $(".pa-levels").innerHTML = A.levels.filter(function (L) { return L.world === w; }).map(function (L) {
        var r = P.lv[L.id] || {}, ok = playable(L);
        return '<button type="button" class="pa-lv' + (L === cur ? " on" : "") + (ok ? "" : " locked") + (r.done ? " done" : "") + '" data-id="' + L.id + '"' + (ok ? "" : ' disabled title="Opens with lesson ' + pid(L.lesson) + '"') + ">" +
          '<span class="pa-lvid">' + L.id + "</span><span class=\"pa-lvt\">" + esc(L.title) + "</span>" +
          '<span class="pa-lvs">' + (ok ? (r.done ? "★★★".slice(0, r.stars) + "☆☆☆".slice(r.stars) : "☆☆☆") : "opens with " + pid(L.lesson)) + "</span></button>";
      }).join("");
      [].forEach.call(root.querySelectorAll(".pa-lv"), function (b) { b.onclick = function () { open(b.dataset.id); }; });
    }
    root.addEventListener("click", function (e) {
      var t = e.target.closest(".pa-wtab");
      if (!t || t.disabled) return;
      var first = A.levels.filter(function (L) { return L.world === +t.dataset.w && playable(L); })[0];
      if (first) open(first.id);
    });

    function goals() {
      var r = rec(cur.id), n = codeLines(ed.get());
      $(".pa-goals").innerHTML =
        '<span class="pa-g ' + (r.done ? "ok" : "") + '">★ solve it</span>' +
        '<span class="pa-g ' + (r.done && r.stars >= 2 ? "ok" : "") + '">★ in ' + cur.par + " line" + (cur.par > 1 ? "s" : "") + " or fewer</span>" +
        '<span class="pa-g ' + (r.hint ? "lost" : r.done ? "ok" : "") + '">★ without the hint</span>';
    }

    function open(id) {
      var L = A.levels.filter(function (x) { return x.id === id; })[0];
      if (!L || !playable(L) || busy) return;
      cur = L; runToken++;
      var r = rec(id), w = A.worlds[L.world - 1];
      root.style.setProperty("--wc", w.color);
      $(".pa-wname").textContent = "World " + w.n + " · " + w.name;
      $(".pa-title").textContent = "Level " + L.id + ": " + L.title + (L.mode === "bug" ? "  (Bug Hunt)" : "");
      $(".pa-brief").innerHTML = L.brief;
      if (window.ArcadeWords) ArcadeWords.hint($(".pa-brief"), L);   // pictures of the chip words in it
      ed.set(r.code != null ? r.code : (L.start || ""));
      ed.mark(null);
      $(".pa-hinttext").hidden = !r.hint; $(".pa-hinttext").textContent = L.hint;
      $(".pa-hint").textContent = r.hint ? "Hint shown" : "Hint (−1 ★)";
      $(".pa-console").textContent = "Press Run (or Ctrl+Enter). Your program's output appears here.";
      $(".pa-console").className = "pa-console idle";
      $(".pa-result").hidden = true;
      $(".pa-best").textContent = r.done ? "best " + "★★★".slice(0, r.stars) + "☆☆☆".slice(r.stars) : "";
      var host = $(".pa-board"), K = { register: RegBoard, die: DieBoard, signal: SignalBoard, pad: PadBoard, wafer: WaferBoard, netlist: NetBoard, jobs: JobBoard, algo: AlgoBoard, graph: GraphBoard, maze: MazeBoard, files: FileBoard, gates: GatesBoard, floor: FloorBoard, stream: StreamBoard, probe: ProbeBoard, hunt: HuntBoard, deck: DeckBoard, race: RaceBoard, scope: ScopeBoard, lot: LotBoard };
      board = (K[L.kind] || Board)(host);
      board.draw(L, (L.variants || [{}])[0]);
      goals(); worldsBar(); levelsBar();
      if (history.replaceState) history.replaceState(null, "", "?level=" + id);
    }

    function run() {
      if (busy || !cur) return;
      busy = true; var token = ++runToken, L = cur, src = ed.get(), vs = L.variants || [{}];
      persist();
      $(".pa-run").disabled = true; $(".pa-run").textContent = PyRT.state() === "ready" ? "Running…" : "Starting Python…";
      $(".pa-result").hidden = true; ed.mark(null);
      if (L.grid || L.kind === "files") board.draw(L, vs[0]); else board.reset();
      var con = $(".pa-console"); con.className = "pa-console"; con.textContent = "";
      PyRT.run(src, { setup: setup(L, vs[0]), teardown: teardown(L), timeout: 4000 }).then(function (r) {
        $(".pa-run").textContent = "Playing…";
        var evs = r.events || [], i = 0, said = [];
        (function step() {
          if (token !== runToken) return done(true);
          if (i >= evs.length) return done(false);
          var ev = evs[i++];
          if (ev[0] === "out" || ev[0] === "err") { con.appendChild(el("span", "o-" + ev[0])).textContent = ev[1]; return step(); }
          if (ev[0] === "say") said.push(ev[1]);
          board.apply(ev);
          if (ev[0] === "var" || ev[0] === "file") return step();
          setTimeout(step, ev[0] === "say" ? Math.max(speed * 2, 300) : speed);
        })();

        function done(cancelled) {
          if (cancelled) { busy = false; $(".pa-run").disabled = false; $(".pa-run").textContent = "▶ Run"; return; }
          if (r.error) {
            con.appendChild(el("span", "o-tb")).textContent = (con.textContent && !/\n$/.test(con.textContent) ? "\n" : "") + r.error.text;
            ed.mark(r.error.line);
          }
          if (!con.textContent) con.appendChild(el("span", "o-none")).textContent = "(nothing printed)";
          var fails = evaluate(L, r, 0, said, src);
          if (fails.length || vs.length < 2) return finish(fails, 0);
          // the same program, re-run on the hidden test values
          $(".pa-run").textContent = "Hidden tests…";
          (function hidden(k) {
            if (token !== runToken) return;
            if (k >= vs.length) return finish([], vs.length - 1);
            PyRT.run(src, { setup: setup(L, vs[k]), teardown: teardown(L), timeout: 4000 }).then(function (r2) {
              var f = evaluate(L, r2, k, [], src);
              if (!f.length) return hidden(k + 1);
              f = f.map(function (x) { return "Hidden test with " + describe(vs[k]) + ": " + x; });
              if (L.kind === "files") {
                board.draw(L, vs[k]); (r2.events || []).forEach(function (e) { board.apply(e); });
                return finish(f.concat(["The board now shows that hidden test's files; the next Run starts with the first ones again."]), k);
              }
              if (!L.grid) return finish(f, k);
              // show the failing layout and play the run on it, so the learner can see what went wrong
              $(".pa-run").textContent = "Replaying the hidden test…";
              board.draw(L, vs[k]);
              var ev2 = (r2.events || []).filter(function (e) { return e[0] !== "out" && e[0] !== "err" && e[0] !== "var"; }), j = 0;
              (function replay() {
                if (token !== runToken) return;
                if (j >= ev2.length) return finish(f.concat(["The board now shows that hidden test's die; the next Run starts on the first die again."]), k);
                board.apply(ev2[j++]);
                setTimeout(replay, Math.min(speed, 120));
              })();
            });
          })(1);
        }
        function finish(fails, hiddenPassed) {
          busy = false; $(".pa-run").disabled = false; $(".pa-run").textContent = "▶ Run";
          if (token === runToken) judge(L, fails, src, vs.length > 1 && !fails.length ? vs.length - 1 : 0);
        }
      });
    }

    function describe(v) {
      var ks = Object.keys(v).filter(function (k) { return k.charAt(0) !== "$" && k !== "plant"; });   // plant: how the machines of 3-11 and 3-12 behave, a secret
      var g = v.$grid, die = g ? "a die " + g.w + " × " + g.h + " squares" + (g.pads.length === 1 ? " with the pad " + Math.abs(g.pads[0][0] - g.bot[0] + g.pads[0][1] - g.bot[1]) + " squares away" : " with " + g.pads.length + " pads") : "";
      return ks.map(function (k) {
        var t = String(v[k]);   // a long list (a whole wafer map) is cut short: the board shows it in full
        return k + " = " + (t.length > 48 ? t.slice(0, 40) + " …" + t.slice(-1) : t);
      }).concat(v.$files ? [Object.keys(v.$files).length ? "other files" : "an empty folder"] : []).concat(die ? [die] : []).join(", ") || "other values";
    }
    function expected(L, name, vi) {
      var c = (L.checks || []).filter(function (c) { return (c.t === "var" || c.t === "expect") && c.name === name; })[0];
      return c ? c.values[Math.min(vi, c.values.length - 1)] : "?";
    }
    function same(a, b) { return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) : a === b; }
    function show(v) { return typeof v === "string" ? '"' + v + '"' : String(v); }

    // what is wrong with one run of the learner's program: [] when it passes
    function evaluate(L, r, vi, said, src) {
      var printed = "", vars = {}, wrote = {}, probed = {}, empty = 0, vs = L.variants || [{}], G = L.grid ? gridOf(L, vs[Math.min(vi, vs.length - 1)]) : null;
      var pos = G ? [G.bot[0], G.bot[1]] : [0, 0];
      // everything is judged from the run's own events, so hidden runs (which are not animated) are judged the same way
      (r.events || []).forEach(function (e) {
        if (e[0] === "out") printed += e[1];
        if (e[0] === "var") vars[e[1]] = e[2];
        if (e[0] === "file") wrote[e[1]] = e[2];
        if (e[0] === "move") pos = [e[1], e[2]];
        if (e[0] === "probe") { if (e[3]) probed[e[1] + "," + e[2]] = 1; else empty++; }
      });
      var lines = printed.split("\n").map(function (s) { return s.replace(/\s+$/, ""); });
      if (r.error) return [r.error.type === "Timeout" ? "Your program did not finish in time." :
        r.error.type === "BumpError" ? "Bit Bot crashed on line " + r.error.line + ". Read the error in the console." :
        "Python stopped with a " + r.error.type + (r.error.line ? " on line " + r.error.line : "") + ". Read the message in the console, fix that line and run again."];
      var fails = [];
      (L.checks || []).forEach(function (c) {
        if (c.t === "printed") {
          var want = c.text.replace(/\{(\w+)\}/g, function (m, n) { return String(expected(L, n, vi)); });
          if (lines.indexOf(want) < 0) {
            var near = lines.filter(function (s) { return s && s.toLowerCase().replace(/[^a-z0-9]/g, "") === want.toLowerCase().replace(/[^a-z0-9]/g, ""); })[0];
            fails.push("The console must show exactly: " + want + (near ? " (you printed \"" + near + "\": check capitals, spaces and punctuation)" : ""));
          }
        }
        if (c.t === "var") {
          var got = vars[c.name], want2 = c.values[Math.min(vi, c.values.length - 1)];
          if (got === "__missing__" || got === undefined) fails.push("Store the answer in a variable called " + c.name + ".");
          else if (!same(got, want2)) fails.push(c.name + " is " + show(got) + ", but it should be " + show(want2) + (c.why ? ". " + c.why : "."));
        }
        if (c.t === "route") { var why = routeFault(vars[c.name], vs[Math.min(vi, vs.length - 1)], expected(L, c.length, vi), c.name); if (why) fails.push(why); }
        if (c.t === "json") { var bad = jsonFault(wrote[c.name], c.values[Math.min(vi, c.values.length - 1)], c.name); if (bad) fails.push(bad); }
        if (c.t === "src" && !new RegExp(c.re).test(src)) fails.push(c.msg);
        if (c.t === "nosrc" && new RegExp(c.re).test(src)) fails.push(c.msg);
        if (c.t === "pads") {
          var left = G.pads.filter(function (p) { return !probed[p[0] + "," + p[1]]; }).length;
          if (left) fails.push(left + " pad" + (left > 1 ? "s were" : " was") + " not probed. Bit Bot must be on a pad when probe() runs.");
        }
        if (c.t === "noextra" && empty) fails.push("probe() ran " + empty + " time" + (empty > 1 ? "s" : "") + " on a square with no pad. Each probe on bare silicon scratches the die: check on_pad() first.");
        if (c.t === "at" && (pos[0] !== c.x || pos[1] !== c.y)) fails.push("Bit Bot must finish on the flag.");
        if (c.t === "said" && said.indexOf(c.text) < 0) fails.push("Bit Bot must say: " + c.text);
      });
      return fails;
    }

    // the message when no open level of the world is left: a trophy if the whole world is clear
    function worldDone(wn) {
      var all = A.levels.filter(function (x) { return x.world === wn; });
      var w = A.worlds.filter(function (x) { return x.n === wn; })[0], nw = A.worlds.filter(function (x) { return x.n === wn + 1; })[0];
      var total = ((C.worlds || []).filter(function (x) { return x.n === wn; })[0] || {}).levels || 0;   // levels still to be written count as not done
      if (all.length >= total && all.every(function (x) { return playable(x) && rec(x.id).done; })) {
        var stars = all.reduce(function (t, x) { return t + rec(x.id).stars; }, 0);
        return '<p class="pa-done pa-trophy">🏆 <b>' + esc(w.name) + " complete!</b> " + stars + " of " + 3 * all.length + " stars." +
          (nw ? " World " + nw.n + ", " + esc(nw.name) + ", opens with the " + esc(nw.phase.replace(/ \(.*/, "").toLowerCase()) + " lessons." : "") + "</p>";
      }
      return '<p class="pa-done">All open levels of this world are clear. More open with the next lesson.</p>';
    }

    function judge(L, fails, src, hiddenPassed) {
      var box = $(".pa-result"); box.hidden = false;
      var rr = rec(L.id);
      if (fails.length) {
        box.className = "pa-result fail";
        box.innerHTML = "<b>Not yet.</b><ul>" + fails.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>";
        return;
      }
      var n = codeLines(src), stars = 1 + (n <= L.par ? 1 : 0) + (rr.hint ? 0 : 1);
      var first = !rr.done, better = stars > rr.stars;
      rr.done = true; rr.stars = Math.max(rr.stars, stars); save();
      var next = A.levels.filter(function (x) { return x.world === L.world && playable(x) && !rec(x.id).done; })[0];
      box.className = "pa-result pass";
      box.innerHTML = '<div class="pa-stars">' + "★★★".slice(0, stars) + '<span class="dim">' + "☆☆☆".slice(stars) + "</span></div>" +
        "<b>Level clear!</b> " + (first ? "+" + (50 + 25 * stars) + " XP" : better ? "New best." : "") +
        "<ul>" + (hiddenPassed ? "<li>Passed " + hiddenPassed + " hidden test" + (hiddenPassed > 1 ? "s" : "") + " with other values too.</li>" : "") +
        "<li>" + n + " line" + (n !== 1 ? "s" : "") + " of code (limit " + L.par + ")" + (n > L.par ? ": can you do it in fewer?" : "") + "</li>" +
        (rr.hint ? "<li>The hint was used, so this level's third star is not available.</li>" : "") + "</ul>" +
        (next ? '<button type="button" class="pa-next" data-id="' + next.id + '">Next: ' + next.id + " " + esc(next.title) + " →</button>" :
          worldDone(L.world));
      var nb = box.querySelector(".pa-next"); if (nb) nb.onclick = function () { open(nb.dataset.id); };
      $(".pa-best").textContent = "best " + "★★★".slice(0, rr.stars) + "☆☆☆".slice(rr.stars);
      goals(); worldsBar(); levelsBar();
    }

    var want = (location.search.match(/level=([\d-]+)/) || [])[1];
    var start = A.levels.filter(function (L) { return L.id === want && playable(L); })[0] ||
      A.levels.filter(function (L) { return playable(L) && !rec(L.id).done; })[0] || A.levels.filter(playable)[0];
    if (start) open(start.id);
    else $(".pa-play").innerHTML = '<p class="pa-empty">The first levels open with lesson P01.</p>';

    // the commands reference
    var ref = document.getElementById("arcade-api");
    if (ref) ref.innerHTML = A.api.map(function (a) { return "<tr><td><code>" + esc(a[0]) + "</code></td><td>" + esc(a[1]) + "</td></tr>"; }).join("");
  }

  function init() { var r = document.getElementById("arcade"); if (r) Game(r); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

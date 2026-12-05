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
  function playable(L) { return !!(L.grid && published(L.lesson)); }
  function pid(n) { return "P" + String(n).padStart(2, "0"); }
  function codeLines(src) { return src.split("\n").filter(function (l) { return l.trim() && !/^\s*#/.test(l); }).length; }
  function xp() { var t = 0; for (var k in P.lv) if (P.lv[k].done) t += 50 + 25 * P.lv[k].stars; return t; }

  // Python that defines Bit Bot's commands for one level. It runs before the learner's code.
  function setup(L) {
    var g = L.grid, world = { w: g.w, h: g.h, x: g.bot[0], y: g.bot[1], d: g.bot[2], pads: g.pads, blocks: g.blocks, moves: 0 };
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

  // ---------------------------------------------------------------- board
  function Board(svgHost) {
    var b = {}, g, botG, trail, padMarks = {}, bubble, bubbleT, L;
    var ANG = { E: 0, S: 90, W: 180, N: 270 };
    b.draw = function (lv) {
      L = lv; var G = L.grid, W = G.w * CELL, H = G.h * CELL;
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
      var G = L.grid; b.x = G.bot[0]; b.y = G.bot[1]; b.d = G.bot[2]; b.ang = ANG[b.d]; b.pts = [[b.x, b.y]]; b.probed = {};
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
        var w = bubbleT.getComputedTextLength() + 16, bx = Math.min(Math.max(b.x * CELL + CELL / 2 - w / 2, -4), L.grid.w * CELL - w + 4), by = b.y * CELL - 22;
        bubble.firstChild.setAttribute("width", w);
        bubble.setAttribute("transform", "translate(" + bx + "," + Math.max(by, -4) + ")"); bubble.setAttribute("opacity", 1);
      }
    };
    return b;
  }

  // ---------------------------------------------------------------- the game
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
    board = Board($(".pa-board"));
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
      ed.set(r.code != null ? r.code : (L.start || ""));
      ed.mark(null);
      $(".pa-hinttext").hidden = !r.hint; $(".pa-hinttext").textContent = L.hint;
      $(".pa-hint").textContent = r.hint ? "Hint shown" : "Hint (−1 ★)";
      $(".pa-console").textContent = "Press Run (or Ctrl+Enter). Your program's output appears here.";
      $(".pa-console").className = "pa-console idle";
      $(".pa-result").hidden = true;
      $(".pa-best").textContent = r.done ? "best " + "★★★".slice(0, r.stars) + "☆☆☆".slice(r.stars) : "";
      board.draw(L);
      goals(); worldsBar(); levelsBar();
      if (history.replaceState) history.replaceState(null, "", "?level=" + id);
    }

    function run() {
      if (busy || !cur) return;
      busy = true; var token = ++runToken, L = cur, src = ed.get();
      persist();
      $(".pa-run").disabled = true; $(".pa-run").textContent = PyRT.state() === "ready" ? "Running…" : "Starting Python…";
      $(".pa-result").hidden = true; ed.mark(null);
      board.reset();
      var con = $(".pa-console"); con.className = "pa-console"; con.textContent = "";
      PyRT.run(src, { setup: setup(L), timeout: 4000 }).then(function (r) {
        $(".pa-run").textContent = "Playing…";
        var evs = r.events || [], i = 0, printed = "", said = [];
        (function step() {
          if (token !== runToken) return finish(null, true);
          if (i >= evs.length) return finish(r);
          var ev = evs[i++];
          if (ev[0] === "out" || ev[0] === "err") {
            printed += ev[0] === "out" ? ev[1] : "";
            con.appendChild(el("span", "o-" + ev[0])).textContent = ev[1];
            return step();
          }
          if (ev[0] === "say") said.push(ev[1]);
          board.apply(ev);
          setTimeout(step, ev[0] === "say" ? Math.max(speed * 2, 300) : speed);
        })();

        function finish(r, cancelled) {
          busy = false; $(".pa-run").disabled = false; $(".pa-run").textContent = "▶ Run";
          if (cancelled) return;
          if (r.error) {
            con.appendChild(el("span", "o-tb")).textContent = (con.textContent && !/\n$/.test(con.textContent) ? "\n" : "") + r.error.text;
            ed.mark(r.error.line);
          }
          if (!con.textContent) con.appendChild(el("span", "o-none")).textContent = "(nothing printed)";
          judge(L, r, printed, said, src);
        }
      });
    }

    function judge(L, r, printed, said, src) {
      var lines = printed.split("\n").map(function (s) { return s.replace(/\s+$/, ""); });
      var fails = [];
      if (r.error) fails.push(r.error.type === "Timeout" ? "Your program did not finish in time." :
        r.error.type === "BumpError" ? "Bit Bot crashed on line " + r.error.line + ". Read the error in the console." :
        "Python stopped with a " + r.error.type + (r.error.line ? " on line " + r.error.line : "") + ". Read the message in the console, fix that line and run again.");
      else L.checks.forEach(function (c) {
        if (c.t === "printed" && lines.indexOf(c.text) < 0) {
          var near = lines.filter(function (s) { return s && s.toLowerCase().replace(/[^a-z0-9]/g, "") === c.text.toLowerCase().replace(/[^a-z0-9]/g, ""); })[0];
          fails.push("The console must show exactly: " + c.text + (near ? " (you printed \"" + near + "\": check capitals, spaces and punctuation)" : ""));
        }
        if (c.t === "pads") {
          var left = L.grid.pads.filter(function (p) { return !board.probed[p[0] + "," + p[1]]; }).length;
          if (left) fails.push(left + " pad" + (left > 1 ? "s were" : " was") + " not probed. Bit Bot must be on a pad when probe() runs.");
        }
        if (c.t === "at" && (board.x !== c.x || board.y !== c.y)) fails.push("Bit Bot must finish on the flag.");
        if (c.t === "said" && said.indexOf(c.text) < 0) fails.push("Bit Bot must say: " + c.text);
      });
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
        "<ul><li>" + n + " line" + (n !== 1 ? "s" : "") + " of code (limit " + L.par + ")" + (n > L.par ? ": can you do it in fewer?" : "") + "</li>" +
        (rr.hint ? "<li>The hint was used, so this level's third star is not available.</li>" : "") + "</ul>" +
        (next ? '<button type="button" class="pa-next" data-id="' + next.id + '">Next: ' + next.id + " " + esc(next.title) + " →</button>" :
          '<p class="pa-done">All open levels of this world are clear. More open with the next lesson.</p>');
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

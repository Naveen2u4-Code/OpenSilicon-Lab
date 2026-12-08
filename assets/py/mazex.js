/* Maze router for P10: breadth-first and depth-first search on the same grid. Mount: <div class="py-maze"></div>.
   Plain JavaScript, no Python needed. As in the P10 text, BFS marks a square when it joins the queue and DFS marks it when
   it leaves the stack. Neighbours are taken in the order up, down, left, right. */
(function () {
  "use strict";
  var W = 20, H = 11, C = 30;
  var MAPS = {
    "macros": ["....................", "....................", "...####......###....", "...####......###....", "...####..##..###....", ".........##.........", ".........##.........", "....###..##....##...", "....###........##...", "....###........##...", "...................."],
    "detour": ["....................", "....................", "..........#######...", "..........#.........", "..........#.........", "..........#.........", "..........#.........", "..........#.........", "..........#######...", "....................", "...................."],
    "no way": ["....................", "....................", "...........#######..", "...........#.....#..", "...........#.....#..", "...........#.....#..", "...........#.....#..", "...........#.....#..", "...........#######..", "....................", "...................."],
    "empty": ["....................", "....................", "....................", "....................", "....................", "....................", "....................", "....................", "....................", "....................", "...................."]
  };
  function mount(root) {
    var block, start = [5, 2], goal = [5, 14], tool = "block", algo = "bfs", S = null, timer = null, painting = null;
    root.innerHTML =
      '<div class="hp-ctl"><label>search <select class="mz-algo"><option value="bfs">breadth-first (queue)</option><option value="dfs">depth-first (stack)</option></select></label>' +
      '<button type="button" class="btn primary small mz-go">▶ Route</button><button type="button" class="btn small mz-step">Step</button><button type="button" class="btn small mz-clear">Clear the search</button>' +
      '<label>map <select class="mz-map">' + Object.keys(MAPS).map(function (m) { return "<option>" + m + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="hp-ctl mz-tools"><span>click the grid to:</span><button type="button" class="btn small on" data-t="block">add or remove a blockage</button><button type="button" class="btn small" data-t="start">move S</button><button type="button" class="btn small" data-t="goal">move T</button></div>' +
      '<p class="hp-note" aria-live="polite"></p>' +
      '<svg class="mz-grid" viewBox="0 0 ' + W * C + " " + H * C + '" role="img" aria-label="A routing grid with a start square S, a target square T and blockages"></svg>' +
      '<div class="hp-foot"><span class="mz-q"></span><span class="mz-n"></span></div>';
    var $ = function (s) { return root.querySelector(s); }, svg = $(".mz-grid");
    function key(r, c) { return r * W + c; }
    function load(name) { block = {}; MAPS[name].forEach(function (row, r) { row.split("").forEach(function (x, c) { if (x === "#") block[key(r, c)] = 1; }); }); delete block[key(start[0], start[1])]; delete block[key(goal[0], goal[1])]; reset(); }
    function reset() {
      stop();
      var s = key(start[0], start[1]);
      S = { todo: [s], dist: {}, from: {}, done: {}, n: 0, path: null, over: false };
      S.dist[s] = 0; S.from[s] = -1;
      note(algo === "bfs" ? "The queue holds S. Each step takes the square at the <b>front</b> and adds its new neighbours at the back." :
        "The stack holds S. Each step takes the square on <b>top</b> and puts its new neighbours on top of the rest.");
      draw();
    }
    function next(k) {
      var r = Math.floor(k / W), c = k % W, out = [];
      [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(function (p) {
        if (p[0] >= 0 && p[0] < H && p[1] >= 0 && p[1] < W && !block[key(p[0], p[1])]) out.push(key(p[0], p[1]));
      });
      return out;
    }
    function step() {
      if (S.over) return false;
      var k, g = key(goal[0], goal[1]);
      if (algo === "bfs") k = S.todo.shift();
      else do { k = S.todo.pop(); } while (k !== undefined && S.done[k]);     // a stack may hold a square twice
      if (k === undefined) { S.over = true; note("Nothing is left to visit, and T was never reached: <b>there is no route</b>."); draw(); return false; }
      S.done[k] = 1; S.n++;
      if (k === g) {
        S.over = true; S.path = [];
        for (var p = k; p !== -1; p = S.from[p]) S.path.push(p);
        note("<b>Reached T.</b> Following the squares back to S gives a route of <b>" + (S.path.length - 1) + " steps</b>, after visiting " + S.n + " squares." +
          (algo === "bfs" ? " No route is shorter." : " Breadth-first would find one at least as short."));
        draw(); return false;
      }
      next(k).forEach(function (m) {
        if (algo === "bfs") { if (S.dist[m] === undefined) { S.dist[m] = S.dist[k] + 1; S.from[m] = k; S.todo.push(m); } }
        else if (!S.done[m]) { S.dist[m] = S.dist[k] + 1; S.from[m] = k; S.todo.push(m); }
      });
      note("Visited a square " + S.dist[k] + " step" + (S.dist[k] === 1 ? "" : "s") + " from S.");
      draw(); return true;
    }
    function draw() {
      var h = "", waiting = {}, onPath = {};
      S.todo.forEach(function (k) { if (!S.done[k]) waiting[k] = 1; });
      (S.path || []).forEach(function (k) { onPath[k] = 1; });
      for (var r = 0; r < H; r++) for (var c = 0; c < W; c++) {
        var k = key(r, c), cls = block[k] ? "b" : onPath[k] ? "p" : S.done[k] ? "v" : waiting[k] ? "w" : "";
        var s = r === start[0] && c === start[1], t = r === goal[0] && c === goal[1], lab = s ? "S" : t ? "T" : (S.done[k] || waiting[k]) && !block[k] ? S.dist[k] : "";
        h += '<rect class="' + cls + '" x="' + (c * C + 0.5) + '" y="' + (r * C + 0.5) + '" width="' + (C - 1) + '" height="' + (C - 1) + '"/>' +
          (lab !== "" ? '<text class="' + (s || t ? "st" : "") + '" x="' + (c * C + C / 2) + '" y="' + (r * C + C / 2 + 5) + '">' + lab + "</text>" : "");
      }
      svg.innerHTML = h;
      $(".mz-q").textContent = (algo === "bfs" ? "queue: " : "stack: ") + Object.keys(waiting).length + " squares waiting";
      $(".mz-n").textContent = S.n + " squares visited";
    }
    function note(t) { $(".hp-note").innerHTML = t; }
    function stop() { clearInterval(timer); timer = null; $(".mz-go").textContent = "▶ Route"; }
    $(".mz-go").onclick = function () {
      if (timer) { stop(); return; }
      if (S.over) reset();
      $(".mz-go").textContent = "❚❚ Pause";
      timer = setInterval(function () { if (!step()) stop(); }, 45);
    };
    $(".mz-step").onclick = function () { stop(); if (S.over) reset(); step(); };
    $(".mz-clear").onclick = reset;
    $(".mz-algo").onchange = function () { algo = this.value; reset(); };
    $(".mz-map").onchange = function () { load(this.value); };
    $(".mz-tools").addEventListener("click", function (e) {
      if (!e.target.dataset.t) return;
      tool = e.target.dataset.t;
      [].forEach.call(root.querySelectorAll(".mz-tools .btn"), function (b) { b.classList.toggle("on", b === e.target); });
    });
    function at(e) {
      var b = svg.getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * W), r = Math.floor((e.clientY - b.top) / b.height * H);
      return r >= 0 && r < H && c >= 0 && c < W ? [r, c] : null;
    }
    function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
    svg.addEventListener("pointerdown", function (e) {
      var p = at(e); if (!p) return;
      var k = key(p[0], p[1]);
      if (tool === "block") { if (same(p, start) || same(p, goal)) return; painting = !block[k]; paint(p); }
      else if (!block[k]) {
        if (tool === "start" && !same(p, goal)) start = p;
        if (tool === "goal" && !same(p, start)) goal = p;
        reset();
      }
    });
    function paint(p) {
      if (same(p, start) || same(p, goal)) return;
      if (painting) block[key(p[0], p[1])] = 1; else delete block[key(p[0], p[1])];
      reset();
    }
    svg.addEventListener("pointermove", function (e) { if (painting === null) return; var p = at(e); if (p && !!block[key(p[0], p[1])] !== painting) paint(p); });
    window.addEventListener("pointerup", function () { painting = null; });
    load("macros");
  }
  function init() { document.querySelectorAll(".py-maze").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

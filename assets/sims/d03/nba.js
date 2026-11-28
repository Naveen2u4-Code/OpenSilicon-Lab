/* D03 · Blocking vs non-blocking event stepper.
   A tiny Verilog scheduler: one time step is run through the Active and NBA regions,
   statement by statement. Click an operator to switch between = and <=, use the arrows
   to reorder statements, and compare what simulation does with what synthesis builds. */
(function () {
  "use strict";
  var el = UI.el;

  var SCEN = [
    { id: "swap", name: "Swap two registers", kind: "ff", width: 8,
      vars: { a: 3, b: 7 },
      blocks: [{ stmts: [["a", "=", "b"], ["b", "=", "a"]] }],
      intended: { a: "b", b: "a" },
      intro: "Goal: on every clock edge, a and b exchange values (two flip-flops cross-coupled)." },
    { id: "pipe", name: "3-stage shift register", kind: "ff", width: 8,
      vars: { d: 9, q1: 1, q2: 2, q3: 3 },
      blocks: [{ stmts: [["q1", "=", "d"], ["q2", "=", "q1"], ["q3", "=", "q2"]] }],
      intended: { q1: "d", q2: "q1", q3: "q2" },
      intro: "Goal: d → q1 → q2 → q3, one stage per clock (three flip-flops in a chain)." },
    { id: "race", name: "Two always blocks (race)", kind: "ff", width: 8,
      vars: { a: 3, b: 7 },
      blocks: [{ stmts: [["a", "=", "b"]] }, { stmts: [["b", "=", "a"]] }],
      intended: { a: "b", b: "a" },
      intro: "Same swap, split across two always blocks triggered by the same edge. The standard does not say which block runs first." },
    { id: "comb", name: "Combinational, with a temporary", kind: "comb", width: 1,
      vars: { a: 0, b: 1, c: 0, tmp: 0, y: 0 },
      stim: { a: 1 },
      manual: ["a", "b", "c"],
      blocks: [{ stmts: [["tmp", "=", "a & b"], ["y", "=", "tmp | c"]] }],
      intro: "y = (a & b) | c, written with a temporary. At this time step input a changes 0 → 1, so the correct result is tmp = 1, y = 1." }
  ];

  /* ---------- tiny expression evaluator (numeric and symbolic) ---------- */
  function toks(src) { return src.match(/[A-Za-z_]\w*|\d+|[&|^+\-()]/g) || []; }
  function evalNum(src, env, mask) {
    var t = toks(src), p = 0;
    function prim() {
      var k = t[p++];
      if (k === "(") { var v = expr(); p++; return v; }
      if (/^\d/.test(k)) return +k;
      return env[k];
    }
    function add() { var v = prim(); while (t[p] === "+" || t[p] === "-") { var o = t[p++], r = prim(); v = o === "+" ? v + r : v - r; } return v & mask; }
    function and() { var v = add(); while (t[p] === "&") { p++; v &= add(); } return v; }
    function xor() { var v = and(); while (t[p] === "^") { p++; v ^= and(); } return v; }
    function expr() { var v = xor(); while (t[p] === "|") { p++; v |= xor(); } return v; }
    return expr() & mask;
  }
  function evalSym(src, sym) {
    var t = toks(src);
    var single = t.length === 1;
    return t.map(function (k) {
      if (!/^[A-Za-z_]/.test(k)) return k;
      var s = sym[k];
      return !single && /[&|^+\-]/.test(s) ? "(" + s + ")" : s;
    }).join(" ").replace(/\( /g, "(").replace(/ \)/g, ")");
  }
  function reads(src) { return toks(src).filter(function (k) { return /^[A-Za-z_]/.test(k); }); }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* Run one time step and record a frame after every scheduler action. */
  function simulate(sc, cfg) {
    var mask = (1 << sc.width) - 1;
    var env = clone(sc.vars), start = clone(sc.vars), sym = {}, frames = [], nba = [], active = [], delta = 1;
    Object.keys(env).forEach(function (k) { sym[k] = k; });
    var blocks = cfg.blocks;
    function sens(bi) {
      if (sc.kind !== "comb") return [];
      if (!cfg.star) return sc.manual;
      var r = {};
      blocks[bi].stmts.forEach(function (s) { reads(s[2]).forEach(function (v) { r[v] = 1; }); });
      return Object.keys(r);
    }
    function frame(msg, extra) {
      frames.push(Object.assign({ msg: msg, env: clone(env), nba: clone(nba), active: active.slice(), delta: delta, blk: -1, st: -1, region: "active", changed: [] }, extra || {}));
    }

    if (sc.kind === "ff") {
      active = cfg.order.slice();
      frame("<b>posedge clk</b>: every <code>always @(posedge clk)</code> block wakes up and is placed in the <b>Active</b> region" + (blocks.length > 1 ? ", in an order the simulator chooses (here: " + active.map(function (b) { return "block " + (b + 1); }).join(", ") + ")." : "."), { region: "event" });
    } else {
      Object.keys(sc.stim).forEach(function (k) { env[k] = sc.stim[k]; sym[k] = k; });
      active = [0];
      frame("Input <b>a</b> changes 0 → 1. The block's sensitivity list " + (cfg.star ? "<code>@*</code>" : "<code>@(a or b or c)</code>") + " contains a, so the block is placed in the <b>Active</b> region.", { region: "event", changed: Object.keys(sc.stim) });
    }

    var guard = 0;
    for (;;) {
      while (active.length && guard++ < 50) {
        var bi = active.shift();
        frame("Run <b>block " + (bi + 1) + "</b>.", { blk: bi });
        blocks[bi].stmts.forEach(function (s, si) {
          var lhs = s[0], op = s[1], rhs = s[2];
          var v = evalNum(rhs, env, mask), sv = evalSym(rhs, sym);
          if (op === "=") {
            var old = env[lhs];
            env[lhs] = v; sym[lhs] = sv;
            var woke = [];
            if (sc.kind === "comb" && old !== v) blocks.forEach(function (_, bj) { if (bj !== bi && sens(bj).indexOf(lhs) >= 0 && active.indexOf(bj) < 0) { active.push(bj); woke.push(bj); } });
            frame("<code>" + lhs + " = " + rhs + "</code>: evaluate the right side (<b>" + v + "</b>) and update <b>" + lhs + "</b> <b>immediately</b>. Statements after this one see the new value.", { blk: bi, st: si, changed: [lhs] });
          } else {
            nba.push({ lhs: lhs, v: v, sym: sv });
            frame("<code>" + lhs + " &lt;= " + rhs + "</code>: evaluate the right side now (<b>" + v + "</b>), but only <b>schedule</b> the update in the NBA region. " + lhs + " keeps its old value for the rest of this block.", { blk: bi, st: si });
          }
        });
      }
      if (!nba.length) break;
      frame("The Active region is empty. Move to the <b>NBA region</b> and apply every scheduled update, in the order they were scheduled.", { region: "nba" });
      var changed = [];
      while (nba.length) {
        var u = nba.shift();
        if (env[u.lhs] !== u.v && changed.indexOf(u.lhs) < 0) changed.push(u.lhs);
        env[u.lhs] = u.v; sym[u.lhs] = u.sym;
        frame("NBA: <b>" + u.lhs + "</b> ← " + u.v + ".", { region: "nba", changed: [u.lhs] });
      }
      if (sc.kind === "comb") blocks.forEach(function (_, bj) {
        if (changed.some(function (c) { return sens(bj).indexOf(c) >= 0; }) && active.indexOf(bj) < 0) active.push(bj);
      });
      if (!active.length || guard > 40) break;
      delta++;
      frame("<b>" + changed.filter(function (c) { return sens(0).indexOf(c) >= 0; }).join(", ") + "</b> changed and is in the sensitivity list, so the block wakes up again: <b>delta cycle " + delta + "</b> (same simulation time, another pass).", { region: "event" });
    }
    frame("Nothing left to do: the time step is finished" + (delta > 1 ? " after <b>" + delta + "</b> delta cycles." : "."), { region: "done" });
    return { frames: frames, sym: sym, env: env, start: start, delta: delta };
  }

  /* What synthesis builds: each always block on its own, read top to bottom. */
  function synthesize(sc, cfg) {
    var mask = (1 << sc.width) - 1;
    if (sc.kind === "comb") {
      var env = clone(sc.vars);
      Object.keys(sc.stim).forEach(function (k) { env[k] = sc.stim[k]; });
      for (var it = 0; it < 4; it++) cfg.blocks.forEach(function (b) { b.stmts.forEach(function (s) { env[s[0]] = evalNum(s[2], env, mask); }); });
      return { env: env };
    }
    var next = {};
    cfg.blocks.forEach(function (b) {
      var sym = {}, late = {};
      Object.keys(sc.vars).forEach(function (k) { sym[k] = k; });
      b.stmts.forEach(function (s) {
        var sv = evalSym(s[2], sym);
        if (s[1] === "=") { sym[s[0]] = sv; next[s[0]] = sv; } else late[s[0]] = sv;
      });
      Object.keys(late).forEach(function (k) { next[k] = late[k]; });
    });
    return { next: next };
  }

  function init(root) {
    var sc = SCEN[0], cfg, res, idx = 0, timer = null;
    var pick = UI.seg(SCEN.map(function (s, i) { return [i, s.name]; }), 0, function (i) { load(SCEN[i]); });
    var intro = el("p", { class: "simnote" });
    var opts = el("div", { class: "btnrow" });
    var code = el("div", { class: "vcode" });
    var qbox = el("div", { class: "evq" });
    var vars = el("div");
    var msg = el("div", { class: "stepmsg" });
    var verdict = el("div");
    var btnPrev = el("button", { type: "button", class: "btn small", text: "◀ Back", onclick: function () { stop(); go(idx - 1); } });
    var btnNext = el("button", { type: "button", class: "btn small primary", text: "Step ▶", onclick: function () { stop(); go(idx + 1); } });
    var btnRun = el("button", { type: "button", class: "btn small", text: "Play", onclick: function () {
      if (timer) { stop(); return; }
      if (idx >= res.frames.length - 1) go(0);
      btnRun.textContent = "Pause";
      timer = setInterval(function () { if (idx >= res.frames.length - 1) stop(); else go(idx + 1); }, 900);
    } });
    var btnEnd = el("button", { type: "button", class: "btn small", text: "Run to end", onclick: function () { stop(); go(res.frames.length - 1); } });
    var counter = el("span", { class: "muted" });
    function stop() { clearInterval(timer); timer = null; btnRun.textContent = "Play"; }

    function load(s) {
      sc = s;
      cfg = { blocks: clone(s.blocks), order: s.blocks.map(function (_, i) { return i; }), star: true };
      intro.textContent = s.intro;
      buildOpts();
      recompute();
    }
    function buildOpts() {
      opts.innerHTML = "";
      opts.appendChild(el("button", { type: "button", class: "chip", text: "All =", onclick: function () { setAll("="); } }));
      opts.appendChild(el("button", { type: "button", class: "chip", text: "All <=", onclick: function () { setAll("<="); } }));
      if (sc.blocks.length > 1) opts.appendChild(UI.seg([[0, "Simulator runs block 1 first"], [1, "Block 2 first"]], cfg.order[0], function (v) { cfg.order = v ? [1, 0] : [0, 1]; recompute(); }));
      if (sc.kind === "comb") opts.appendChild(UI.seg([[true, "always @*"], [false, "always @(a or b or c)"]], true, function (v) { cfg.star = v; recompute(); }));
    }
    function setAll(op) { cfg.blocks.forEach(function (b) { b.stmts.forEach(function (s) { s[1] = op; }); }); recompute(); }
    function recompute() { stop(); res = simulate(sc, cfg); go(0); }

    function renderCode(f) {
      code.innerHTML = "";
      cfg.blocks.forEach(function (b, bi) {
        var head = sc.kind === "ff" ? "always @(posedge clk) begin" : "always " + (cfg.star ? "@*" : "@(a or b or c)") + " begin";
        var blk = el("div", { class: "vblk" + (f.blk === bi ? " run" : "") });
        blk.appendChild(el("div", { class: "vl" }, [el("span", { class: "kw", text: head }), cfg.blocks.length > 1 ? el("span", { class: "c", text: "   // block " + (bi + 1) }) : null]));
        b.stmts.forEach(function (s, si) {
          var opb = el("button", { type: "button", class: "opbtn" + (s[1] === "<=" ? " nb" : ""), title: "Click to switch between = and <=", text: s[1], onclick: function () { s[1] = s[1] === "=" ? "<=" : "="; recompute(); } });
          var up = el("button", { type: "button", class: "mv", title: "Move up", text: "↑", disabled: si === 0, onclick: function () { var t = b.stmts[si - 1]; b.stmts[si - 1] = s; b.stmts[si] = t; recompute(); } });
          var line = el("div", { class: "vl stmt" + (f.blk === bi && f.st === si ? " cur" : "") }, ["  ", el("b", { text: s[0] }), " ", opb, " " + s[2] + ";", b.stmts.length > 1 ? up : null]);
          blk.appendChild(line);
        });
        blk.appendChild(el("div", { class: "vl" }, [el("span", { class: "kw", text: "end" })]));
        code.appendChild(blk);
      });
    }

    function go(i) {
      idx = Math.max(0, Math.min(res.frames.length - 1, i));
      var f = res.frames[idx];
      renderCode(f);
      msg.innerHTML = "<span class='region r-" + f.region + "'>" + ({ event: "EVENT", active: "ACTIVE", nba: "NBA", done: "DONE" })[f.region] + "</span> " + f.msg;
      counter.textContent = "step " + (idx + 1) + " / " + res.frames.length + (f.delta > 1 ? " · delta " + f.delta : "");
      btnPrev.disabled = idx === 0; btnNext.disabled = idx === res.frames.length - 1;
      qbox.innerHTML =
        "<div><small>Active region</small>" + (f.active.length ? f.active.map(function (b) { return "<span class='qi'>block " + (b + 1) + "</span>"; }).join("") : "<span class='muted'>empty</span>") + "</div>" +
        "<div><small>NBA region (scheduled updates)</small>" + (f.nba.length ? f.nba.map(function (u) { return "<span class='qi nb'>" + u.lhs + " ← " + u.v + "</span>"; }).join("") : "<span class='muted'>empty</span>") + "</div>";
      var names = Object.keys(sc.vars);
      vars.innerHTML = "<table class='tt'><tr><th>variable</th>" + names.map(function (n) { return "<th>" + n + "</th>"; }).join("") + "</tr>" +
        "<tr><td>before the edge</td>" + names.map(function (n) { return "<td>" + res.start[n] + "</td>"; }).join("") + "</tr>" +
        "<tr class='cur'><td>now</td>" + names.map(function (n) { return "<td" + (f.changed.indexOf(n) >= 0 ? " class='chg'" : "") + ">" + f.env[n] + "</td>"; }).join("") + "</tr></table>";
      verdict.innerHTML = idx === res.frames.length - 1 ? judge() : "<p class='simnote'>Step to the end to see the verdict.</p>";
    }

    function judge() {
      var syn = synthesize(sc, cfg), h = "";
      if (sc.kind === "comb") {
        var okSim = res.env.y === syn.env.y && res.env.tmp === syn.env.tmp;
        h += "<table class='kv'><tr><th>Simulation result</th><td>tmp = " + res.env.tmp + ", y = " + res.env.y + " (" + res.delta + " delta cycle" + (res.delta > 1 ? "s" : "") + ")</td></tr>" +
          "<tr><th>Synthesised gates</th><td>tmp = " + syn.env.tmp + ", y = " + syn.env.y + " (synthesis ignores the sensitivity list)</td></tr></table>";
        var nb = cfg.blocks[0].stmts.some(function (s) { return s[1] === "<="; });
        var yFirst = cfg.blocks[0].stmts[0][0] === "y";
        var tmpBlocking = cfg.blocks[0].stmts.some(function (s) { return s[0] === "tmp" && s[1] === "="; });
        if (!okSim) h += "<div class='verdict bad'><b>Simulation-synthesis mismatch.</b> " +
          (yFirst && tmpBlocking
            ? "y is computed from tmp <i>before</i> tmp is updated in this pass, and a block cannot wake itself up while it is running, so y stays stale."
            : "y is stale because tmp changed in the NBA region, but tmp is not in the sensitivity list, so the block never ran again.") +
          " The gates on silicon would give y = " + syn.env.y + ". Use <code>always @*</code>, blocking <code>=</code>, and assign each temporary before reading it.</div>";
        else if (nb && res.delta > 1) h += "<div class='verdict warnv'><b>Correct, but wasteful.</b> With <code>&lt;=</code> the first pass computes y from the old tmp (a zero-time glitch), and the block has to run again. Every extra delta cycle costs simulation time. Combinational logic: use <code>=</code>.</div>";
        else if (nb) h += "<div class='verdict warnv'><b>Correct here, but against the rule.</b> It happens to settle in one pass. Keep combinational blocks to <code>=</code> only, so you never have to reason about which case you are in.</div>";
        else h += "<div class='verdict ok'><b>Correct in one pass.</b> Blocking assignments in a combinational block behave like wires read top to bottom: tmp is ready before y needs it.</div>";
        return h;
      }
      var keys = Object.keys(sc.intended);
      var rows = keys.map(function (k) {
        var s = res.sym[k], y = syn.next[k] || k, ok = y === sc.intended[k], match = s === y;
        return "<tr><td><b>" + k + "</b></td><td>" + res.env[k] + "</td><td>" + k + "⁺ = " + s + "</td><td>" + k + ".D = " + y + "</td><td>" + k + ".D = " + sc.intended[k] + "</td><td>" + (ok && match ? "✔" : "✘") + "</td></tr>";
      }).join("");
      h += "<div class='table-scroll'><table class='tt'><tr><th>reg</th><th>value after</th><th>simulation gives</th><th>synthesis builds</th><th>intended</th><th></th></tr>" + rows + "</table></div>";
      var simMis = keys.some(function (k) { return res.sym[k] !== (syn.next[k] || k); });
      var wrong = keys.some(function (k) { return (syn.next[k] || k) !== sc.intended[k]; });
      var anyBlocking = cfg.blocks.some(function (b) { return b.stmts.some(function (s) { return s[1] === "="; }); });
      if (simMis) h += "<div class='verdict bad'><b>Race: simulation-synthesis mismatch.</b> Synthesis builds each always block separately, so the hardware is the intended swap, but simulation depends on which block runs first. Flip the block order and the simulated result changes. Use <code>&lt;=</code> in every clocked block.</div>";
      else if (wrong) h += "<div class='verdict bad'><b>Wrong hardware.</b> A blocking assignment updates at once, so the next statement reads the <i>new</i> value instead of the flip-flop's output. Simulation and synthesis agree here, they are both wrong: " + (sc.id === "pipe" ? "the chain collapses and every stage loads d." : "both registers end up with b.") + "</div>";
      else if (anyBlocking) h += "<div class='verdict warnv'><b>Works, but fragile.</b> The order happens to be right (each stage is read before it is overwritten). The next person to reorder these lines or add one in the middle breaks it silently. Use <code>&lt;=</code> and the order stops mattering.</div>";
      else h += "<div class='verdict ok'><b>Correct, in any order.</b> Every right-hand side is read in the Active region before any register changes in the NBA region, which is exactly how edge-triggered flip-flops behave. Try reordering: nothing changes.</div>";
      return h;
    }

    UI.keys(root, { arrowright: function () { stop(); go(idx + 1); }, arrowleft: function () { stop(); go(idx - 1); } });
    root.appendChild(el("div", { class: "simbar" }, [pick]));
    root.appendChild(intro);
    root.appendChild(opts);
    root.appendChild(el("div", { class: "nbalayout" }, [
      el("div", {}, [code, el("p", { class: "simnote", html: "Click an operator to switch <code>=</code> / <code>&lt;=</code>. Arrows reorder statements." })]),
      el("div", {}, [qbox, vars])
    ]));
    root.appendChild(el("div", { class: "btnrow" }, [btnPrev, btnNext, btnRun, btnEnd, counter]));
    root.appendChild(msg);
    root.appendChild(verdict);
    load(SCEN[0]);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="nba"]').forEach(init);
  });
})();

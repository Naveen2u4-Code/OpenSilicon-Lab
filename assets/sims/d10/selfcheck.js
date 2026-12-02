/* D10 · Testbench basics: the same vector file run against the FIFO by a testbench that only
   prints ($monitor) and by a self-checking one (tb_basic.sv). The vector file holds the inputs
   and the expected outputs written by the reference model; the cursor steps through it. */
(function () {
  "use strict";
  var el = UI.el, hex2 = function (v) { return D10.hex2(v); };

  function build(kind, bug, seed) {
    var ops = kind === "directed" ? D10.gen("directed") : D10.gen("random", 60, seed);
    var r = D10.run(bug, ops, true);
    var vec = [], errs = [], n = ops.length;
    for (var i = 1; i <= n; i++) {                 // trace[0] is the idle cycle after reset
      var t = r.trace[i], exp = { empty: t.occ === 0 ? 1 : 0, full: t.occ === D10.DEPTH ? 1 : 0, count: t.occ, rdata: t.occ ? t.head : null };
      var bad = [];
      if (t.out.empty !== exp.empty) bad.push(["empty", t.out.empty, exp.empty]);
      if (t.out.full !== exp.full) bad.push(["full", t.out.full, exp.full]);
      if (t.out.count !== exp.count) bad.push(["count", t.out.count, exp.count]);
      if (exp.rdata !== null && t.out.rdata !== exp.rdata) bad.push(["rdata", t.out.rdata, exp.rdata]);
      vec.push({ op: t.op, out: t.out, exp: exp, bad: bad });
      bad.forEach(function (b) { errs.push({ n: i, b: b }); });
    }
    return { vec: vec, errs: errs };
  }

  function init(root) {
    var s = { kind: "directed", bug: 0, mode: "check", seed: 18, cur: 0 };
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["monitor", "print only ($monitor)"], ["check", "self-checking"]], s.mode, function (v) { s.mode = v; render(); }));
    bar.appendChild(UI.seg([["directed", "directed.vec"], ["random", "60 random vectors"]], s.kind, function (v) { s.kind = v; s.cur = 0; render(); }));
    var bugSel = el("select");
    D10.BUGS.forEach(function (b) { bugSel.appendChild(el("option", { value: b[0], text: b[1] })); });
    bugSel.addEventListener("change", function () { s.bug = +bugSel.value; render(); });
    bar2.appendChild(el("label", {}, ["DUT: ", bugSel]));
    var cursor = UI.slider("vector", 1, 29, 1, 1, String, function (v) { s.cur = v - 1; render(); });
    bar2.appendChild(cursor);
    var seedSl = UI.slider("seed", 1, 60, 1, s.seed, String, function (v) { s.seed = v; render(); });
    bar2.appendChild(seedSl);
    var grid = el("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.6rem;align-items:start" });
    var file = el("pre", { class: "mini", style: "height:15em;overflow:auto;margin:0" });
    var con = el("pre", { class: "mini", style: "height:15em;overflow:auto;margin:0" });
    grid.appendChild(el("div", {}, [el("small", { text: "vector file (inputs | expected outputs)" }), file]));
    grid.appendChild(el("div", {}, [el("small", { text: "simulator console" }), con]));
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(grid); root.appendChild(canvas); root.appendChild(info); root.appendChild(note);
    UI.keys(root, { n: function () { if (s.cur < cursor.input.max - 1) { s.cur++; render(); } }, b: function () { if (s.cur > 0) { s.cur--; render(); } } });

    function render() {
      seedSl.style.display = s.kind === "random" ? "" : "none";
      var r = build(s.kind, s.bug, s.seed), v = r.vec, n = v.length;
      cursor.input.max = n; if (s.cur > n - 1) s.cur = n - 1; cursor.input.value = s.cur + 1; cursor.refresh();
      // vector file
      var lines = ["# push pop wdata | empty full count rdata"];
      v.forEach(function (x, i) {
        var l = x.op[0] + " " + x.op[1] + " " + hex2(x.op[2]) + " | " + x.exp.empty + " " + x.exp.full + " " + x.exp.count + " " + (x.exp.rdata === null ? "--" : hex2(x.exp.rdata));
        lines.push((i === s.cur ? "▶ " : "  ") + l);
      });
      file.textContent = lines.join("\n");
      var lh = file.scrollHeight / lines.length; file.scrollTop = Math.max(0, (s.cur - 4) * lh);
      // console
      var out = [];
      if (s.mode === "monitor") {
        v.forEach(function (x, i) {
          if (i > s.cur) return;
          out.push(String(i * 10 + 20).padStart(4) + " push=" + x.op[0] + " pop=" + x.op[1] + " wdata=" + hex2(x.op[2]) + " | empty=" + x.out.empty + " full=" + x.out.full + " count=" + x.out.count + " rdata=" + (x.out.empty ? "xx" : hex2(x.out.rdata)));
        });
        if (s.cur === n - 1) out.push("$finish called at " + (n * 10 + 20) + " ns");
      } else {
        var shown = 0;
        r.errs.forEach(function (e) {
          if (e.n - 1 > s.cur || shown >= 10) return;
          shown++;
          out.push("FAIL vector " + e.n + ": " + e.b[0] + " = " + e.b[1] + ", expected " + e.b[2]);
        });
        if (s.cur === n - 1) {
          var checks = 0; v.forEach(function (x) { checks += 3 + (x.exp.rdata !== null ? 1 : 0); });
          out.push(n + " vectors, " + checks + " checks, " + r.errs.length + " errors");
          out.push(r.errs.length ? "FAIL tb_basic" : "PASS tb_basic");
        } else if (!out.length) out.push("(running: nothing to report yet)");
      }
      con.textContent = out.join("\n"); con.scrollTop = con.scrollHeight;
      // waveform
      var rows = { push: [], pop: [], wdata: [], empty: [], full: [], count: [], rdata: [], err: [] };
      v.forEach(function (x) {
        rows.push.push(x.op[0]); rows.pop.push(x.op[1]); rows.wdata.push(x.op[0] ? hex2(x.op[2]) : "");
        rows.empty.push(x.out.empty); rows.full.push(x.out.full); rows.count.push(x.out.count);
        rows.rdata.push(x.out.empty ? "" : hex2(x.out.rdata)); rows.err.push(x.bad.length ? "x" : 0);
      });
      var sig = [
        { name: "push", values: rows.push }, { name: "pop", values: rows.pop }, { name: "wdata", values: rows.wdata, bus: true },
        { name: "empty", values: rows.empty }, { name: "full", values: rows.full }, { name: "count", values: rows.count, bus: true },
        { name: "rdata", values: rows.rdata, bus: true }
      ];
      if (s.mode === "check") sig.push({ name: "mismatch", values: rows.err });
      Wave.draw(canvas, sig, { rowH: 25, labelW: 70, cursor: s.cur + 0.5 });
      var x = v[s.cur];
      info.innerHTML = "<span>vector <b>" + (s.cur + 1) + "</b> / " + n + "</span><span>DUT: empty " + x.out.empty + ", full " + x.out.full + ", count " + x.out.count + "</span>" +
        "<span>expected: empty " + x.exp.empty + ", full " + x.exp.full + ", count " + x.exp.count + "</span>" +
        (x.bad.length ? "<span><b style='color:#d64545'>mismatch: " + x.bad.map(function (b) { return b[0]; }).join(", ") + "</b></span>" : "");
      var msg;
      if (s.mode === "monitor") msg = "The print-only testbench shows every value, and decides nothing. Someone has to read the lines (or the waveform) and know what each one should be. With a bug selected, find it yourself: then switch to self-checking and see how long it took the testbench.";
      else if (!s.bug) msg = "The self-checking testbench compares every output with the expected value from the file at each falling edge, prints only failures, and ends with one word: PASS. That word is what a regression collects from thousands of runs.";
      else if (!r.errs.length) msg = "PASS, but the DUT has a bug: these vectors never create the situation that triggers it. A self-checking testbench only checks what its stimulus exercises. " +
        (s.kind === "directed" ? "Try the random vectors." : "With this seed, 60 random cycles were not enough; most other seeds find it.");
      else msg = "The first failure points at the vector and the signal. Every later failure is usually a consequence of the first: debug from the top of the log.";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="selfcheck"]').forEach(init); });
})();

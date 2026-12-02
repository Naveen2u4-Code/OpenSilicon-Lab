/* D10 · Directed vs random tests: the lab's FIFO with one of four bugs, hunted by the lab's
   generators. Same random numbers as tb_layered.sv, so seed 1 gives the lab's cycle numbers.
   Shows the fill level over time, the coverage items, the bug matrix and a 100-seed sweep. */
(function () {
  "use strict";
  var el = UI.el;
  var TESTS = [["directed", "directed"], ["random", "random 50/50"], ["biased", "biased phases"], ["skew", "random 30/70"]];

  function plot(canvas, r, n) {
    var dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = 170;
    canvas.style.height = H + "px"; canvas.width = W * dpr; canvas.height = H * dpr;
    var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var L = 34, R = 10, T = 12, B = 24, css = Wave.css;
    var span = Math.min(n, r.trace.length), dx = (W - L - R) / span, dy = (H - T - B) / 8;
    c.font = "11px " + css("--mono"); c.fillStyle = css("--ink-2"); c.textAlign = "right"; c.textBaseline = "middle";
    [0, 4, 8].forEach(function (v) {
      var y = H - B - v * dy; c.fillText(v, L - 6, y);
      c.strokeStyle = css("--line"); c.beginPath(); c.moveTo(L, y); c.lineTo(W - R, y); c.stroke();
    });
    c.textAlign = "center"; c.textBaseline = "top"; c.fillText("cycle →  (fill level of the model)", L + (W - L - R) / 2, H - B + 8);
    c.strokeStyle = css("--digital"); c.lineWidth = 1.5; c.beginPath();
    for (var i = 0; i < span; i++) {
      var y = H - B - r.trace[i].occ * dy, x = L + i * dx;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      c.lineTo(x + dx, y);
    }
    c.stroke();
    if (r.first > 0 && r.first <= span) {
      var fx = L + (r.first - 1) * dx;
      c.strokeStyle = "#d64545"; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, T - 4); c.lineTo(fx, H - B); c.stroke();
      c.fillStyle = "#d64545"; c.textAlign = fx > W - 120 ? "right" : "left"; c.textBaseline = "top";
      c.fillText(" first mismatch, cycle " + r.first, fx, T - 6);
    }
  }

  function init(root) {
    var s = { test: "random", bug: 3, seed: 1, n: 2000 };
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" });
    bar.appendChild(UI.seg(TESTS, s.test, function (v) { s.test = v; render(); }));
    var bugSel = el("select");
    D10.BUGS.forEach(function (b) { bugSel.appendChild(el("option", { value: b[0], text: b[1] })); });
    bugSel.value = s.bug;
    bugSel.addEventListener("change", function () { s.bug = +bugSel.value; render(); });
    bar2.appendChild(el("label", {}, ["DUT: ", bugSel]));
    bar2.appendChild(UI.slider("seed", 1, 100, 1, s.seed, String, function (v) { s.seed = v; render(); }));
    bar2.appendChild(UI.slider("cycles", 50, 2000, 50, s.n, String, function (v) { s.n = v; render(); }));
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" });
    var grid = el("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:.8rem;align-items:start" });
    var cov = el("div", { class: "ttwrap" }), mat = el("div", { class: "ttwrap" });
    grid.appendChild(cov); grid.appendChild(mat);
    var sweepBtn = el("button", { type: "button", class: "btn small", text: "run seeds 1 to 100" });
    var sweep = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(canvas); root.appendChild(info); root.appendChild(grid);
    root.appendChild(el("div", { class: "simbar", style: "margin-top:.6rem" }, [sweepBtn])); root.appendChild(sweep); root.appendChild(note);
    sweepBtn.addEventListener("click", function () {
      var found = 0, cyc = [];
      for (var sd = 1; sd <= 100; sd++) {
        var r = D10.run(s.bug, D10.gen(s.test, s.n, sd));
        if (r.first > 0) { found++; cyc.push(r.first); }
      }
      cyc.sort(function (a, b) { return a - b; });
      sweep.innerHTML = "<span>" + D10.BUGS[s.bug][1] + ", " + TESTS.filter(function (t) { return t[0] === s.test; })[0][1] + ", " + s.n + " cycles:</span>" +
        (s.bug ? "<span>caught by <b>" + found + " / 100</b> seeds</span>" + (cyc.length ? "<span>first mismatch: fastest <b>" + cyc[0] + "</b>, median <b>" + cyc[Math.floor(cyc.length / 2)] + "</b>, slowest <b>" + cyc[cyc.length - 1] + "</b> cycles</span>" : "")
          : "<span>failing seeds: <b>" + found + "</b> (must be 0 without a bug)</span>");
    });

    function render() {
      sweep.innerHTML = "";
      var ops = D10.gen(s.test, s.n, s.seed), r = D10.run(s.bug, ops, true);
      plot(canvas, r, r.trace.length);
      var w = r.firstWhat;
      info.innerHTML = "<span>" + (s.test === "directed" ? "directed list: " + ops.length + " cycles" : s.n + " cycles, seed " + s.seed) + "</span><span>" + r.checks + " checks</span>" +
        (r.first > 0 ? "<span><b style='color:#d64545'>FAIL</b>: first mismatch at cycle <b>" + r.first + "</b>: " + w[0] + " DUT " + w[1] + ", model " + w[2] + "</span><span>" + r.errors + " mismatches in total</span>"
          : "<span><b style='color:var(--ok)'>PASS</b>" + (s.bug ? " (the bug escaped)" : "") + "</span>");
      var h = "<table class='tt'><tr><th>plan item</th><th>cycles</th><th>first hit</th></tr>";
      D10.COV.forEach(function (c) {
        var k = r.cov[c[0]];
        h += "<tr class='" + (k ? "" : "diff") + "'><td style='text-align:left'>" + c[0] + " " + c[1] + "</td><td>" + k + "</td><td>" + (k ? r.covFirst[c[0]] : "missed") + "</td></tr>";
      });
      cov.innerHTML = h + "</table>";
      var m = "<table class='tt'><tr><th>seed " + s.seed + ", " + s.n + " cycles</th>" + TESTS.map(function (t) { return "<th>" + t[1] + "</th>"; }).join("") + "</tr>";
      D10.BUGS.forEach(function (b) {
        m += "<tr" + (b[0] === s.bug ? " class='cur'" : "") + "><td style='text-align:left'>" + b[1] + "</td>";
        TESTS.forEach(function (t) {
          var x = D10.run(b[0], D10.gen(t[0], s.n, s.seed));
          m += "<td" + (t[0] === s.test && b[0] === s.bug ? " style='outline:2px solid var(--digital)'" : "") + ">" + (x.first > 0 ? "<b style='color:#d64545'>@" + x.first + "</b>" : "pass") + "</td>";
        });
        m += "</tr>";
      });
      mat.innerHTML = m + "</table>";
      var missed = D10.COV.filter(function (c) { return !r.cov[c[0]]; }).map(function (c) { return c[0]; });
      var msg;
      if (s.test === "directed") msg = "The directed list fills the FIFO, overflows it, drains it, underflows it and does push + pop together at level 3, in 29 cycles. It finds BUG_1 and BUG_2 at once, and never tries push + pop on a full or an empty FIFO (F5 and F6 missed), so BUG_3 and BUG_4 pass.";
      else if (s.test === "skew") msg = "Pop is more likely than push, so the FIFO almost never fills: F1, F3 and F5 are missed, and every bug that lives at full passes. Random stimulus finds only what its distribution reaches; the coverage table is what tells you.";
      else if (s.test === "biased") msg = "Phases of 200 cycles push the FIFO to full, then to empty, then balance. Every plan item is hit many times. Bias is how random tests are steered towards corners without writing each case by hand.";
      else msg = "Each cycle pushes and pops with probability 1/2: a random walk that touches every corner of an 8-entry FIFO within a few hundred cycles. Change the seed: the cycle of the first mismatch moves, which is why regressions run many seeds.";
      if (missed.length && s.test !== "directed" && s.test !== "skew") msg += " Missed with this seed and length: " + missed.join(", ") + ".";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="bughunt"]').forEach(init); });
})();

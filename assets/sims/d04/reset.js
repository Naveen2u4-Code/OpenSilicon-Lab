/* D04 · Reset strategy explorer. Two flip-flops that should always agree (both toggle
   every clock after reset) are reset in three ways: synchronous, asynchronous, and
   asynchronous assert with synchronous release through labs/d04/rtl/reset_sync.sv.
   Move the reset release towards a clock edge, or stop the clock during reset. */
(function () {
  "use strict";
  var el = UI.el;
  var T = 120, PER = 10, ASSERT = 3, EDGE = 65;   // power-up at t = 0, reset asserted at t = 3   // rising edges at 5, 15, 25 ...

  var STYLES = [["sync", "Synchronous"], ["async", "Asynchronous"], ["arsr", "Async assert, sync release"]];
  var CODE = {
    sync: "always_ff @(posedge clk)          // reset is just data\n  if (!rst_n) q <= 1'b0;\n  else        q <= ~q;",
    async: "always_ff @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 1'b0;            // flop's clear pin\n  else        q <= ~q;",
    arsr: "reset_sync u_rs (.clk, .rst_n_in(rst_n), .rst_n_out(rst_n_s));\n\nalways_ff @(posedge clk or negedge rst_n_s)\n  if (!rst_n_s) q <= 1'b0;\n  else          q <= ~q;"
  };

  function run(style, off, gated) {
    var rel = EDGE + off, S = { clk: [], raw: [], m1: [], rs: [], a: [], b: [] };
    var a = "x", b = "x", m1 = "x", rs = "x", pclk = 0, metaA = false, metaB = false, rsMeta = false, edges = [], bad = false, resetSeen = false;
    for (var t = 0; t < T; t++) {
      var inRst = t >= ASSERT && t < rel;
      var clk = gated && inRst ? 0 : (t % PER >= 5 ? 1 : 0);
      var raw = inRst ? 0 : 1;
      var edge = clk && !pclk;
      var near = edge && Math.abs(t - rel) <= 1;       // release inside the recovery/removal window
      if (edge) edges.push(t);
      metaA = metaA && !edge; metaB = metaB && !edge; rsMeta = rsMeta && !edge;

      var rsPrev = rs;                                  // what the design flops sample at this edge
      if (style === "arsr") {
        if (!raw) { m1 = 0; rs = 0; }
        else if (edge) { rs = m1; m1 = 1; if (near) rsMeta = true; }   // 1st flop may go metastable; it settles to 1
      }
      var rstv = style === "arsr" ? rs : raw;
      var rstEdge = style === "arsr" ? rsPrev && rs : rstv;

      if (style === "async" && !rstv) { a = 0; b = 0; resetSeen = true; }
      if (edge) {
        if (style === "sync") {
          if (near) { a = a === "x" ? "x" : a ^ 1; metaA = true; metaB = true; bad = true; }      // A saw release, B did not
          else if (!raw) { a = 0; b = 0; resetSeen = true; }
          else { a = a === "x" ? "x" : a ^ 1; b = b === "x" ? "x" : b ^ 1; }
        } else if (rstEdge || (style === "async" && near)) {
          if (style === "async" && near) { a = a ^ 1; metaA = true; metaB = true; bad = true; }
          else { a = a === "x" ? "x" : a ^ 1; b = b === "x" ? "x" : b ^ 1; }
        }
      }
      if (style === "arsr" && !rstv) { a = 0; b = 0; resetSeen = true; }
      S.clk.push(clk); S.raw.push(raw); S.m1.push(rsMeta ? "m" : m1); S.rs.push(rs);
      S.a.push(metaA ? "m" : a); S.b.push(metaB ? "m" : b);
      pclk = clk;
    }
    return { S: S, edges: edges, bad: bad, resetSeen: resetSeen, rel: rel };
  }

  function init(root) {
    var style = "async", off = -1, gated = false;
    var canvas = el("canvas", { class: "wavecanvas" });
    var code = el("pre", { class: "mini" });
    var verdict = el("div");
    var sl = UI.slider("Reset release relative to the clock edge at t = " + EDGE + ":", -5, 4, 1, off, function (v) { return (v > 0 ? "+" : "") + v + " ns"; }, function (v) { off = v; upd(); });
    var gate = el("input", { type: "checkbox" });
    gate.addEventListener("change", function () { gated = gate.checked; upd(); });

    function upd() {
      var r = run(style, off, gated), S = r.S;
      var sig = [{ name: "clk", values: S.clk, color: Wave.css("--ink-3") }, { name: "rst_n", values: S.raw, color: Wave.css("--analog") }];
      if (style === "arsr") sig.push({ name: "meta", values: S.m1, color: Wave.css("--ink-3") }, { name: "rst_n_s", values: S.rs, color: Wave.css("--warn") });
      sig.push({ name: "q (flop A)", values: S.a }, { name: "q (flop B)", values: S.b });
      Wave.draw(canvas, sig, { capacity: T, rowH: 30, labelW: 84, edges: r.edges, cursor: r.rel });
      code.textContent = CODE[style];
      var near = Math.abs(off) <= 1, v;
      if (!r.resetSeen) v = "<div class='verdict bad'><b>Never reset.</b> A synchronous reset is only seen at a clock edge. With the clock stopped (gated, or a PLL not locked yet) the flops stay at their power-up value, x, through the whole reset pulse.</div>";
      else if (r.bad) v = "<div class='verdict bad'><b>The flops disagree.</b> Reset was released " + Math.abs(off) + " ns " + (off < 0 ? "before" : off > 0 ? "after" : "at") + " the clock edge, inside the flops' recovery/removal window (the setup/hold of a reset). Flop A left reset on this edge, flop B on the next one, and both may go metastable on the way. An FSM whose state bits disagree is in an illegal state. " + (style === "sync" ? "A synchronous reset does not escape this: an unsynchronised rst_n is just another asynchronous input." : "") + "</div>";
      else if (style === "arsr") v = "<div class='verdict ok'><b>Clean.</b> rst_n_s falls the instant rst_n falls (no clock needed), but rises only on a clock edge, two edges after the release" + (near ? ". The first synchronizer flop may go metastable (orange), but it has a whole clock period to settle before the second flop samples it" : "") + ". Every flop in the domain leaves reset on the same edge. This is the standard ASIC reset scheme.</div>";
      else if (style === "async") v = "<div class='verdict warnv'><b>Works this time.</b> The flops cleared immediately, without a clock, and the release landed far enough from a clock edge. Slide the release to within ±1 ns of the edge to see what happens when it does not.</div>";
      else v = "<div class='verdict warnv'><b>Works this time.</b> The flops reset at the first clock edge inside the pulse. Now stop the clock during reset, or move the release next to the edge.</div>";
      verdict.innerHTML = v;
    }

    var seg = UI.seg(STYLES, style, function (v) { style = v; upd(); });
    root.appendChild(el("div", { class: "simbar" }, [seg, el("label", { class: "optcheck" }, [gate, " Clock stopped during reset"])]));
    root.appendChild(el("div", { class: "controls" }, [sl]));
    root.appendChild(canvas);
    root.appendChild(code);
    root.appendChild(verdict);
    root.appendChild(el("p", { class: "simnote", text: "Flops A and B both toggle every clock after reset, so they should always be equal. Red = x (unknown), orange = metastable. Dotted lines are rising clock edges; the solid cursor marks the reset release." }));
    upd();
    window.addEventListener("resize", upd);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="reset"]').forEach(init);
  });
})();

/* D11 · What randomize() produces. Pick a constraint block and draw 2000 (a, b) pairs the way
   the SystemVerilog standard defines it: every solution that satisfies the constraints is equally
   likely, unless dist or solve...before says otherwise. Left: scatter of (a, b); right: how often
   each operand class of a appears. All sampling is exact (no approximation of the solver). */
(function () {
  "use strict";
  var el = UI.el;
  var CLS = ["0x00", "0x7F", "0x80", "0xFF", "1..7E", "81..FE"];
  function cls(x) { return x === 0 ? 0 : x === 0x7f ? 1 : x === 0x80 ? 2 : x === 0xff ? 3 : x < 0x80 ? 4 : 5; }
  function Rng(seed) { this.s = (seed * 2654435761) >>> 0 || 1; }
  Rng.prototype.f = function () { var s = this.s; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; this.s = s >>> 0; return this.s / 4294967296; };
  Rng.prototype.int = function (n) { return Math.floor(this.f() * n); };
  function pickW(r, w) { var t = w.reduce(function (a, b) { return a + b; }, 0), x = r.f() * t; for (var i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return w.length - 1; }
  function ofKind(k, r) { return k < 4 ? [0, 0x7f, 0x80, 0xff][k] : k === 4 ? 1 + r.int(126) : 0x81 + r.int(126); }

  var SETS = {
    none: { code: "class alu_tx;\n  rand bit [7:0] a, b;\nendclass",
      draw: function (r) { return [r.int(256), r.int(256)]; },
      note: "No constraints: all 65,536 pairs are equally likely. The corner values 0x00, 0x7F, 0x80 and 0xFF each appear about once in 256 draws (the thin bars), so a test of 500 draws sees each only about twice, and a pair like 0x80 + 0x80 about once in 65,536." },
    lt: { code: "rand bit [7:0] a, b;\nconstraint c_lt { a < b; }",
      draw: function (r) { for (;;) { var a = r.int(256), b = r.int(256); if (a < b) return [a, b]; } },
      note: "a < b leaves 32,640 legal pairs, all equally likely. Small values of a have many more partners b than large ones (a = 0 has 255, a = 254 has one), so a comes out heavily skewed towards small values. This is correct behaviour, and often a surprise. Solvers do not all hit the standard's distribution exactly: Verilator 5.050 gave a < 0x80 in 87 % of 2000 draws, where uniform solutions give 75 % (shown here)." },
    before: { code: "rand bit [7:0] a, b;\nconstraint c_lt { a < b; solve a before b; }",
      draw: function (r) { var a = r.int(255); return [a, a + 1 + r.int(255 - a)]; },
      note: "solve a before b picks a first, uniformly over its legal values 0 to 254, then b among the values that remain. The set of legal pairs is the same as before; only the probabilities change. Now b is the skewed one, crowded near 0xFF. Verilator 5.050 agrees here: a < 0x80 in 50 % of 2000 draws." },
    dist: { code: "rand bit [2:0] a_kind;\nconstraint c_k { a_kind dist { 0:=1, 1:=1, 2:=1, 3:=1, 4:=2, 5:=2 }; }\nconstraint c_a { a_kind == 0 -> a == 8'h00;  a_kind == 1 -> a == 8'h7f;\n                 a_kind == 2 -> a == 8'h80;  a_kind == 3 -> a == 8'hff;\n                 a_kind == 4 -> a inside {[8'h01:8'h7e]};\n                 a_kind == 5 -> a inside {[8'h81:8'hfe]}; }",
      draw: function (r) { return [ofKind(pickW(r, [1, 1, 1, 1, 2, 2]), r), ofKind(pickW(r, [1, 1, 1, 1, 2, 2]), r)]; },
      note: "The lab's alu_corner_tx: a selector variable chooses a class of value with dist weights, and implications turn the class into a value. Half of all operands are now one of the four corner values: the scatter shows them as lines along the edges and the centre." },
    same: { code: "// alu_corner_tx, plus:\nrand bit same;\nconstraint c_same { same dist { 1 := 1, 0 := 4 }; }\nconstraint c_b { same -> b == a; ... }",
      draw: function (r) { var a = ofKind(pickW(r, [1, 1, 1, 1, 2, 2]), r); return [a, r.f() < 0.2 ? a : ofKind(pickW(r, [1, 1, 1, 1, 2, 2]), r)]; },
      note: "One draw in five forces b == a: the diagonal. That is what SUB with a == b needs (the corner of BUG_1), and it would otherwise come up once in 256 draws. Each corner case in the verification plan gets a constraint aimed at it." }
  };

  function init(root) {
    var set = "none", seed = 1, N = 2000;
    var bar = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["none", "no constraint"], ["lt", "a < b"], ["before", "a < b, solve a before b"], ["dist", "dist (corner)"], ["same", "dist + a == b"]], set, function (v) { set = v; render(); }));
    var bar2 = el("div", { class: "simbar" });
    bar2.appendChild(UI.slider("seed", 1, 30, 1, seed, String, function (v) { seed = v; render(); }));
    var code = el("pre", { class: "mini" });
    var grid = el("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.8rem;align-items:start" });
    var sc = el("canvas", { class: "wavecanvas" }), hist = el("canvas", { class: "wavecanvas" });
    grid.appendChild(sc); grid.appendChild(hist);
    var info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(code); root.appendChild(grid); root.appendChild(info); root.appendChild(note);

    function prep(cv, H) {
      var dpr = window.devicePixelRatio || 1, W = cv.clientWidth; cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr;
      var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); return [c, W];
    }
    function render() {
      var S = SETS[set], r = new Rng(seed), pts = [], ca = [0, 0, 0, 0, 0, 0], cb = [0, 0, 0, 0, 0, 0], eq = 0, mm = 0, ahalf = 0;
      for (var i = 0; i < N; i++) {
        var p = S.draw(r); pts.push(p); ca[cls(p[0])]++; cb[cls(p[1])]++;
        if (p[0] === p[1]) eq++; if (p[0] === 0x80 && p[1] === 0x80) mm++; if (p[0] < 128) ahalf++;
      }
      code.textContent = S.code;
      var css = Wave.css, H = 240, t = prep(sc, H), c = t[0], W = t[1], side = Math.min(W - 40, H - 30), L = 30, T = 6;
      c.strokeStyle = css("--line"); c.strokeRect(L, T, side, side);
      c.fillStyle = css("--ink-2"); c.font = "11px " + css("--mono"); c.textAlign = "center"; c.textBaseline = "top";
      c.fillText("a →", L + side / 2, T + side + 6); c.save(); c.translate(12, T + side / 2); c.rotate(-Math.PI / 2); c.fillText("b →", 0, -6); c.restore();
      c.fillStyle = "#5b5bd6"; c.globalAlpha = 0.45;
      pts.forEach(function (p) { c.fillRect(L + p[0] / 256 * side, T + side - (p[1] + 1) / 256 * side, 2, 2); });
      c.globalAlpha = 1;
      var t2 = prep(hist, H), h = t2[0], W2 = t2[1], mx = Math.max.apply(null, ca.concat(cb)), bw = (W2 - 20) / 6;
      h.font = "11px " + css("--mono"); h.textAlign = "center"; h.textBaseline = "top";
      CLS.forEach(function (nm, k) {
        var x = 10 + k * bw, ha = (H - 50) * ca[k] / mx, hb = (H - 50) * cb[k] / mx;
        h.fillStyle = "#5b5bd6"; h.fillRect(x + 4, H - 30 - ha, bw / 2 - 6, ha);
        h.fillStyle = "#c9783a"; h.fillRect(x + bw / 2, H - 30 - hb, bw / 2 - 6, hb);
        h.fillStyle = css("--ink-2"); h.fillText(nm, x + bw / 2, H - 24);
        h.fillText(String(ca[k]), x + bw / 4 + 1, H - 44 - ha);
      });
      h.textAlign = "left"; h.fillStyle = "#5b5bd6"; h.fillText("■ a", 12, 2); h.fillStyle = "#c9783a"; h.fillText("■ b", 50, 2);
      var corner = ca[0] + ca[1] + ca[2] + ca[3];
      info.innerHTML = "<span>" + N + " draws, seed " + seed + "</span><span>a is a corner value: <b>" + (100 * corner / N).toFixed(1) + " %</b></span><span>a &lt; 0x80: <b>" + (100 * ahalf / N).toFixed(1) + " %</b></span><span>a == b: <b>" + eq + "</b></span><span>0x80 + 0x80: <b>" + mm + "</b></span>";
      note.textContent = S.note;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="constraints"]').forEach(init); });
})();

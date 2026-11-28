/* D04 · State-encoding comparator. The lab's FSMs (and a plain N-state cycle) encoded as
   binary, Gray and one-hot: codes, flip-flops, unused codes, flip-flop toggles per
   clock on a realistic input stream (dynamic power, D02), and what a single bit flip
   does. Cell counts for the lab FSMs are measured with Yosys 0.33 (make encoding). */
(function () {
  "use strict";
  var el = UI.el;

  function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

  var MACH = {
    moore: {
      name: "1011 Moore", states: ["S0", "S1", "S10", "S101", "S1011"],
      trace: function () {
        var r = rng(7), s = "S0", t = [];
        var nx = { S0: ["S0", "S1"], S1: ["S10", "S1"], S10: ["S0", "S101"], S101: ["S10", "S1011"], S1011: ["S10", "S1"] };
        for (var i = 0; i < 4000; i++) { var n = nx[s][r() < 0.6 ? 1 : 0]; t.push([s, n]); s = n; }
        return t;
      },
      yosys: { binary: [28, 3], onehot: [16, 5] }
    },
    vending: {
      name: "Vending", states: ["IDLE", "HAVE5", "HAVE10", "VEND", "VEND_CHG"],
      trace: function () {
        var r = rng(11), s = "IDLE", t = [], cr = { IDLE: 0, HAVE5: 5, HAVE10: 10, VEND: 0, VEND_CHG: 0 };
        for (var i = 0; i < 4000; i++) {
          var x = r(), coin = x < 0.25 ? 5 : x < 0.5 ? 10 : 0, c = cr[s] + coin;
          var n = c >= 20 ? "VEND_CHG" : c >= 15 ? "VEND" : c === 10 ? "HAVE10" : c === 5 ? "HAVE5" : "IDLE";
          t.push([s, n]); s = n;
        }
        return t;
      },
      yosys: { binary: [36, 3], onehot: [24, 5] }
    },
    traffic: {
      name: "Traffic light", states: ["HG", "HY", "FG", "FY"],
      trace: function () {
        var t = [], seq = [["HG", 8], ["HY", 3], ["FG", 6], ["FY", 3]];
        for (var k = 0; k < 50; k++) seq.forEach(function (p, i) {
          for (var j = 0; j < p[1] - 1; j++) t.push([p[0], p[0]]);
          t.push([p[0], seq[(i + 1) % 4][0]]);
        });
        return t;
      }
    },
    cycle: {
      name: "N-state cycle", states: null,
      trace: function (st) { var t = []; for (var k = 0; k < 40; k++) st.forEach(function (s, i) { t.push([s, st[(i + 1) % st.length]]); }); return t; }
    }
  };
  var ENC = [["binary", "Binary"], ["gray", "Gray"], ["onehot", "One-hot"]];

  function codes(n, enc) {
    var w = enc === "onehot" ? n : Math.max(1, Math.ceil(Math.log2(n)));
    var list = [];
    for (var i = 0; i < n; i++) list.push(enc === "onehot" ? 1 << i : enc === "gray" ? i ^ (i >> 1) : i);
    return { w: w, list: list };
  }
  function pop(x) { var c = 0; while (x) { c += x & 1; x >>= 1; } return c; }
  function bin(v, w) { return v.toString(2).padStart(w, "0"); }

  function init(root) {
    var mid = "moore", N = 6;
    var tbl = el("div", { class: "table-scroll" });
    var bars = el("div", { class: "encbars" });
    var note = el("div");
    var nSl = UI.slider("N =", 2, 16, 1, N, function (v) { return v; }, function (v) { N = v; upd(); });
    nSl.style.display = "none";

    function upd() {
      var m = MACH[mid];
      var st = m.states || Array.apply(null, { length: N }).map(function (_, i) { return "S" + i; });
      var n = st.length, tr = m.trace(st), idx = {};
      st.forEach(function (s, i) { idx[s] = i; });
      var E = {};
      ENC.forEach(function (e) {
        var c = codes(n, e[0]), tog = 0, moves = 0;
        tr.forEach(function (p) { tog += pop(c.list[idx[p[0]]] ^ c.list[idx[p[1]]]); if (p[0] !== p[1]) moves++; });
        E[e[0]] = { c: c, flops: c.w, unused: Math.pow(2, c.w) - n, tog: tog / tr.length, moves: moves / tr.length };
      });
      var h = "<table class='tt enc'><tr><th>state</th>" + ENC.map(function (e) { return "<th>" + e[1] + "</th>"; }).join("") + "</tr>";
      st.forEach(function (s, i) {
        h += "<tr><td><b>" + s + "</b></td>" + ENC.map(function (e) { var c = E[e[0]].c; return "<td><code>" + c.w + "'b" + bin(c.list[i], c.w) + "</code></td>"; }).join("") + "</tr>";
      });
      h += "<tr class='sum'><td>flip-flops</td>" + ENC.map(function (e) { return "<td>" + E[e[0]].flops + "</td>"; }).join("") + "</tr>";
      h += "<tr class='sum'><td>unused codes</td>" + ENC.map(function (e) { return "<td>" + E[e[0]].unused.toLocaleString() + "</td>"; }).join("") + "</tr>";
      if (m.yosys) h += "<tr class='sum'><td>Yosys cells (measured)</td><td>" + m.yosys.binary[0] + "</td><td>–</td><td>" + m.yosys.onehot[0] + "</td></tr>";
      tbl.innerHTML = h + "</table>";

      var maxT = Math.max.apply(null, ENC.map(function (e) { return E[e[0]].tog; })) || 1;
      bars.innerHTML = "<div class='eyebrow'>flip-flop toggles per clock (dynamic power ∝ toggles)</div>" + ENC.map(function (e) {
        var v = E[e[0]].tog;
        return "<div class='encbar'><span>" + e[1] + "</span><i style='width:" + Math.max(2, 100 * v / maxT) + "%'></i><b>" + v.toFixed(2) + "</b></div>";
      }).join("") + "<p class='simnote'>One-hot always flips exactly two flops when the state changes (one off, one on). Measured over " + tr.length.toLocaleString() + " clocks of " + (mid === "moore" ? "a random bit stream (60% ones)" : mid === "vending" ? "random coins" : mid === "traffic" ? "the light cycle with a car always waiting" : "the cycle") + "; the state changes on " + Math.round(100 * E.binary.moves) + "% of clocks.</p>";

      var bestG = E.gray.tog <= E.binary.tog;
      var msg = [];
      msg.push("<div class='verdict ok'><b>One-hot</b> uses " + n + " flip-flops instead of " + E.binary.flops + ", but each state is one flop, so \"are we in S?\" is a single wire and next-state logic is small and fast. " +
        (m.yosys ? "Yosys: " + m.yosys.binary[0] + " cells binary vs " + m.yosys.onehot[0] + " one-hot for this FSM. " : "") + "FPGAs, where flip-flops are free, default to it.</div>");
      msg.push("<div class='verdict " + (bestG ? "ok" : "warnv") + "'><b>Gray</b> changes exactly one bit per step <i>along the order the codes were assigned</i>. " +
        (mid === "traffic" || mid === "cycle" ? "This machine walks a fixed cycle, so every transition flips one flop: the fewest toggles, and a state register that can be safely sampled by another clock domain (D06)." : "This machine jumps around (back edges, resets to S0), so many transitions still flip several bits: Gray helps less here.") + "</div>");
      msg.push("<div class='verdict warnv'><b>Robustness:</b> in binary, a single upset bit turns one legal state into another legal state, silently. In one-hot, it gives 0 or 2 hot bits, an illegal code a checker can detect (<code>$onehot(state)</code>). Either way, the <code>default:</code> branch decides where an illegal state goes.</div>");
      note.innerHTML = msg.join("");
    }

    var seg = UI.seg([["moore", "1011 Moore"], ["vending", "Vending"], ["traffic", "Traffic light"], ["cycle", "N-state cycle"]], mid, function (v) { mid = v; nSl.style.display = v === "cycle" ? "" : "none"; upd(); });
    root.appendChild(el("div", { class: "simbar" }, [seg, el("div", { class: "controls" }, [nSl])]));
    root.appendChild(el("div", { class: "twocol" }, [tbl, bars]));
    root.appendChild(note);
    upd();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="encoding"]').forEach(init);
  });
})();

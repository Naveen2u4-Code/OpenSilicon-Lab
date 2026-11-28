/* D05 · Carry-propagation visualiser. The three lab adders (ripple, two-level CLA,
   Kogge-Stone) are built as gate netlists with the same structure as labs/d05/rtl and
   simulated with gate delays: 1 for a 2-input gate, ceil(log2(fan-in)) for wider ones
   (a 4-input AND is built as two levels of 2-input gates). The operands switch at t = 0; step or play time
   and watch each sum bit settle (and glitch) in each adder. */
(function () {
  "use strict";
  var el = UI.el;

  /* ---------------- tiny netlist ---------------- */
  function Net() { this.n = []; }
  Net.prototype.add = function (op, ins) { ins = ins || []; this.n.push({ op: op, ins: ins, d: op === "in" ? 0 : Math.max(1, Math.ceil(Math.log2(ins.length))) }); return this.n.length - 1; };
  Net.prototype.input = function () { return this.add("in"); };
  Net.prototype.and = function () { return this.add("and", [].slice.call(arguments)); };
  Net.prototype.or = function () { return this.add("or", [].slice.call(arguments)); };
  Net.prototype.xor = function (a, b) { return this.add("xor", [a, b]); };
  function ev(op, v) {
    if (op === "and") { for (var i = 0; i < v.length; i++) if (!v[i]) return 0; return 1; }
    if (op === "or") { for (var j = 0; j < v.length; j++) if (v[j]) return 1; return 0; }
    return v[0] ^ v[1];
  }

  function common(W) {
    var N = new Net(), a = [], b = [], g = [], p = [];
    for (var i = 0; i < W; i++) { a.push(N.input()); b.push(N.input()); }
    var cin = N.input();
    for (var k = 0; k < W; k++) { g.push(N.and(a[k], b[k])); p.push(N.xor(a[k], b[k])); }
    return { N: N, a: a, b: b, cin: cin, g: g, p: p };
  }
  function finish(o, c, cout) {
    o.s = o.p.map(function (pi, i) { return o.N.xor(pi, c[i]); });
    o.cout = cout;
    return o;
  }

  var BUILD = {
    rca: function (W) {
      var o = common(W), N = o.N, c = [o.cin];
      for (var i = 0; i < W; i++) c.push(N.or(o.g[i], N.and(o.p[i], c[i])));    // AND-OR per bit
      return finish(o, c.slice(0, W), c[W]);
    },
    cla: function (W) {
      var o = common(W), N = o.N, g = o.g, p = o.p, NB = W / 4, bg = [], bp = [], bc = [o.cin], c = [];
      for (var j = 0; j < NB; j++) {
        var q = 4 * j;
        bp.push(N.and(p[q], p[q + 1], p[q + 2], p[q + 3]));
        bg.push(N.or(g[q + 3], N.and(p[q + 3], g[q + 2]), N.and(p[q + 3], p[q + 2], g[q + 1]), N.and(p[q + 3], p[q + 2], p[q + 1], g[q])));
      }
      for (j = 0; j < NB; j++) {          // second-level lookahead, sum of products
        var terms = [bg[j]], chain = [bp[j]];
        for (var k = j - 1; k >= 0; k--) { terms.push(N.and.apply(N, chain.concat([bg[k]]))); chain = chain.concat([bp[k]]); }
        terms.push(N.and.apply(N, chain.concat([o.cin])));
        bc.push(N.or.apply(N, terms));
      }
      for (j = 0; j < NB; j++) {
        var q2 = 4 * j, ci = bc[j];
        c[q2] = ci;
        c[q2 + 1] = N.or(g[q2], N.and(p[q2], ci));
        c[q2 + 2] = N.or(g[q2 + 1], N.and(p[q2 + 1], g[q2]), N.and(p[q2 + 1], p[q2], ci));
        c[q2 + 3] = N.or(g[q2 + 2], N.and(p[q2 + 2], g[q2 + 1]), N.and(p[q2 + 2], p[q2 + 1], g[q2]), N.and(p[q2 + 2], p[q2 + 1], p[q2], ci));
      }
      return finish(o, c, bc[NB]);
    },
    ks: function (W) {
      var o = common(W), N = o.N, L = Math.log2(W);
      var G = o.g.slice(), P = o.p.slice();
      G[0] = N.or(o.g[0], N.and(o.p[0], o.cin));                              // fold cin into bit 0
      for (var l = 0; l < L; l++) {
        var d = 1 << l, G2 = G.slice(), P2 = P.slice();
        for (var i = d; i < W; i++) { G2[i] = N.or(G[i], N.and(P[i], G[i - d])); P2[i] = N.and(P[i], P[i - d]); }
        G = G2; P = P2;
      }
      return finish(o, [o.cin].concat(G.slice(0, W - 1)), G[W - 1]);
    }
  };

  function depthOf(N) {
    var d = N.n.map(function () { return 0; });
    N.n.forEach(function (nd, i) { if (nd.op !== "in") d[i] = nd.d + Math.max.apply(null, nd.ins.map(function (x) { return d[x]; })); });
    return d;
  }

  /* unit-delay simulation: inputs switch from old to new at t = 0 */
  function simulate(o, W, oldv, newv, T) {
    var N = o.N, n = N.n.length;
    function setIn(arr, v) {
      for (var i = 0; i < W; i++) { arr[o.a[i]] = Number((v.a >> BigInt(i)) & 1n); arr[o.b[i]] = Number((v.b >> BigInt(i)) & 1n); }
      arr[o.cin] = v.cin;
    }
    var cur = new Array(n).fill(0);
    setIn(cur, oldv);
    N.n.forEach(function (nd, i) { if (nd.op !== "in") cur[i] = ev(nd.op, nd.ins.map(function (x) { return cur[x]; })); });   // steady state
    setIn(cur, newv);
    var hist = [cur], outs = [o.s.concat([o.cout]).map(function (x) { return cur[x]; })];
    for (var t = 1; t <= T; t++) {
      var nx = cur.slice();
      N.n.forEach(function (nd, i) {               // a gate's output at t reflects its inputs at t - d
        if (nd.op !== "in") { var h = hist[Math.max(0, t - nd.d)]; nx[i] = ev(nd.op, nd.ins.map(function (x) { return h[x]; })); }
      });
      cur = nx; hist.push(cur);
      outs.push(o.s.concat([o.cout]).map(function (x) { return cur[x]; }));
    }
    return outs;   // outs[t][bit], bit W = cout
  }

  var ARCH = [["rca", "Ripple carry"], ["cla", "Carry lookahead (4-bit blocks, 2 levels)"], ["ks", "Kogge-Stone"]];

  function init(root) {
    var W = 16, t = 0, play = null;
    var oldv = { a: 0n, b: 0n, cin: 0 }, newv = { a: 0xFFFFn, b: 0x0001n, cin: 0 };
    var nets = {}, res = {}, T = 0;
    var aIn = el("input", { class: "search mono", size: 12, "aria-label": "a (hex)" });
    var bIn = el("input", { class: "search mono", size: 12, "aria-label": "b (hex)" });
    var cinB = UI.bit({ label: "cin", value: 0, onchange: function (v) { apply({ a: newv.a, b: newv.b, cin: v }); } });
    var rows = el("div");
    var tSl = el("input", { type: "range", min: 0, max: 10, value: 0, step: 1, "aria-label": "time" });
    var tOut = el("output");
    var note = el("p", { class: "simnote" });
    var mask = function () { return (1n << BigInt(W)) - 1n; };
    function hex(v) { return v.toString(16).toUpperCase().padStart(W / 4, "0"); }

    function build() {
      ARCH.forEach(function (a) {
        var o = BUILD[a[0]](W), d = depthOf(o.N);
        o.depth = Math.max.apply(null, o.s.concat([o.cout]).map(function (x) { return d[x]; }));
        o.gates = o.N.n.filter(function (x) { return x.op !== "in"; }).length;
        nets[a[0]] = o;
      });
      T = Math.max.apply(null, ARCH.map(function (a) { return nets[a[0]].depth; })) + 1;
    }
    function run() {
      ARCH.forEach(function (a) {
        var o = nets[a[0]], outs = simulate(o, W, oldv, newv, T), fin = outs[T];
        var settle = 0, changes = 0;
        for (var tt = 1; tt <= T; tt++) for (var k = 0; k <= W; k++) if (outs[tt][k] !== outs[tt - 1][k]) { settle = tt; changes++; }
        res[a[0]] = { outs: outs, fin: fin, settle: settle, changes: changes };
      });
      tSl.max = T; if (t > T) t = T;
      tSl.value = t;
    }
    function apply(v) {
      stop();
      oldv = newv; newv = { a: v.a & mask(), b: v.b & mask(), cin: v.cin };
      aIn.value = hex(newv.a); bIn.value = hex(newv.b); cinB.set(newv.cin, true);
      t = 0; run(); show();
    }

    function show() {
      tOut.textContent = "t = " + t + " gate delays";
      var html = "";
      ARCH.forEach(function (a) {
        var r = res[a[0]], o = nets[a[0]], now = r.outs[t];
        var cells = "";
        for (var k = W; k >= 0; k--) {
          var later = false;
          for (var tt = t + 1; tt <= T; tt++) if (r.outs[tt][k] !== now[k]) { later = true; break; }
          var wrong = now[k] !== r.fin[k];
          cells += "<span class='cbit" + (later ? (wrong ? " wrong" : " busy") : " done") + (k === W ? " co" : "") + "' title='" + (k === W ? "cout" : "s[" + k + "]") + "'>" + now[k] + "</span>";
          if (k === W || (k % 4 === 0 && k > 0)) cells += "<i class='cgap'></i>";
        }
        var pct = Math.min(100, 100 * r.settle / T), cur = 100 * t / T;
        html += "<div class='crow'><div class='chead'><b>" + a[1] + "</b><span>" + o.gates + " gates · worst-case depth " + o.depth + " · these operands settle at <b>t = " + r.settle + "</b></span></div>" +
          "<div class='cbits'>" + cells + "</div>" +
          "<div class='cbar'><i style='width:" + pct + "%'></i><em style='left:" + cur + "%'></em></div></div>";
      });
      rows.innerHTML = html;
      var sum = (newv.a + newv.b + BigInt(newv.cin));
      note.innerHTML = "a + b + cin = 0x" + hex(newv.a) + " + 0x" + hex(newv.b) + " + " + newv.cin + " = <b>0x" + (sum >> BigInt(W)).toString(16) + "_" + hex(sum & mask()) + "</b>. Green: final value. Orange: will still change. Red: currently wrong. " +
        "The ripple adder needed " + res.rca.settle + " gate delays for these operands, Kogge-Stone " + res.ks.settle + ". The worst case is a carry that must travel the full width: try <i>all ones + 1</i>.";
    }

    function stop() { if (play) { clearInterval(play); play = null; playB.textContent = "Play"; } }
    var playB = el("button", { type: "button", class: "btn small primary", text: "Play", onclick: function () {
      if (play) { stop(); return; }
      if (t >= T) t = 0;
      playB.textContent = "Pause";
      play = setInterval(function () { t++; tSl.value = t; show(); if (t >= T) stop(); }, 140);
    } });
    tSl.addEventListener("input", function () { stop(); t = +tSl.value; show(); });

    var PRE = [["all ones + 1 (full carry chain)", function () { return { a: mask(), b: 1n, cin: 0 }; }],
      ["0101… + 1010…, cin = 1", function () { var x = 0n; for (var i = 0; i < W; i += 2) x |= 1n << BigInt(i); return { a: x, b: mask() ^ x, cin: 1 }; }],
      ["0 + 0", function () { return { a: 0n, b: 0n, cin: 0 }; }],
      ["random", function () { var r = function () { var x = 0n; for (var i = 0; i < W; i++) if (Math.random() < 0.5) x |= 1n << BigInt(i); return x; }; return { a: r(), b: r(), cin: Math.random() < 0.5 ? 1 : 0 }; }]];
    var chips = el("div", { class: "chips" });
    PRE.forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () { apply(p[1]()); } })); });
    function parse(inp) { try { return BigInt("0x" + (inp.value.replace(/[^0-9a-f]/gi, "") || "0")); } catch (e) { return 0n; } }
    [aIn, bIn].forEach(function (inp) { inp.addEventListener("change", function () { apply({ a: parse(aIn), b: parse(bIn), cin: newv.cin }); }); });

    var wSeg = UI.seg([[8, "8 bits"], [16, "16 bits"], [32, "32 bits"]], W, function (v) {
      stop(); W = v; build(); oldv = { a: 0n, b: 0n, cin: 0 }; apply({ a: mask(), b: 1n, cin: 0 }); t = T; tSl.value = t; show();
    });

    root.appendChild(el("div", { class: "simbar" }, [wSeg]));
    root.appendChild(chips);
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "inlab", text: "a = 0x" }), aIn, el("span", { class: "inlab", text: "b = 0x" }), bIn, cinB]));
    root.appendChild(el("div", { class: "simbar" }, [playB, el("label", { class: "tslider" }, [tOut, tSl])]));
    root.appendChild(rows);
    root.appendChild(note);
    build();
    newv = { a: 0n, b: 0n, cin: 0 };             // start from 0 + 0, then switch to all ones + 1
    apply({ a: mask(), b: 1n, cin: 0 });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="carry"]').forEach(init);
  });
})();

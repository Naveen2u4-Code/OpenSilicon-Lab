/* D06 · Asynchronous FIFO simulator. A cycle-accurate model of labs/d06/rtl/async_fifo.sv
   (8 entries here, AW = 3, 4-bit pointers) with two independent clocks. Each pointer
   crosses through a 2-flop synchronizer. With "metastability" on, a pointer bit that
   changed less than 1 ns before the sampling edge is caught old or new at random,
   like sync_2ff.sv with META_INJECT. Watch the synchronized pointers lag, the flags
   stay on the safe side, and binary pointers produce values that never existed. */
(function () {
  "use strict";
  var el = UI.el;
  var AW = 3, PW = AW + 1, MASK = (1 << PW) - 1, DEPTH = 1 << AW, WIN = 1.0, SPAN = 160, DT = 0.25;

  function b2g(b) { return b ^ (b >> 1); }
  function g2b(g) { var b = 0; for (var i = PW - 1; i >= 0; i--) b |= ((((b >> (i + 1)) & 1) ^ ((g >> i) & 1)) << i); return b; }
  function bits(v) { var s = ""; for (var i = PW - 1; i >= 0; i--) s += (v >> i) & 1; return s; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function Model(p) {
    var R = rng(p.seed), s = {
      t: 0, nw: p.wper / 2, nr: p.rper / 2 + 0.37,
      wbin: 0, wptr: 0, wfull: 0, ws1: 0, ws2: 0, winc: 0,
      rbin: 0, rptr: 0, rempty: 1, rs1: 0, rs2: 0, rinc: 0,
      wcnt: 0, rcnt: 0, wclk: 0, rclk: 0, wlevel: 0, rlevel: 0,
      tw: [], tr: [], errs: 0, lvlErrs: 0, meta: 0, words: 0,
      wcyc: 0, rcyc: 0, fullPess: 0, emptyPess: 0, log: []
    };
    for (var i = 0; i < PW; i++) { s.tw[i] = -1e9; s.tr[i] = -1e9; }
    var mem = [];
    function enc(b) { return p.gray ? b2g(b) : b; }
    function dec(v) { return p.gray ? g2b(v) : v; }
    function capture(v, tch, t) {             // the first synchronizer flop
      if (!p.inject) return v;
      for (var i = 0; i < PW; i++) if (t - tch[i] < WIN && t - tch[i] >= 0 && R() < 0.5) { v ^= 1 << i; s.meta++; }
      return v;
    }
    function note(t, msg) { s.log.push("t = " + t.toFixed(1) + " ns: " + msg); if (s.log.length > 6) s.log.shift(); }
    function setPtr(old, nv, tch, t) { for (var i = 0; i < PW; i++) if (((old ^ nv) >> i) & 1) tch[i] = t; }

    function edgeW(t, pre) {
      s.wcyc++;
      var q2b = dec(pre.ws2), stored = s.wcnt - s.rcnt;
      s.wlevel = (pre.wbin - q2b) & MASK;
      if (s.wlevel < stored || s.wlevel > DEPTH) { s.errs++; s.lvlErrs++; note(t, "write side sees fill " + s.wlevel + " but " + stored + " stored (sampled rptr " + bits(pre.ws2) + ")"); }
      if (pre.wfull && stored < DEPTH) s.fullPess++;
      var acc = pre.winc && !pre.wfull;
      if (acc && stored >= DEPTH) { s.errs++; note(t, "OVERFLOW: write accepted with " + stored + " stored"); }
      var nb = (pre.wbin + (acc ? 1 : 0)) & MASK;
      if (acc) { mem[pre.wbin & (DEPTH - 1)] = s.wcnt & 255; s.wcnt++; }
      var s1 = capture(pre.rptr, s.tr, t);
      s.ws2 = pre.ws1; s.ws1 = s1;
      var np = enc(nb); setPtr(pre.wptr, np, s.tw, t);
      s.wbin = nb; s.wptr = np;
      s.wfull = ((nb ^ dec(pre.ws2)) === (1 << AW)) ? 1 : 0;
      s.winc = R() < p.wrate ? 1 : 0;
    }
    function edgeR(t, pre) {
      s.rcyc++;
      var q2b = dec(pre.rs2), stored = s.wcnt - s.rcnt;
      s.rlevel = (q2b - pre.rbin) & MASK;
      if (s.rlevel > stored) { s.errs++; s.lvlErrs++; note(t, "read side sees fill " + s.rlevel + " but only " + stored + " stored (sampled wptr " + bits(pre.rs2) + ")"); }
      if (pre.rempty && stored > 0) s.emptyPess++;
      var acc = pre.rinc && !pre.rempty;
      if (acc) {
        if (stored <= 0) { s.errs++; note(t, "UNDERFLOW: read accepted with nothing stored"); }
        else if (mem[pre.rbin & (DEPTH - 1)] !== (s.rcnt & 255)) { s.errs++; note(t, "wrong data read"); }
        s.rcnt++; s.words++;
      }
      var nb = (pre.rbin + (acc ? 1 : 0)) & MASK;
      var s1 = capture(pre.wptr, s.tw, t);
      s.rs2 = pre.rs1; s.rs1 = s1;
      var np = enc(nb); setPtr(pre.rptr, np, s.tr, t);
      s.rbin = nb; s.rptr = np;
      s.rempty = nb === dec(pre.rs2) ? 1 : 0;
      s.rinc = R() < p.rrate ? 1 : 0;
    }
    function advance(t) {                     // process every edge up to time t
      while (true) {
        var tn = Math.min(s.nw, s.nr);
        if (tn > t) break;
        var pre = JSON.parse(JSON.stringify(s));
        var doW = Math.abs(s.nw - tn) < 1e-9, doR = Math.abs(s.nr - tn) < 1e-9;
        if (doW) edgeW(tn, pre);
        if (doR) edgeR(tn, pre);
        if (doW) s.nw += p.wper;
        if (doR) s.nr += p.rper;
      }
      s.t = t;
      s.wclk = ((t - s.nw + p.wper) % p.wper) < p.wper / 2 ? 1 : 0;
      s.rclk = ((t - s.nr + p.rper) % p.rper) < p.rper / 2 ? 1 : 0;
    }
    return { s: s, advance: advance };
  }

  function init(root) {
    var p = { wper: 10, rper: 13, wrate: 0.6, rrate: 0.7, gray: true, inject: true, seed: 7 };
    var m, t0 = 0, longRes = null;
    var canvas = el("canvas", { class: "wavecanvas" });
    var stat = el("div", { class: "readout" });
    var verdict = el("div");
    var log = el("div", { class: "elog" });
    var long = el("div");

    function restart() { t0 = 0; longRes = null; long.innerHTML = ""; draw(); }
    function draw() {
      m = Model(p);                          // replay from 0 so redraws are repeatable
      if (t0 > 0) m.advance(t0 - DT);
      var S = { wclk: [], winc: [], wptr: [], wfull: [], wl: [], rclk: [], rq2: [], rl: [], rempty: [], rinc: [], st: [] };
      for (var t = t0; t < t0 + SPAN; t += DT) {
        m.advance(t);
        var s = m.s;
        S.wclk.push(s.wclk); S.winc.push(s.winc); S.wptr.push(bits(s.wptr)); S.wfull.push(s.wfull); S.wl.push(s.wlevel);
        S.rclk.push(s.rclk); S.rq2.push(bits(s.rs2)); S.rl.push(s.rlevel); S.rempty.push(s.rempty); S.rinc.push(s.rinc);
        S.st.push(s.wcnt - s.rcnt);
      }
      var ink3 = Wave.css("--ink-3"), an = Wave.css("--analog"), dg = Wave.css("--digital");
      Wave.draw(canvas, [
        { name: "wclk", values: S.wclk, color: ink3 }, { name: "winc", values: S.winc, color: dg }, { name: "wptr", values: S.wptr, bus: true, color: dg },
        { name: "wfull", values: S.wfull, color: dg }, { name: "wlevel", values: S.wl, bus: true, color: dg },
        { name: "rclk", values: S.rclk, color: ink3 }, { name: "rq2_wptr", values: S.rq2, bus: true, color: an }, { name: "rlevel", values: S.rl, bus: true, color: an },
        { name: "rempty", values: S.rempty, color: an }, { name: "rinc", values: S.rinc, color: an },
        { name: "stored", values: S.st, bus: true, color: Wave.css("--ok") }
      ], { capacity: SPAN / DT, rowH: 28, labelW: 78 });
      if (longRes) report(longRes, "50 µs run"); else report(m.s, "this window (" + t0 + "–" + (t0 + SPAN) + " ns)");
    }
    function report(s, what) {
      stat.innerHTML = "<span>" + what + "</span><span>words through <b>" + s.words + "</b></span><span>synchronizer bits caught old <b>" + s.meta + "</b></span>" +
        "<span>wfull with room left <b>" + s.fullPess + "</b> cycles</span><span>rempty with data waiting <b>" + s.emptyPess + "</b> cycles</span><span>errors <b style='color:" + (s.errs ? "#d64545" : "inherit") + "'>" + s.errs + "</b></span>";
      log.innerHTML = s.log.length ? s.log.map(function (x) { return "<div>" + x + "</div>"; }).join("") : "<div class='muted'>No errors so far.</div>";
      var v;
      if (s.errs) v = "<div class='verdict bad'><b>Broken.</b> " + (p.gray ? "" : "A binary pointer changes several bits at once (e.g. 0111 → 1000). Caught mid-change, the synchronizer can deliver any mix of the two, such as 1111, a value the pointer never had. ") + "The level outputs are wrong, so any almost-full or almost-empty logic built on them is wrong too.</div>";
      else if (!p.gray && !p.inject) v = "<div class='verdict warnv'><b>Passes, but only because the simulation is ideal.</b> With metastability off, every flop samples a clean value, so binary pointers look fine. Silicon is not this kind. Turn metastability on.</div>";
      else v = "<div class='verdict ok'><b>Correct.</b> rq2_wptr follows wptr two to three rclk edges late. So rempty stays set a little after data arrives, and wfull stays set a little after space frees up. Both mistakes are on the safe side. With Gray pointers a mis-caught bit only delays the update by a cycle.</div>";
      verdict.innerHTML = v;
    }
    function runLong() {
      var mm = Model(p);
      mm.advance(50000);
      longRes = mm.s;
      report(mm.s, "50 µs run");
      long.innerHTML = "<p class='simnote'>The waveform still shows the window; the counts above are for the whole 50 µs (" + mm.s.wcyc + " write and " + mm.s.rcyc + " read cycles).</p>";
    }

    var sl = [
      UI.slider("Write clock period:", 2, 20, 0.5, p.wper, function (v) { return v + " ns"; }, function (v) { p.wper = v; restart(); }),
      UI.slider("Read clock period:", 2, 20, 0.5, p.rper, function (v) { return v + " ns"; }, function (v) { p.rper = v; restart(); }),
      UI.slider("Write attempts:", 0, 100, 5, p.wrate * 100, function (v) { return v + "% of cycles"; }, function (v) { p.wrate = v / 100; restart(); }),
      UI.slider("Read attempts:", 0, 100, 5, p.rrate * 100, function (v) { return v + "% of cycles"; }, function (v) { p.rrate = v / 100; restart(); })
    ];
    var code = UI.seg([[true, "Gray pointers"], [false, "Binary pointers"]], true, function (v) { p.gray = v; restart(); });
    var inj = el("input", { type: "checkbox", checked: true });
    inj.addEventListener("change", function () { p.inject = inj.checked; restart(); });
    var btns = el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small primary", text: "Next " + SPAN + " ns →", onclick: function () { t0 += SPAN; longRes = null; long.innerHTML = ""; draw(); } }),
      el("button", { type: "button", class: "btn small", text: "Run 50 µs", onclick: runLong }),
      el("button", { type: "button", class: "btn small", text: "New random run", onclick: function () { p.seed++; restart(); } })
    ]);
    root.appendChild(el("div", { class: "simbar" }, [code, el("label", { class: "optcheck" }, [inj, " Metastability (1 ns window)"]), btns]));
    root.appendChild(el("div", { class: "controls" }, sl));
    root.appendChild(canvas);
    root.appendChild(stat);
    root.appendChild(verdict);
    root.appendChild(el("div", { class: "simnote", text: "Error log (newest last):" }));
    root.appendChild(log);
    root.appendChild(long);
    restart();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="afifo"]').forEach(init);
  });
})();

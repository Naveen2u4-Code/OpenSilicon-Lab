/* D06 · Crossing clock domains: four ways to send an event or a word from one clock
   to another, as in labs/d06/rtl (sync_2ff.sv, pulse_sync.sv, hs_sync.sv).
   The first synchronizer flop is drawn orange when its input changed within 1 ns of
   the sampling edge (it may go metastable and resolve either way). */
(function () {
  "use strict";
  var el = UI.el;
  var SPAN = 240, DT = 0.25, WIN = 1.0;
  var MODES = [["level", "Level → 2 flops"], ["pulse", "Pulse → 2 flops (wrong)"], ["toggle", "Toggle pulse synchronizer"], ["hs", "4-phase req/ack + data"]];

  function run(mode, sp, dp, gap) {
    var ns = sp / 2, nd = dp / 2 + 0.3, t = 0;
    var S = { sclk: [], src: [], dclk: [], s1: [], q: [], out: [], req: [], ack: [], acks: [], dat: [] };
    var st = { cyc: 0, sig: 0, tgl: 0, s1: 0, q: 0, qd: 0, out: 0, chg: -1e9, meta: false,
               req: 0, ack: 0, a1: 0, acks: 0, hold: 0, word: 0, dval: 0, ddat: "–", sent: 0, got: 0, ins: 0, outs: 0, lat: [], tin: [] };
    function srcEdge(tt) {
      st.cyc++;
      var old = mode === "toggle" ? st.tgl : mode === "hs" ? st.req : st.sig;
      if (mode === "level") { if (st.cyc % gap === 0) { st.sig ^= 1; st.ins++; st.tin.push(tt); } }
      else if (mode === "pulse" || mode === "toggle") {
        var fire = st.cyc % gap === 1 % gap && st.cyc > 1;
        st.sig = fire ? 1 : 0;
        if (fire) { st.ins++; st.tin.push(tt); if (mode === "toggle") st.tgl ^= 1; }
      } else {
        var ready = !st.req && !st.acks;
        var accks = st.a1;
        if (ready) { st.req = 1; st.hold = st.word; st.word = (st.word + 1) & 255; st.ins++; st.tin.push(tt); }
        else if (st.acks) st.req = 0;
        st.acks = accks; st.a1 = st.ack;
      }
      var nv = mode === "toggle" ? st.tgl : mode === "hs" ? st.req : st.sig;
      if (nv !== old) st.chg = tt;
    }
    function dstEdge(tt) {
      var x = mode === "toggle" ? st.tgl : mode === "hs" ? st.req : st.sig;
      st.meta = tt - st.chg < WIN;
      var nq = st.s1;
      st.qd = st.q; st.q = nq; st.s1 = x;
      if (mode === "level") st.out = st.q;
      else if (mode === "pulse") st.out = st.q && !st.qd ? 1 : 0;
      else if (mode === "toggle") st.out = st.q ^ st.qd;
      else {
        var first = st.qd && !st.ack;           // st.qd here = synchronized req before this edge
        st.dval = first ? 1 : 0;
        if (first) st.ddat = st.hold.toString(16).padStart(2, "0");
        st.ack = st.qd;
        st.out = st.dval;
      }
      if (st.out && mode !== "level") { st.outs++; if (st.tin.length) st.lat.push(tt - st.tin.shift()); }
      if (mode === "level" && st.q !== st.qd) { st.outs++; if (st.tin.length) st.lat.push(tt - st.tin.shift()); }
    }
    for (t = 0; t < SPAN; t += DT) {
      while (Math.min(ns, nd) <= t) {
        if (ns <= nd) { srcEdge(ns); ns += sp; } else { dstEdge(nd); nd += dp; }
      }
      var sc = ((t - ns + sp) % sp) < sp / 2 ? 1 : 0, dc = ((t - nd + dp) % dp) < dp / 2 ? 1 : 0;
      S.sclk.push(sc); S.dclk.push(dc);
      S.src.push(mode === "toggle" ? st.tgl : mode === "hs" ? st.req : st.sig);
      S.s1.push(st.meta ? "m" : st.s1); S.q.push(st.q); S.out.push(st.out);
      S.ack.push(st.ack); S.acks.push(st.acks); S.dat.push(st.ddat);
    }
    return { S: S, st: st };
  }

  function init(root) {
    var mode = "toggle", sp = 3, dp = 10, gap = 12;
    var canvas = el("canvas", { class: "wavecanvas" });
    var stat = el("div", { class: "readout" });
    var verdict = el("div");
    var code = el("pre", { class: "mini" });
    var CODE = {
      level: "sync_2ff u_s (.clk(dst_clk), .rst_n, .d(level), .q(level_s));   // level_s = level, 2-3 dst cycles later",
      pulse: "sync_2ff u_s (.clk(dst_clk), .rst_n, .d(src_pulse), .q(p_s));   // WRONG for pulses shorter than a dst period",
      toggle: "always_ff @(posedge src_clk) if (src_pulse) tgl <= ~tgl;      // event -> level change\nsync_2ff u_s (.clk(dst_clk), .rst_n, .d(tgl), .q(q));\nalways_ff @(posedge dst_clk) q_d <= q;\nassign dst_pulse = q ^ q_d;                                      // level change -> event",
      hs: "src: if (s_valid && !req && !ack_s) {hold <= data; req <= 1}  else if (ack_s) req <= 0\ndst: req_s = sync(req);  if (req_s && !ack) {d_data <= hold; d_valid <= 1}  ack <= req_s\nsrc: ack_s = sync(ack)       // hold is stable whenever dst samples it: no data synchronizers"
    };

    function upd() {
      var r = run(mode, sp, dp, gap), S = r.S, st = r.st;
      var ink3 = Wave.css("--ink-3"), dg = Wave.css("--digital"), an = Wave.css("--analog");
      var names = { level: ["level", "q (synced)", "level_s"], pulse: ["src_pulse", "q (synced)", "dst edge"], toggle: ["tgl", "q (synced)", "dst_pulse"], hs: ["req", "req_s", "d_valid"] };
      var nm = names[mode];
      var sig = [{ name: "src_clk", values: S.sclk, color: ink3 }];
      if (mode === "toggle") sig.push({ name: "src_pulse", values: run("pulse", sp, dp, gap).S.src, color: dg });
      sig.push({ name: nm[0], values: S.src, color: dg }, { name: "dst_clk", values: S.dclk, color: ink3 }, { name: "1st flop", values: S.s1, color: an }, { name: nm[1], values: S.q, color: an });
      if (mode !== "level") sig.push({ name: nm[2], values: S.out, color: Wave.css("--ok") });
      if (mode === "hs") sig.push({ name: "d_data", values: S.dat, bus: true, color: Wave.css("--ok") }, { name: "ack", values: S.ack, color: an }, { name: "ack_s", values: S.acks, color: dg });
      Wave.draw(canvas, sig, { capacity: SPAN / DT, rowH: 28, labelW: 78 });
      code.textContent = CODE[mode];
      var lat = st.lat.length ? st.lat.reduce(function (a, b) { return a + b; }, 0) / st.lat.length : 0;
      stat.innerHTML = "<span>" + (mode === "hs" ? "words sent" : mode === "level" ? "level changes" : "pulses in") + " <b>" + st.ins + "</b></span><span>" + (mode === "hs" ? "words received" : "seen in dst") + " <b>" + st.outs + "</b></span>" +
        (lat && mode !== "pulse" ? "<span>average latency <b>" + lat.toFixed(1) + " ns</b> = " + (lat / dp).toFixed(1) + " dst cycles</span>" : "") +
        (mode === "hs" && st.outs > 1 ? "<span>throughput <b>one word per " + (SPAN / st.outs / dp).toFixed(1) + " dst cycles</b></span>" : "");
      var lost = st.ins - st.outs, minSp = gap * sp, v;
      var inflight = 1;                       // one event may still be on its way at the end of the window
      if (mode === "pulse" && lost > inflight) v = "<div class='verdict bad'><b>" + lost + " pulses lost.</b> Each src pulse lasts one " + sp + " ns cycle. The " + dp + " ns destination clock only sees it if one of its edges happens to land inside the pulse. A synchronizer passes levels, not events. Use the toggle synchronizer.</div>";
      else if (mode === "pulse") v = "<div class='verdict warnv'><b>Every pulse arrived this time</b>, because each one lasts a whole " + sp + " ns source cycle and the destination clock (" + dp + " ns) is not slower than that. Make the destination clock slower than the source clock and pulses start to disappear.</div>";
      else if (mode === "toggle" && lost > 1) v = "<div class='verdict bad'><b>" + lost + " pulses lost.</b> Pulses are " + minSp + " ns apart but the destination period is " + dp + " ns: two toggles land between the same two destination edges, cancel out, and neither is seen. Keep pulses more than one destination period apart (two, for margin), or use a handshake.</div>";
      else if (mode === "toggle") v = "<div class='verdict ok'><b>Every pulse arrives.</b> Each one is converted to a level change, which stays put for " + minSp + " ns, longer than a destination period, so the destination cannot miss it. Shrink the spacing below " + dp + " ns to break it.</div>";
      else if (mode === "hs") v = "<div class='verdict ok'><b>Safe at any clock ratio.</b> Only req and ack are synchronized. The data word is held still while req crosses, so it is stable long before d_valid captures it. The price is speed: two round trips through two synchronizers per word. For a stream of words, use an async FIFO.</div>";
      else v = "<div class='verdict ok'><b>A level crosses safely.</b> It arrives 2–3 destination edges later, and the exact count varies with where the change fell. Design must not depend on that count. The orange marks are edges where the first flop may have gone metastable: it resolves within the cycle, and the second flop sees a clean value.</div>";
      verdict.innerHTML = v;
    }

    var seg = UI.seg(MODES, mode, function (v) { mode = v; upd(); });
    var sl = [
      UI.slider("Source clock period:", 2, 20, 0.5, sp, function (v) { return v + " ns"; }, function (v) { sp = v; upd(); }),
      UI.slider("Destination clock period:", 2, 20, 0.5, dp, function (v) { return v + " ns"; }, function (v) { dp = v; upd(); }),
      UI.slider("Event spacing (level / pulse modes):", 2, 20, 1, gap, function (v) { return v + " src cycles"; }, function (v) { gap = v; upd(); })
    ];
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(el("div", { class: "controls" }, sl));
    root.appendChild(canvas);
    root.appendChild(stat);
    root.appendChild(verdict);
    root.appendChild(code);
    upd();
    window.addEventListener("resize", upd);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="cdc"]').forEach(init);
  });
})();

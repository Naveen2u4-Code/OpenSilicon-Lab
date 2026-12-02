/* D09 · How a DRAM controller turns reads into commands.
   A read needs its row open in its bank: ACTIVATE (tRCD) -> READ (CL) -> data burst. A different
   row in the same bank must first be closed with PRECHARGE (tRP). Banks work in parallel.
   Eight reads are scheduled in order, one command per clock, on a shared data bus (BL8 = 4 clocks
   of a DDR bus). Compare access patterns and the open-page and close-page policies. */
(function () {
  "use strict";
  var el = UI.el, NB = 4, BURST = 4;
  // address -> {bank, row, col}: | row | bank (2 bits) | column (10 bits) |
  function split(a) { return { col: a & 0x3FF, bank: (a >> 10) & 3, row: a >> 12 }; }
  var PATTERNS = {
    seq:      { name: "sequential (one row)", a: [0x5000, 0x5008, 0x5010, 0x5018, 0x5020, 0x5028, 0x5030, 0x5038] },
    banks:    { name: "spread over 4 banks", a: [0x5000, 0x5400, 0x5800, 0x5C00, 0x5008, 0x5408, 0x5808, 0x5C08] },
    conflict: { name: "two rows, same bank", a: [0x5000, 0x9000, 0x5008, 0x9008, 0x5010, 0x9010, 0x5018, 0x9018] },
    random:   { name: "random", a: [0x5000, 0x13C40, 0x5808, 0x2210, 0x13C48, 0x9C00, 0x5010, 0x6A18] }
  };

  function schedule(addrs, o) {
    var open = [], ready = [], actAt = [], cmd = [], N = 0, reqs = [], busFree = 0, cmdFree = 0;
    for (var b = 0; b < NB; b++) { open.push(-1); ready.push(0); actAt.push(-99); }
    function put(t, s) { while (cmd[t]) t++; cmd[t] = s; return t; }
    addrs.forEach(function (a, i) {
      var x = split(a), kind, t = Math.max(cmdFree, ready[x.bank]);
      if (open[x.bank] === x.row) kind = "hit";
      else if (open[x.bank] < 0) kind = "miss";
      else kind = "conflict";
      if (kind === "conflict") {
        t = Math.max(t, actAt[x.bank] + o.tRAS);
        t = put(t, "PRE" + x.bank); t += o.tRP;
      }
      if (kind !== "hit") { t = put(t, "ACT" + x.bank); actAt[x.bank] = t; open[x.bank] = x.row; t += o.tRCD; }
      t = Math.max(t, busFree - o.CL);                  // keep data bursts from overlapping
      t = put(t, "RD" + x.bank);
      var d0 = t + o.CL;
      busFree = d0 + BURST; cmdFree = t + 1;
      ready[x.bank] = t + 1;
      if (o.policy === "close") {                     // READ with auto-precharge: the row closes after the burst
        open[x.bank] = -1; ready[x.bank] = Math.max(t + BURST + o.tRP, actAt[x.bank] + o.tRAS + o.tRP);
      }
      reqs.push({ a: a, x: x, kind: kind, rd: t, d0: d0, i: i });
      N = Math.max(N, busFree + 1);
    });
    return { cmd: cmd, reqs: reqs, N: N };
  }

  function init(root) {
    var o = { pat: "seq", policy: "open", CL: 5, tRCD: 5, tRP: 5, tRAS: 12 };
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" });
    var s = el("select", { "aria-label": "access pattern", onchange: function (e) { o.pat = e.target.value; render(); } });
    Object.keys(PATTERNS).forEach(function (k) { s.appendChild(el("option", { value: k, text: PATTERNS[k].name })); });
    bar.appendChild(el("label", { class: "incheck" }, ["pattern ", s]));
    bar.appendChild(UI.seg([["open", "open page"], ["close", "close page (auto-precharge)"]], o.policy, function (v) { o.policy = v; render(); }));
    ["CL", "tRCD", "tRP"].forEach(function (k) { bar2.appendChild(UI.slider(k, 2, 11, 1, o[k], function (v) { return v + " clk"; }, function (v) { o[k] = v; render(); })); });
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), tbl = el("div", { class: "ttwrap" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(canvas); root.appendChild(info); root.appendChild(tbl);

    function render() {
      var r = schedule(PATTERNS[o.pat].a, o), N = r.N;
      var dq = [], bank = [];
      for (var b = 0; b < NB; b++) bank.push([]);
      for (var t = 0; t < N; t++) dq.push("");
      r.reqs.forEach(function (q) { for (var k = 0; k < BURST; k++) dq[q.d0 + k] = "R" + q.i; });
      // bank state rows: which row is open over time (replay the command stream)
      var cur = [-1, -1, -1, -1], rowOf = {};
      r.reqs.forEach(function (q) { rowOf[q.i] = q.x.row; });
      var pendingAct = {}; var qi = 0;
      var acts = [];
      r.reqs.forEach(function (q) { acts.push(q); });
      var openAt = []; for (b = 0; b < NB; b++) openAt.push([]);
      for (t = 0; t < N; t++) {
        var c = r.cmd[t];
        if (c) {
          var bk = +c.slice(-1);
          if (c.indexOf("ACT") === 0) { var nxt = acts.filter(function (q) { return q.x.bank === bk && q.rd > t; })[0]; cur[bk] = nxt ? nxt.x.row : cur[bk]; }
          if (c.indexOf("PRE") === 0) cur[bk] = -1;
          if (c.indexOf("RD") === 0 && o.policy === "close") { (function (bb, tt) { openAt[bb].push(tt + BURST); })(bk, t); }
        }
        for (b = 0; b < NB; b++) {
          if (openAt[b].length && openAt[b][0] === t) { openAt[b].shift(); cur[b] = -1; }
          bank[b].push(cur[b] < 0 ? "" : "row " + cur[b].toString(16).toUpperCase());
        }
      }
      var act = [], rd = [], pre = [];
      for (t = 0; t < N; t++) { var cc = r.cmd[t] || ""; act.push(cc.indexOf("ACT") === 0 ? 1 : 0); rd.push(cc.indexOf("RD") === 0 ? 1 : 0); pre.push(cc.indexOf("PRE") === 0 ? 1 : 0); }
      var sig = [{ name: "ACTIVATE", values: act }, { name: "READ", values: rd }, { name: "PRECHARGE", values: pre }];
      for (b = 0; b < NB; b++) sig.push({ name: "bank " + b, values: bank[b], bus: true });
      sig.push({ name: "data (DQ)", values: dq, bus: true });
      var edges = []; for (t = 0; t <= N; t += 5) edges.push(t);
      Wave.draw(canvas, sig, { rowH: 26, labelW: 84, edges: edges });
      var n = { hit: 0, miss: 0, conflict: 0 }; r.reqs.forEach(function (q) { n[q.kind]++; });
      var busy = r.reqs.length * BURST, first = r.reqs[0].d0;
      info.innerHTML = "<span>8 reads finish at clock <b>" + (N - 1) + "</b></span><span>row hits <b>" + n.hit + "</b>, misses (bank closed) <b>" + n.miss + "</b>, conflicts (other row open) <b>" + n.conflict + "</b></span>" +
        "<span>data-bus utilisation <b>" + Math.round(100 * busy / (N - 1 - first + 1)) + " %</b> after the first data</span><span>first data after <b>" + first + "</b> clocks</span>";
      var h = "<table class='tt'><tr><th>read</th><th>address</th><th>bank</th><th>row</th><th>column</th><th>row state</th><th>READ at</th><th>data at</th></tr>";
      r.reqs.forEach(function (q) {
        h += "<tr class='" + (q.kind === "hit" ? "one" : q.kind === "conflict" ? "diff" : "") + "'><td>R" + q.i + "</td><td>0x" + q.a.toString(16).toUpperCase() + "</td><td>" + q.x.bank + "</td><td>" + q.x.row.toString(16).toUpperCase() +
          "</td><td>" + q.x.col + "</td><td>" + q.kind + "</td><td>" + q.rd + "</td><td>" + q.d0 + "</td></tr>";
      });
      tbl.innerHTML = h + "</table>";
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="ddr"]').forEach(init); });
})();

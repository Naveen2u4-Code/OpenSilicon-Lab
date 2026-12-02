/* D10 · Shared model for the D10 simulations: the lab's FIFO (labs/d10/rtl/sync_fifo.sv) with its
   four bugs, the reference model, the generators of tb_layered.sv (same xorshift random numbers,
   so a seed gives the same stimulus and the same "first mismatch" cycle as the lab), and the
   scoreboard with its coverage items. */
(function (global) {
  "use strict";
  var DEPTH = 8;

  // ---- DUT: pointer-based, exactly as the RTL, with the bug switches
  function Dut(bug) {
    this.bug = bug || 0; this.w = 0; this.r = 0; this.mem = [0, 0, 0, 0, 0, 0, 0, 0];
  }
  Dut.prototype.out = function () {
    var b = this.bug, count = b === 2 ? (((this.w & 7) - (this.r & 7)) & 7) : ((this.w - this.r) & 15);
    var full = b === 1 ? count === DEPTH - 1 : ((this.w ^ this.r) & 15) === 8;
    var empty = this.w === this.r;
    return { empty: empty ? 1 : 0, full: full ? 1 : 0, count: count, rdata: this.mem[this.r & 7] };
  };
  Dut.prototype.step = function (push, pop, d) {
    var o = this.out(), b = this.bug;
    var dp = push && (!o.full || (b === 4 && pop)), dq = pop && (!o.empty || (b === 3 && push));
    if (dp) { this.mem[this.w & 7] = d; this.w = (this.w + 1) & 15; }
    if (dq) this.r = (this.r + 1) & 15;
    return { pushed: !!dp, popped: !!dq };
  };
  Dut.prototype.contents = function () {           // what is really stored, oldest first
    var n = (this.w - this.r) & 15, a = [];
    for (var i = 0; i < n && i < 16; i++) a.push(this.mem[(this.r + i) & 7]);
    return a;
  };

  // ---- reference model: a list
  function Model() { this.q = []; }
  Model.prototype.step = function (push, pop, d) {
    var occ = this.q.length, mp = push && occ < DEPTH, mq = pop && occ > 0, v = null;
    if (mq) v = this.q.shift();
    if (mp) this.q.push(d);
    return { pushed: mp, popped: mq, value: v };
  };

  // ---- xorshift32, as in tb_layered.sv
  function Rng(seed) {
    this.s = ((seed | 0) ^ 0x9E3779B9) >>> 0;
    for (var i = 0; i < 4; i++) this.next();
  }
  Rng.prototype.next = function () {
    var s = this.s;
    s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0;
    this.s = s; return s;
  };
  Rng.prototype.pct = function (p) { return (this.next() % 100) < p ? 1 : 0; };

  function directed() {
    var ops = [], d = 0x10, i;
    for (i = 0; i < DEPTH; i++) ops.push([1, 0, d++]);
    ops.push([1, 0, 0xEE]); ops.push([0, 0, 0]);
    for (i = 0; i < DEPTH + 1; i++) ops.push([0, 1, 0]);
    for (i = 0; i < 3; i++) ops.push([1, 0, d++]);
    for (i = 0; i < 4; i++) ops.push([1, 1, d++]);
    for (i = 0; i < 3; i++) ops.push([0, 1, 0]);
    return ops;
  }
  /* kind: directed | random | biased | skew (30 % push, 70 % pop) */
  function gen(kind, n, seed) {
    if (kind === "directed") return directed();
    var r = new Rng(seed), ops = [];
    for (var i = 0; i < n; i++) {
      var pp = 50, pq = 50;
      if (kind === "biased") { var ph = Math.floor(i / 200) % 3; pp = [80, 20, 50][ph]; pq = [20, 80, 50][ph]; }
      if (kind === "skew") { pp = 30; pq = 70; }
      var a = r.pct(pp), b = r.pct(pq);
      ops.push([a, b, r.next() & 255]);
    }
    return ops;
  }

  var COV = [
    ["F1", "FIFO full"], ["F2", "FIFO empty"], ["F3", "push while full"], ["F4", "pop while empty"],
    ["F5", "push + pop while full"], ["F6", "push + pop while empty"], ["F7", "push + pop in between"], ["F8", "pointer wrap-around"]
  ];

  /* Run ops through DUT + scoreboard, cycle numbering as tb_layered: op k is scored at cycle k + 2
     (cycle 1 is the idle cycle right after reset). Returns per-cycle trace and summary. */
  function run(bug, ops, keepTrace) {
    var dut = new Dut(bug), m = new Model(), errors = 0, checks = 0, first = -1, firstWhat = "";
    var cov = {}, covFirst = {}, pushes = 0, trace = [];
    COV.forEach(function (c) { cov[c[0]] = 0; covFirst[c[0]] = -1; });
    function hit(k, cyc) { cov[k]++; if (covFirst[k] < 0) covFirst[k] = cyc; }
    var all = [[0, 0, 0]].concat(ops, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    for (var k = 0; k < all.length; k++) {
      var cyc = k + 1, op = all[k], o = dut.out(), occ = m.q.length, bad = [];
      checks += 3;
      if (o.empty !== (occ === 0 ? 1 : 0)) bad.push(["empty", o.empty, occ === 0 ? 1 : 0]);
      if (o.full !== (occ === DEPTH ? 1 : 0)) bad.push(["full", o.full, occ === DEPTH ? 1 : 0]);
      if (o.count !== occ) bad.push(["count", o.count, occ]);
      var mp = op[0] && occ < DEPTH, mq = op[1] && occ > 0;
      if (mq) { checks++; if (o.rdata !== m.q[0]) bad.push(["rdata", o.rdata, m.q[0]]); }
      if (bad.length) { errors += bad.length; if (first < 0) { first = cyc; firstWhat = bad[0]; } }
      if (occ === DEPTH) hit("F1", cyc);
      if (occ === 0) hit("F2", cyc);
      if (op[0] && !op[1] && occ === DEPTH) hit("F3", cyc);
      if (op[1] && !op[0] && occ === 0) hit("F4", cyc);
      if (op[0] && op[1] && occ === DEPTH) hit("F5", cyc);
      if (op[0] && op[1] && occ === 0) hit("F6", cyc);
      if (op[0] && op[1] && occ > 0 && occ < DEPTH) hit("F7", cyc);
      if (mp) { pushes++; if (pushes % DEPTH === 0) hit("F8", cyc); }
      if (keepTrace) trace.push({ cyc: cyc, op: op, out: o, occ: occ, model: m.q.slice(), dut: dut.contents(), bad: bad, mp: mp, mq: mq, head: m.q[0] });
      dut.step(op[0], op[1], op[2]);
      m.step(op[0], op[1], op[2]);
    }
    return { errors: errors, checks: checks, first: first, firstWhat: firstWhat, cov: cov, covFirst: covFirst, trace: trace, cycles: all.length };
  }

  var BUGS = [
    [0, "no bug"], [1, "BUG_1 full one entry early"], [2, "BUG_2 count 0 when full"],
    [3, "BUG_3 pop on empty with push"], [4, "BUG_4 push on full with pop"]
  ];
  function hex2(v) { return (v & 255).toString(16).padStart(2, "0"); }

  global.D10 = { DEPTH: DEPTH, Dut: Dut, Model: Model, Rng: Rng, gen: gen, run: run, COV: COV, BUGS: BUGS, hex2: hex2 };
})(window);

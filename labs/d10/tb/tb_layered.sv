// D10 lab, part 2: a layered testbench for the FIFO, without classes.
//
//    generator --gen_q--> driver --pins--> DUT --pins--> monitor --mon_q--> scoreboard
//    (what to test)       (how to wiggle)                (what happened)    (was it right?)
//                                                                              |
//                                                                       reference model
//
// Each layer is a separate process that only talks to its neighbours through a queue of
// transactions (or, for the driver and monitor, through the DUT's pins). The generator
// never sees a pin; the scoreboard never sees a clock edge. So a new test is a new
// generator, and a new DUT with the same behaviour needs only a new driver and monitor.
// D11 builds the same thing with classes and mailboxes, and D12 with UVM.
//
// Plusargs:
//   +TEST=directed|random|biased   which generator (default random)
//   +N=<cycles>  +SEED=<n>         length and seed of the random tests (default 2000, 1)
//   +PPUSH=<%> +PPOP=<%>           push and pop probability for TEST=random (default 50, 50)
//   +VCD                           write build/tb_layered.vcd
`timescale 1ns/1ps

module tb_layered;
  localparam int DW = 8, AW = 3, DEPTH = 1 << AW;
  logic clk = 0, rst_n = 0, push = 0, pop = 0;
  logic [DW-1:0] wdata = 0, rdata;
  logic full, empty;
  logic [AW:0] count;
  always #5 clk = ~clk;

  sync_fifo #(.DW(DW), .AW(AW)) dut (.*);

  // ---------------------------------------------------------------- transactions
  // stimulus: what the generator asks for in one cycle
  typedef struct packed { logic push, pop; logic [DW-1:0] data; } op_t;
  // observation: what the monitor saw on the pins at one clock edge
  typedef struct packed {
    logic push, pop, full, empty;
    logic [AW:0] count;
    logic [DW-1:0] wdata, rdata;
  } obs_t;

  // the queues hold the structs as plain bit vectors (Icarus 12 cannot queue structs)
  logic [$bits(op_t)-1:0]  gen_q[$];
  logic [$bits(obs_t)-1:0] mon_q[$];

  string test;
  int n_cycles, seed, ppush, ppop;
  bit gen_done = 0;

  // ---------------------------------------------------------------- generator
  // Decides WHAT to test. Knows nothing about pins or timing.
  function automatic op_t mk(input logic p, input logic q, input logic [DW-1:0] d);
    op_t o; o.push = p; o.pop = q; o.data = d; return o;
  endfunction

  // Random numbers from the testbench's own xorshift generator, so a seed gives the same
  // test in every simulator ($random and $urandom streams differ between simulators).
  logic [31:0] rs;
  function automatic logic [31:0] rnd();
    rs = rs ^ (rs << 13); rs = rs ^ (rs >> 17); rs = rs ^ (rs << 5);
    return rs;
  endfunction

  function automatic int pct(input int p);      // 1 with probability p %
    pct = (rnd() % 100) < p;
  endfunction

  initial begin : generator
    int d, phase, pp, pq;
    if (!$value$plusargs("TEST=%s", test)) test = "random";
    if (!$value$plusargs("N=%d", n_cycles)) n_cycles = 2000;
    if (!$value$plusargs("SEED=%d", seed)) seed = 1;
    rs = 32'(seed) ^ 32'h9E3779B9;              // any seed, never the all-zero state
    repeat (4) void'(rnd());
    if (!$value$plusargs("PPUSH=%d", ppush)) ppush = 50;
    if (!$value$plusargs("PPOP=%d", ppop)) ppop = 50;
    d = 'h10;
    if (test == "directed") begin
      // the same list as scripts/gen_vectors.py: fill, overflow, drain, underflow,
      // then push and pop together at level 3
      repeat (DEPTH) begin gen_q.push_back(mk(1, 0, d)); d++; end
      gen_q.push_back(mk(1, 0, 'hEE));
      gen_q.push_back(mk(0, 0, 0));
      repeat (DEPTH + 1) gen_q.push_back(mk(0, 1, 0));
      repeat (3) begin gen_q.push_back(mk(1, 0, d)); d++; end
      repeat (4) begin gen_q.push_back(mk(1, 1, d)); d++; end
      repeat (3) gen_q.push_back(mk(0, 1, 0));
    end else begin
      for (int i = 0; i < n_cycles; i++) begin
        if (test == "biased") begin
          // phases of 200 cycles: fill-heavy, drain-heavy, balanced
          phase = (i / 200) % 3;
          pp = phase == 0 ? 80 : phase == 1 ? 20 : 50;
          pq = phase == 0 ? 20 : phase == 1 ? 80 : 50;
        end else begin
          pp = ppush; pq = ppop;
        end
        gen_q.push_back(mk(pct(pp), pct(pq), rnd()));
      end
    end
    gen_done = 1;
  end

  // ---------------------------------------------------------------- driver
  // Decides HOW: turns each transaction into pin values for one cycle, driven at the
  // falling edge so they are stable at the rising edge where the DUT samples them.
  int driven = 0;
  always @(negedge clk) if (rst_n) begin
    if (gen_q.size() > 0) begin
      op_t o;
      o = gen_q.pop_front();
      push <= o.push; pop <= o.pop; wdata <= o.data;
      driven++;
    end else begin
      push <= 0; pop <= 0;
    end
  end

  // ---------------------------------------------------------------- monitor
  // Watches the pins and reports what happened at each rising edge. It does not know
  // what was intended; it only records. (At the edge, the DUT's outputs still show the
  // state before the edge: its flops update after this process has read them.)
  always @(posedge clk) if (rst_n) begin
    obs_t t;
    t.push = push; t.pop = pop; t.full = full; t.empty = empty;
    t.count = count; t.wdata = wdata; t.rdata = rdata;
    mon_q.push_back(t);
  end

  // ---------------------------------------------------------------- scoreboard
  // Takes each observation, asks the reference model what should have happened, and
  // compares. Also counts the verification-plan coverage items.
  logic [DW-1:0] model_q[$];                     // reference model: the FIFO is a list
  int errors = 0, checks = 0, pushes = 0, pops = 0, cycle = 0, first_fail = -1;
  int cv_full = 0, cv_empty = 0, cv_push_full = 0, cv_pop_empty = 0;
  int cv_pp_full = 0, cv_pp_empty = 0, cv_pp_mid = 0, cv_wraps = 0, cv_max = 0;

  task automatic expect_eq(input string what, input int got, input int exp);
    checks++;
    if (got !== exp) begin
      errors++;
      if (first_fail < 0) first_fail = cycle;
      if (errors <= 5) $display("FAIL cycle %0d %s: DUT %0d, model %0d", cycle, what, got, exp);
    end
  endtask

  task automatic score(input obs_t t);
    int occ;
    bit m_push, m_pop;
    cycle++;
    occ = model_q.size();
    // 1. the DUT's status outputs must match the model's state
    expect_eq("empty", t.empty, occ == 0);
    expect_eq("full",  t.full,  occ == DEPTH);
    expect_eq("count", t.count, occ);
    // 2. what the model does with this cycle's request (the specification)
    m_push = t.push && occ < DEPTH;
    m_pop  = t.pop  && occ > 0;
    if (m_pop) begin
      expect_eq("rdata", t.rdata, model_q[0]);   // the popped value must be the oldest
      void'(model_q.pop_front());
      pops++;
    end
    if (m_push) begin
      model_q.push_back(t.wdata);
      pushes++;
      if (pushes % DEPTH == 0) cv_wraps++;
    end
    // 3. coverage of the verification plan's corner cases
    if (occ == DEPTH) cv_full++;
    if (occ == 0) cv_empty++;
    if (t.push && !t.pop && occ == DEPTH) cv_push_full++;
    if (t.pop && !t.push && occ == 0) cv_pop_empty++;
    if (t.push && t.pop && occ == DEPTH) cv_pp_full++;
    if (t.push && t.pop && occ == 0) cv_pp_empty++;
    if (t.push && t.pop && occ > 0 && occ < DEPTH) cv_pp_mid++;
    if (occ > cv_max) cv_max = occ;
  endtask

  always @(negedge clk)
    while (mon_q.size() > 0) score(mon_q.pop_front());

  // ---------------------------------------------------------------- test control
  task automatic cov(input string item, input int n);
    $display("  %-34s %6d   %s", item, n, n > 0 ? "hit" : "MISSED");
  endtask

  initial begin
    if ($test$plusargs("VCD")) begin            // waveform only when asked: dumping slows Icarus 5x
      $dumpfile("build/tb_layered.vcd");
      $dumpvars(0, tb_layered);
    end
    repeat (2) @(negedge clk);
    #2 rst_n = 1;                                // away from both edges: no race with the driver
    wait (gen_done);
    while (gen_q.size() > 0) @(negedge clk);
    repeat (3) @(negedge clk);
    #2 while (mon_q.size() > 0) score(mon_q.pop_front());   // score what is still queued
    $display("test %s, seed %0d: %0d cycles driven, %0d pushes, %0d pops checked, %0d checks, %0d errors",
             test, seed, driven, pushes, pops, checks, errors);
    $display("coverage (verification plan items)    cycles");
    cov("F1 FIFO full", cv_full);
    cov("F2 FIFO empty", cv_empty);
    cov("F3 push while full (ignored)", cv_push_full);
    cov("F4 pop while empty (ignored)", cv_pop_empty);
    cov("F5 push + pop while full", cv_pp_full);
    cov("F6 push + pop while empty", cv_pp_empty);
    cov("F7 push + pop in between", cv_pp_mid);
    cov("F8 pointer wrap-arounds", cv_wraps);
    $display("  highest fill level seen: %0d of %0d", cv_max, DEPTH);
    if (first_fail >= 0) $display("first mismatch at cycle %0d", first_fail);
    if (errors == 0) $display("PASS tb_layered");
    else             $display("FAIL tb_layered");
    $finish;
  end
endmodule

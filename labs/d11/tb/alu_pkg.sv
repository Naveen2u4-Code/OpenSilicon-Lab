// D11 lab: the class-based testbench. The same layers as D10's tb_layered.sv, now as
// classes connected by mailboxes:
//
//   generator --mailbox--> driver --vif--> DUT --vif--> monitor --mailbox--> scoreboard
//       |                                                                   (reference model)
//   alu_tx / alu_corner_tx                                    coverage (covergroups)
//
// OOP in this file:
//   class        alu_tx: one ALU operation with rand fields and constraints
//   inheritance  alu_corner_tx extends alu_tx: adds constraints that aim at corners
//   polymorphism the generator holds an alu_tx handle; randomize() and describe() run
//                the derived class's version when the handle points to an alu_corner_tx
`timescale 1ns/1ps

package alu_pkg;

  typedef enum bit [2:0] { ADD, SUB, AND, OR, XOR, SHL, SHR, SAR } op_e;

  // ------------------------------------------------------------------ transaction
  class alu_tx;
    rand bit [7:0]    a, b;
    rand bit [2:0]    op;                   // an op_e value; a plain bit vector because
                                            // enum fields come out unevenly in Verilator 5.050
    rand int unsigned idle;                 // idle cycles before this operation
    // filled in by the monitor
    bit [7:0] y;
    bit       z, n, c, v;
    bit       orphan;                       // an output with no input before it

    constraint c_idle { idle == 0; }        // back to back (alu_corner_tx switches this off)

    virtual function string kind(); return "alu_tx"; endfunction

    function string describe();
      op_e e = op_e'(op);
      return $sformatf("%s %02h,%02h -> y=%02h z%0d n%0d c%0d v%0d", e.name(), a, b, y, z, n, c, v);
    endfunction
  endclass

  // inheritance: the same transaction, with extra constraints that steer it to corners.
  // The base constraints still apply, except c_idle (idle == 0), which new() switches
  // off with constraint_mode(0) so that c_gaps can add idle cycles. (Standard SV would
  // also let a derived constraint with the same name replace the base one; Verilator
  // 5.050 keeps both, and a soft base constraint upset the dist weights.)
  //
  // Each weighted choice is made on its own selector variable (a_kind, b_kind, same),
  // and the operands are then constrained from the selectors. Putting dist straight on
  // a and b together with same -> b == a can be contradictory in Verilator 5.050,
  // which fixes each dist choice before solving the rest. The dist values are written
  // as numbers (0 = K_ZERO ... 5 = K_NEG): enum names in a dist skew the weights there.
  typedef enum bit [2:0] { K_ZERO, K_MAX_POS, K_MIN_NEG, K_ONES, K_POS, K_NEG } kind_e;

  class alu_corner_tx extends alu_tx;
    rand bit [2:0] a_kind, b_kind;          // which class of value (a kind_e)
    rand bit       same;                    // force b == a

    constraint c_a_kind { a_kind dist { 0 := 1, 1 := 1, 2 := 1, 3 := 1, 4 := 2, 5 := 2 }; }
    constraint c_b_kind { b_kind dist { 0 := 1, 1 := 1, 2 := 1, 3 := 1, 4 := 2, 5 := 2 }; }
    constraint c_same  { same dist { 1 := 1, 0 := 4 }; }
    constraint c_a { a_kind == K_ZERO    -> a == 8'h00;   a_kind == K_MAX_POS -> a == 8'h7f;
                     a_kind == K_MIN_NEG -> a == 8'h80;   a_kind == K_ONES    -> a == 8'hff;
                     a_kind == K_POS -> a inside {[8'h01:8'h7e]};
                     a_kind == K_NEG -> a inside {[8'h81:8'hfe]}; }
    constraint c_b { same -> b == a;
                     !same && b_kind == K_ZERO    -> b == 8'h00;   !same && b_kind == K_MAX_POS -> b == 8'h7f;
                     !same && b_kind == K_MIN_NEG -> b == 8'h80;   !same && b_kind == K_ONES    -> b == 8'hff;
                     !same && b_kind == K_POS -> b inside {[8'h01:8'h7e]};
                     !same && b_kind == K_NEG -> b inside {[8'h81:8'hfe]}; }
    constraint c_gaps { idle dist { 0 := 6, [1:3] := 2 }; }

    function new();
      super.new();
      c_idle.constraint_mode(0);            // the base class's idle == 0 no longer applies
    endfunction

    virtual function string kind(); return "alu_corner_tx"; endfunction
  endclass

  // ------------------------------------------------------------------ coverage
  // Separate covergroups so that each one can report its own percentage. Each one
  // receives its values through sample(...) arguments.
  class alu_coverage;

    covergroup cg_op with function sample(bit [2:0] op);
      cp_op: coverpoint op;                 // 8 automatic bins, one per op
    endgroup

    covergroup cg_operands with function sample(bit [7:0] a, bit [7:0] b);
      cp_a: coverpoint a { bins zero = {8'h00}; bins max_pos = {8'h7f}; bins min_neg = {8'h80};
                           bins all_ones = {8'hff}; bins pos = {[8'h01:8'h7e]}; bins neg = {[8'h81:8'hfe]}; }
      cp_b: coverpoint b { bins zero = {8'h00}; bins max_pos = {8'h7f}; bins min_neg = {8'h80};
                           bins all_ones = {8'hff}; bins pos = {[8'h01:8'h7e]}; bins neg = {[8'h81:8'hfe]}; }
    endgroup

    covergroup cg_cross with function sample(bit [2:0] op, bit [7:0] a);   // every op with every class of a
      cp_op: coverpoint op;
      cp_a: coverpoint a { bins zero = {8'h00}; bins max_pos = {8'h7f}; bins min_neg = {8'h80};
                           bins all_ones = {8'hff}; bins pos = {[8'h01:8'h7e]}; bins neg = {[8'h81:8'hfe]}; }
      x_op_a: cross cp_op, cp_a;
    endgroup

    // the verification plan's named corner cases, one bit each
    covergroup cg_corners with function sample(bit sub_eq, bit add_ovf, bit sub_ovf, bit min_min, bit zero, bit gap);
      cp_sub_eq:  coverpoint sub_eq  { bins hit = {1}; }   // SUB with a == b
      cp_add_ovf: coverpoint add_ovf { bins hit = {1}; }   // ADD with signed overflow
      cp_sub_ovf: coverpoint sub_ovf { bins hit = {1}; }   // SUB with signed overflow
      cp_min_min: coverpoint min_min { bins hit = {1}; }   // ADD 0x80 + 0x80
      cp_zero:    coverpoint zero    { bins hit = {1}; }   // a zero result
      cp_gap:     coverpoint gap     { bins hit = {1}; }   // an operation after idle cycles
    endgroup

    function new();
      cg_op = new(); cg_operands = new(); cg_cross = new(); cg_corners = new();
    endfunction

    function void sample(alu_tx t, bit after_gap);
      cg_op.sample(t.op);
      cg_operands.sample(t.a, t.b);
      cg_cross.sample(t.op, t.a);
      cg_corners.sample(t.op == SUB && t.a == t.b, t.op == ADD && t.v, t.op == SUB && t.v,
                        t.op == ADD && t.a == 8'h80 && t.b == 8'h80, t.z, after_gap);
    endfunction

    function real total();
      return (cg_op.get_inst_coverage() + cg_operands.get_inst_coverage() +
              cg_cross.get_inst_coverage() + cg_corners.get_inst_coverage()) / 4.0;
    endfunction

    function void report();
      $display("functional coverage            %%");
      $display("  cg_op       (8 ops)        %6.2f", cg_op.get_inst_coverage());
      $display("  cg_operands (a, b classes) %6.2f", cg_operands.get_inst_coverage());
      $display("  cg_cross    (op x a, 48)   %6.2f", cg_cross.get_inst_coverage());
      $display("  cg_corners  (6 corners)    %6.2f", cg_corners.get_inst_coverage());
      $display("  total                      %6.2f", total());
    endfunction
  endclass

  // ------------------------------------------------------------------ generator
  class generator;
    std::mailbox #(alu_tx) gen2drv;
    string test;
    int    n, made;
    alu_coverage cov;                       // read by the closure test

    function new(std::mailbox #(alu_tx) m, string test, int n, alu_coverage cov);
      gen2drv = m; this.test = test; this.n = n; this.cov = cov;
    endfunction

    // polymorphism: t is an alu_tx handle; which object it points to decides which
    // constraints randomize() solves
    function alu_tx create();
      alu_tx t;
      alu_corner_tx ct;
      if (test == "rand") t = new();
      else begin ct = new(); t = ct; end
      return t;
    endfunction

    task run();
      alu_tx t;
      made = 0;
      while (made < n) begin
        t = create();
        if (!t.randomize()) $fatal(1, "randomize() failed");
        gen2drv.put(t);
        made++;
        // the closure test stops as soon as every coverage bin has been hit
        if (test == "closure" && cov.total() >= 100.0) break;
      end
    endtask
  endclass

  // ------------------------------------------------------------------ driver
  class driver;
    virtual alu_if vif;
    std::mailbox #(alu_tx) gen2drv;
    int sent;

    function new(virtual alu_if vif, std::mailbox #(alu_tx) m);
      this.vif = vif; gen2drv = m;
    endfunction

    // An idle cycle: in_valid low, and junk on the data lines. The DUT must ignore
    // a, b and op while in_valid is 0; holding the last values there would hide a DUT
    // that does not (BUG_4).
    task idle_cycle();
      vif.cb_drv.in_valid <= 0;
      vif.cb_drv.a  <= 8'($urandom);
      vif.cb_drv.b  <= 8'($urandom);
      vif.cb_drv.op <= 3'($urandom);
    endtask

    task run();
      alu_tx t;
      idle_cycle();
      forever begin
        gen2drv.get(t);
        repeat (t.idle) begin
          @(vif.cb_drv);
          idle_cycle();
        end
        @(vif.cb_drv);
        vif.cb_drv.in_valid <= 1;
        vif.cb_drv.a  <= t.a;
        vif.cb_drv.b  <= t.b;
        vif.cb_drv.op <= t.op;
        sent++;
        if (gen2drv.num() == 0) begin       // nothing queued: go idle after this one
          @(vif.cb_drv);
          idle_cycle();
        end
      end
    endtask
  endclass

  // ------------------------------------------------------------------ monitor
  // Records inputs when in_valid is sampled high, and pairs each output (out_valid)
  // with the oldest recorded input. It judges nothing.
  //
  // Random stability: the monitor creates one object per *input*, which depends only on
  // the stimulus. An output with no input (only a buggy DUT makes one) reuses the single
  // object `orphan_tx` instead of calling new(). In Verilator 5.050 every new() and
  // $urandom anywhere moves the random numbers that later randomize() calls get, even
  // after srandom(); a new() that only a buggy DUT triggers would make the same seed
  // drive different stimulus into the buggy DUT than into the clean one.
  class monitor;
    virtual alu_if vif;
    std::mailbox #(alu_tx) mon2sb;
    alu_tx pending[$];
    alu_tx orphan_tx;                       // the scoreboard reads it before the next one
    bit last_valid;

    function new(virtual alu_if vif, std::mailbox #(alu_tx) m);
      this.vif = vif; mon2sb = m;
      orphan_tx = new();
      orphan_tx.orphan = 1;
    endfunction

    task run();
      forever begin
        @(vif.cb_mon);
        if (vif.cb_mon.out_valid) begin
          alu_tx t;
          if (pending.size() > 0) t = pending.pop_front();
          else t = orphan_tx;
          t.y = vif.cb_mon.y; t.z = vif.cb_mon.z; t.n = vif.cb_mon.n; t.c = vif.cb_mon.c; t.v = vif.cb_mon.v;
          mon2sb.put(t);
        end
        if (vif.cb_mon.in_valid) begin
          alu_tx t = new();
          t.a = vif.cb_mon.a; t.b = vif.cb_mon.b; t.op = vif.cb_mon.op;
          t.idle = last_valid ? 0 : 1;      // 1 = came after a gap (for coverage)
          pending.push_back(t);
        end
        last_valid = vif.cb_mon.in_valid;
      end
    endtask
  endclass

  // ------------------------------------------------------------------ scoreboard
  class scoreboard;
    std::mailbox #(alu_tx) mon2sb;
    alu_coverage cov;
    int checked, errors, first_fail = -1;

    function new(std::mailbox #(alu_tx) m, alu_coverage cov);
      mon2sb = m; this.cov = cov;
    endfunction

    // reference model: written from the op table in rtl/alu8.v, not from its RTL
    function void predict(alu_tx t, output bit [7:0] y, output bit z, n, c, v);
      int sa = $signed(t.a), sb = $signed(t.b), s;
      c = 0; v = 0;
      case (t.op)
        ADD: begin y = t.a + t.b; c = (int'(t.a) + int'(t.b)) > 255; s = sa + sb; v = s > 127 || s < -128; end
        SUB: begin y = t.a - t.b; c = t.a < t.b;                      s = sa - sb; v = s > 127 || s < -128; end
        AND: y = t.a & t.b;
        OR:  y = t.a | t.b;
        XOR: y = t.a ^ t.b;
        SHL: begin y = t.a << 1; c = t.a[7]; end
        SHR: begin y = t.a >> 1; c = t.a[0]; end
        SAR: begin y = {t.a[7], t.a[7:1]}; c = t.a[0]; end
      endcase
      z = y == 0; n = y[7];
    endfunction

    task run();
      alu_tx t;
      bit [7:0] ey; bit ez, en, ec, ev;
      forever begin
        mon2sb.get(t);
        checked++;
        if (t.orphan) begin
          errors++;
          if (first_fail < 0) first_fail = checked;
          if (errors <= 5) $display("SCOREBOARD #%0d: output with no input (y=%02h)", checked, t.y);
          continue;
        end
        predict(t, ey, ez, en, ec, ev);
        if ({t.y, t.z, t.n, t.c, t.v} !== {ey, ez, en, ec, ev}) begin
          errors++;
          if (first_fail < 0) first_fail = checked;
          if (errors <= 5)
            $display("SCOREBOARD #%0d: %s, expected y=%02h z%0d n%0d c%0d v%0d", checked, t.describe(), ey, ez, en, ec, ev);
        end
        cov.sample(t, t.idle != 0);
      end
    endtask
  endclass

  // ------------------------------------------------------------------ environment
  class env;
    generator  gen;
    driver     drv;
    monitor    mon;
    scoreboard sb;
    alu_coverage cov;
    std::mailbox #(alu_tx) gen2drv, mon2sb;

    function new(virtual alu_if vif, string test, int n);
      gen2drv = new(4);                     // bounded: the generator waits for the driver
      mon2sb  = new();
      cov = new();
      gen = new(gen2drv, test, n, cov);
      drv = new(vif, gen2drv);
      mon = new(vif, mon2sb);
      sb  = new(mon2sb, cov);
    endfunction

    task run();
      fork
        drv.run();
        mon.run();
        sb.run();
      join_none
      gen.run();
      // poll once per clock: Verilator (like Icarus) does not re-evaluate
      // wait (gen2drv.num() == 0), because num() is a method call, not a signal
      while (gen2drv.num() != 0) @(drv.vif.cb_mon);
      // let the last results through: until the scoreboard has seen every driven
      // transaction, or 20 cycles have passed (a DUT that loses outputs must not hang the test)
      for (int i = 0; i < 20 && sb.checked < drv.sent; i++) @(drv.vif.cb_mon);
      repeat (2) @(drv.vif.cb_mon);
    endtask
  endclass

endpackage

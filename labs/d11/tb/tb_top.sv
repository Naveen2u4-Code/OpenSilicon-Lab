// D11 lab: top level. Clock, reset, interface, DUT, the bound assertions, and the
// class-based environment from alu_pkg.
//
// Plusargs:
//   +TEST=rand      plain constrained-random: uniform operands, back to back (default)
//   +TEST=corner    alu_corner_tx: corner values, a == b, idle gaps
//   +TEST=closure   like corner, but stops as soon as functional coverage reaches 100 %
//   +N=<count>      transactions (default 500; the closure test's upper limit)
//   +verilator+seed+<n>   the random seed (Verilator's own plusarg)
//   +VCD            write tb_top.vcd (only in a build made with --trace: make wave)
`timescale 1ns/1ps

module tb_top;
  import alu_pkg::*;

  logic clk = 0;
  always #5 clk = ~clk;

  alu_if vif (clk);

  alu_pipe dut (
    .clk(clk), .rst_n(vif.rst_n), .in_valid(vif.in_valid), .a(vif.a), .b(vif.b), .op(vif.op),
    .out_valid(vif.out_valid), .y(vif.y), .z(vif.z), .n(vif.n), .c(vif.c), .v(vif.v)
  );

  // attach the assertions to every alu_pipe, without editing the RTL
  bind alu_pipe alu_sva u_sva (.*);

  env e;

  initial begin
    string test;
    int n, sva_fails;
    if (!$value$plusargs("TEST=%s", test)) test = "rand";
    if (!$value$plusargs("N=%d", n)) n = 500;
    if ($test$plusargs("VCD")) begin              // make wave: needs a --trace build
      $dumpfile("tb_top.vcd");
      $dumpvars(0, tb_top);
    end
    vif.rst_n = 0; vif.in_valid = 0; vif.a = 0; vif.b = 0; vif.op = 0;
    repeat (3) @(posedge clk);
    #2 vif.rst_n = 1;
    e = new(vif, test, n);
    e.run();

    sva_fails = dut.u_sva.fails;
    $display("test %s: %0d transactions generated, %0d driven, %0d checked by the scoreboard",
             test, e.gen.made, e.drv.sent, e.sb.checked);
    e.cov.report();
    $display("cover properties: back-to-back %0d, gap %0d, SUB a==b %0d, ADD overflow %0d",
             dut.u_sva.n_b2b, dut.u_sva.n_gap, dut.u_sva.n_sub_eq, dut.u_sva.n_add_ovf);
    $display("scoreboard errors: %0d%s   assertion failures: %0d",
             e.sb.errors, e.sb.first_fail >= 0 ? $sformatf(" (first at transaction %0d)", e.sb.first_fail) : "", sva_fails);
    if (e.sb.errors == 0 && sva_fails == 0) $display("PASS tb_top");
    else                                    $display("FAIL tb_top");
    $finish;
  end
endmodule

// D08 lab: self-checking testbench for rr_arbiter (N = 4).
// Phase 1: all four masters request on every cycle (the worst case for fairness).
// Phase 2: random requests; a master keeps requesting until it is granted.
// Checks: the grant is one-hot, goes only to a requester, is never idle while someone
// requests, and no requester waits for more than N-1 grants to others.
`timescale 1ns/1ps
// print the first five failures, count the rest
`define FAIL(msg) begin n_fail++; if (n_fail <= 5) $display msg; else if (n_fail == 6) $display("  ... further failures not shown"); end
module tb_arb;
  localparam int N = 4;
  logic clk = 1'b0, rst_n = 1'b0;
  always #5 clk = ~clk;

  logic [N-1:0] req = '0;
  wire  [N-1:0] grant;
  rr_arbiter #(.N(N)) dut (.clk(clk), .rst_n(rst_n), .req(req), .accept(1'b1), .grant(grant));

  // the grant that the rising edge actually used (grant is combinational and changes after it)
  logic [N-1:0] used = '0;
  always @(posedge clk) used <= grant;

  int waited [N];      // grants given to others while this one was waiting
  int maxwait [N];
  int ngrant [N];
  int n_fail = 0, cycles = 0;

  function automatic int ones(input logic [N-1:0] v);
    ones = 0;
    for (int i = 0; i < N; i++) ones += v[i];
  endfunction

  task automatic check_and_count();
    if (ones(grant) > 1)        begin `FAIL(("FAIL: grant %b is not one-hot", grant)) end
    if ((grant & ~req) != 0)    begin `FAIL(("FAIL: grant %b to a master that is not requesting (req %b)", grant, req)) end
    if (req != 0 && grant == 0) begin `FAIL(("FAIL: requests %b but no grant", req)) end
    for (int i = 0; i < N; i++) begin
      if (grant[i]) begin ngrant[i]++; waited[i] = 0; end
      else if (req[i] && grant != 0) begin
        waited[i]++;
        if (waited[i] > maxwait[i]) maxwait[i] = waited[i];
      end
    end
  endtask

  int n_cyc = 2000;
  initial begin
    if ($value$plusargs("N=%d", n_cyc)) ;
    for (int i = 0; i < N; i++) begin waited[i] = 0; maxwait[i] = 0; ngrant[i] = 0; end
    repeat (2) @(negedge clk); rst_n = 1'b1;

    // phase 1: everyone requests all the time
    req = '1;
    repeat (200) begin @(negedge clk); check_and_count(); end
    $display("all requesting, 200 grants: %0d %0d %0d %0d", ngrant[0], ngrant[1], ngrant[2], ngrant[3]);

    // phase 2: random requests, held until granted
    for (int c = 0; c < n_cyc; c++) begin
      @(negedge clk);
      req = req & ~used;                                       // the master granted at the last edge was served
      for (int i = 0; i < N; i++) if (!req[i] && $urandom_range(0, 2) == 0) req[i] = 1'b1;
      #1 check_and_count();
    end

    for (int i = 0; i < N; i++)
      if (maxwait[i] > N - 1) begin
        `FAIL(("FAIL: master %0d waited for %0d grants to others (limit %0d)", i, maxwait[i], N - 1))
      end
    $display("longest wait (grants to others): %0d %0d %0d %0d", maxwait[0], maxwait[1], maxwait[2], maxwait[3]);
    if (n_fail == 0) $display("PASS: one-hot, work-conserving, no master waited more than %0d grants", N - 1);
    else             $display("FAIL: %0d errors", n_fail);
    $finish;
  end
endmodule

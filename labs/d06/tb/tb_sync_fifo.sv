// D06 lab: self-checking testbench for sync_fifo (8 entries x 8 bits).
// A reference model (a large circular array with head/tail counters) runs beside the
// DUT. Before every clock edge the testbench checks empty, full, count and the head
// entry; at the edge it applies the same push/pop to the model.
// Traffic comes in phases (fill-heavy, drain-heavy, balanced) so the FIFO spends time
// full, empty and in between, and push-while-full / pop-while-empty are exercised.
`timescale 1ns/1ps

module tb_sync_fifo;
  localparam int DW = 8, AW = 3, DEPTH = 1 << AW;
  logic clk = 0, rst_n = 0, push = 0, pop = 0;
  logic [DW-1:0] wdata = 0, rdata;
  logic full, empty;
  logic [AW:0] count;
  always #5 clk = ~clk;

  sync_fifo #(.DW(DW), .AW(AW)) dut (.*);

  initial begin
    $dumpfile("sync_fifo.vcd");
    $dumpvars(0, tb_sync_fifo);
  end

  // ---------------- model ----------------
  logic [DW-1:0] q [0:255];
  int head = 0, tail = 0;                  // model occupancy = tail - head
  int errors = 0, checks = 0, n = 20000;
  int n_full = 0, n_empty = 0, push_full = 0, pop_empty = 0;

  task automatic expect_eq(string what, int got, int exp);
    checks++;
    if (got !== exp) begin
      errors++;
      if (errors <= 10) $display("FAIL t=%.1f ns %s: got %0d expected %0d", $realtime, what, got, exp);
    end
  endtask

  initial begin
    int occ, pp, pq;
    logic dpush, dpop;
    void'($value$plusargs("N=%d", n));
    repeat (2) @(negedge clk);
    rst_n = 1;
    for (int i = 0; i < n; i++) begin
      @(negedge clk);
      occ = tail - head;
      // ---- check the outputs for the current state
      expect_eq("empty", empty, occ == 0);
      expect_eq("full",  full,  occ == DEPTH);
      expect_eq("count", count, occ);
      if (occ > 0) expect_eq("rdata", rdata, q[head % 256]);
      if (occ == 0) n_empty++;
      if (occ == DEPTH) n_full++;
      // ---- traffic for this cycle: probabilities in percent, by phase
      case ((i / 500) % 3)
        0:       begin pp = 80; pq = 30; end      // fill
        1:       begin pp = 30; pq = 80; end      // drain
        default: begin pp = 50; pq = 50; end      // balanced
      endcase
      push  = ($urandom % 100) < pp;
      pop   = ($urandom % 100) < pq;
      wdata = DW'($urandom);
      dpush = push && occ < DEPTH;
      dpop  = pop  && occ > 0;
      if (push && !dpush) push_full++;
      if (pop  && !dpop)  pop_empty++;
      // ---- the model takes the same step at the clock edge
      @(posedge clk);
      if (dpush) begin q[tail % 256] = wdata; tail++; end
      if (dpop)  head++;
    end
    $display("%0d cycles: %0d full, %0d empty; %0d pushes refused (full), %0d pops refused (empty)",
             n, n_full, n_empty, push_full, pop_empty);
    if (errors == 0) $display("PASS: sync_fifo, %0d checks, 0 errors", checks);
    else             $display("FAIL: sync_fifo, %0d checks, %0d errors", checks, errors);
    $finish;
  end
endmodule

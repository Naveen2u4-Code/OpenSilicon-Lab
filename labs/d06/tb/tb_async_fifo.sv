// D06 lab: self-checking testbench for async_fifo (16 entries x 8 bits).
//
// Two unrelated clocks: +WPER=<ns> and +RPER=<ns> (defaults 10 and 13; any real
// values). The writer pushes random bytes and the reader pops them, both with
// random gaps that change in phases so the FIFO fills and drains repeatedly.
//
// Scoreboard: every accepted write is stored in a model array; every accepted read
// must return the oldest stored byte. The checker also catches
//   overflow : a write accepted while 16 words are already stored (wfull was late)
//   underflow: a read accepted while nothing is stored (rempty was late)
//   levels   : wlevel below the true fill, or rlevel above it (the synchronized
//              pointers lag, so the write side may only overestimate the fill and
//              the read side may only underestimate it)
// and counts the "pessimistic" cycles: wfull = 1 although there was room, or
// rempty = 1 although data was there. Those are the synchronizer delay at work, and
// are allowed.
//
// Compile with +define+META_INJECT to make the synchronizers resolve changing bits
// randomly (see sync_2ff.sv). With GRAY = 1 the FIFO must still pass. With GRAY = 0
// (+define+BINARY_PTR) it should fail.
`timescale 1ns/1ps

module tb_async_fifo;
  localparam int DW = 8, AW = 4, DEPTH = 1 << AW;
`ifdef BINARY_PTR
  localparam bit GRAY = 1'b0;
`else
  localparam bit GRAY = 1'b1;
`endif
  real wper = 10.0, rper = 13.0;
  int  n = 20000;                          // words to transfer

  logic wclk = 0, rclk = 0, wrst_n = 0, rrst_n = 0;
  logic winc = 0, rinc = 0, wfull, rempty;
  logic [DW-1:0] wdata = 0, rdata;
  logic [AW:0]   wlevel, rlevel;

  async_fifo #(.DW(DW), .AW(AW), .GRAY(GRAY)) dut (.*);

  initial begin
    void'($value$plusargs("WPER=%f", wper));
    void'($value$plusargs("RPER=%f", rper));
    void'($value$plusargs("N=%d", n));
    $dumpfile("async_fifo.vcd");
    $dumpvars(0, tb_async_fifo);
  end
  always #(wper / 2) wclk = ~wclk;
  always #(rper / 2) rclk = ~rclk;

  // ---------------- scoreboard ----------------
  logic [DW-1:0] sb [0:1023];
  int wcnt = 0, rcnt = 0;                  // words written / read so far
  int errors = 0, max_occ = 0, lvl_err = 0;
  int wcyc = 0, rcyc = 0, full_cyc = 0, empty_cyc = 0, full_pess = 0, empty_pess = 0;

  always @(posedge wclk) if (wrst_n) begin
    wcyc++;
    if (wlevel < wcnt - rcnt || wlevel > DEPTH) begin
      errors++; lvl_err++;
      if (errors <= 10) $display("FAIL t=%.1f ns wlevel = %0d, but %0d words are stored", $realtime, wlevel, wcnt - rcnt);
    end
    if (wfull) begin full_cyc++; if (wcnt - rcnt < DEPTH) full_pess++; end
    if (winc && !wfull) begin
      if (wcnt - rcnt >= DEPTH) begin
        errors++;
        if (errors <= 10) $display("FAIL t=%.1f ns overflow: write accepted with %0d words stored", $realtime, wcnt - rcnt);
      end
      sb[wcnt % 1024] = wdata;
      wcnt++;
      if (wcnt - rcnt > max_occ) max_occ = wcnt - rcnt;
    end
  end

  always @(posedge rclk) if (rrst_n) begin
    rcyc++;
    if (rlevel > wcnt - rcnt) begin
      errors++; lvl_err++;
      if (errors <= 10) $display("FAIL t=%.1f ns rlevel = %0d, but only %0d words are stored", $realtime, rlevel, wcnt - rcnt);
    end
    if (rempty) begin empty_cyc++; if (wcnt > rcnt) empty_pess++; end
    if (rinc && !rempty) begin
      if (rcnt >= wcnt) begin
        errors++;
        if (errors <= 10) $display("FAIL t=%.1f ns underflow: read accepted with nothing stored", $time);
      end else if (rdata !== sb[rcnt % 1024]) begin
        errors++;
        if (errors <= 10) $display("FAIL t=%.1f ns word %0d: read %h expected %h", $realtime, rcnt, rdata, sb[rcnt % 1024]);
      end
      rcnt++;
    end
  end

  // ---------------- traffic ----------------
  // phase (changes every 400 words written): writer fast / reader slow, then the reverse
  function automatic int wrate(int w); return ((w / 400) % 2) ? 40 : 95; endfunction
  function automatic int rrate(int w); return ((w / 400) % 2) ? 95 : 40; endfunction

  always @(negedge wclk) begin
    winc  <= wrst_n && wcnt < n && ($urandom % 100) < wrate(wcnt);
    wdata <= DW'($urandom);
  end
  always @(negedge rclk)
    rinc  <= rrst_n && ($urandom % 100) < rrate(wcnt);

  initial begin
    #(3 * wper + 3 * rper);
    wrst_n = 1;
    rrst_n = 1;
    wait (rcnt == n || errors > 200);
    repeat (5) @(posedge rclk);
    if (rempty !== 1'b1 && errors == 0) begin errors++; $display("FAIL: rempty not set after the last word"); end
    $display("wclk %.2f ns, rclk %.2f ns, %0s pointers%0s: %0d words, max %0d stored",
             wper, rper, GRAY ? "Gray" : "binary",
`ifdef META_INJECT
             ", metastability injected",
`else
             "",
`endif
             rcnt, max_occ);
`ifdef META_INJECT
    $display("  synchronizer bits resolved to the old value: %0d (write->read), %0d (read->write)",
             dut.u_sync_w2r.n_meta, dut.u_sync_r2w.n_meta);
`endif
    $display("  wfull  %0d of %0d write cycles (%0d with room left: sync delay)", full_cyc, wcyc, full_pess);
    $display("  rempty %0d of %0d read cycles (%0d with data waiting: sync delay)", empty_cyc, rcyc, empty_pess);
    if (errors == 0) $display("PASS: async_fifo, %0d words in order, 0 errors", rcnt);
    else             $display("FAIL: async_fifo, %0d errors (%0d of them wrong fill levels)", errors, lvl_err);
    $finish;
  end

  initial begin                            // watchdog
    #(50.0 * n * (wper + rper));
    $display("FAIL: timeout, %0d of %0d words read", rcnt, n);
    $finish;
  end
endmodule

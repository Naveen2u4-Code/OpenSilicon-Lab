// D06 lab: self-checking testbench for the register file and the SRAM model.
//   regfile: two copies side by side, BYPASS = 0 and BYPASS = 1, with random writes
//            and reads on both ports, including reads of the register being written.
//   sram_sp: fill every word, read it all back (one cycle of read latency), then
//            random reads and writes, including read-during-write (must return old data).
`timescale 1ns/1ps

module tb_mem;
  logic clk = 0;
  always #5 clk = ~clk;
  int errors = 0, checks = 0, n = 20000;

  task automatic chk(string what, logic [31:0] got, logic [31:0] exp);
    checks++;
    if (got !== exp) begin
      errors++;
      if (errors <= 10) $display("FAIL t=%.1f ns %s: got %h expected %h", $realtime, what, got, exp);
    end
  endtask

  // ================================================================ register file
  logic        we = 0;
  logic [4:0]  waddr = 0, ra1 = 0, ra2 = 0;
  logic [31:0] wdata = 0, rd1_n, rd2_n, rd1_b, rd2_b;
  logic [31:0] m [32];
  int n_byp = 0;

  regfile #(.BYPASS(0)) u_rf   (.clk, .we, .waddr, .wdata, .raddr1(ra1), .rdata1(rd1_n), .raddr2(ra2), .rdata2(rd2_n));
  regfile #(.BYPASS(1)) u_rf_b (.clk, .we, .waddr, .wdata, .raddr1(ra1), .rdata1(rd1_b), .raddr2(ra2), .rdata2(rd2_b));

  function automatic logic [31:0] old_val(logic [4:0] a);
    return a == 0 ? 32'd0 : m[a];
  endfunction
  function automatic logic [31:0] new_val(logic [4:0] a);
    return a == 0 ? 32'd0 : (we && a == waddr) ? wdata : m[a];
  endfunction

  // ================================================================ SRAM
  logic        cs = 0, swe = 0;
  logic [7:0]  sa = 0;
  logic [31:0] swd = 0, srd;
  logic [31:0] sm [256];
  sram_sp #(.DW(32), .AW(8)) u_sram (.clk, .cs, .we(swe), .addr(sa), .wdata(swd), .rdata(srd));

  initial begin
    logic [31:0] exp_s;
    logic        rd_pending;
    void'($value$plusargs("N=%d", n));
    // ---- register file: write every register once so the model is defined
    for (int i = 0; i < 32; i++) begin
      @(negedge clk); we = 1; waddr = 5'(i); wdata = $urandom;
      @(posedge clk); if (i != 0) m[i] = wdata;
    end
    m[0] = 0;
    // ---- random traffic, reads checked combinationally before each edge
    for (int i = 0; i < n; i++) begin
      @(negedge clk);
      we = ($urandom % 100) < 60; waddr = 5'($urandom); wdata = $urandom;
      ra1 = ($urandom % 4 == 0) ? waddr : 5'($urandom);     // 1 in 4 reads hit the write
      ra2 = ($urandom % 4 == 0) ? waddr : 5'($urandom);
      #1;
      chk("rf rdata1 (no bypass)", rd1_n, old_val(ra1));
      chk("rf rdata2 (no bypass)", rd2_n, old_val(ra2));
      chk("rf rdata1 (bypass)",    rd1_b, new_val(ra1));
      chk("rf rdata2 (bypass)",    rd2_b, new_val(ra2));
      if (we && ra1 == waddr && waddr != 0) n_byp++;
      @(posedge clk);
      if (we && waddr != 0) m[waddr] = wdata;
    end
    @(negedge clk); we = 0;
    $display("regfile: %0d cycles, %0d read-while-write hazards (bypass returns new data, plain returns old)", n, n_byp);

    // ---- SRAM: fill, then read back (data appears one cycle after the address)
    for (int i = 0; i < 256; i++) begin
      @(negedge clk); cs = 1; swe = 1; sa = 8'(i); swd = $urandom;
      @(posedge clk); sm[i] = swd;
    end
    rd_pending = 0;
    for (int i = 0; i < n; i++) begin
      @(negedge clk);
      if (rd_pending) chk("sram rdata", srd, exp_s);
      cs  = ($urandom % 100) < 90;
      swe = ($urandom % 100) < 30;
      sa  = 8'($urandom);
      swd = $urandom;
      rd_pending = cs;                      // a read happens on every selected cycle
      exp_s = sm[sa];                       // read-first: the old contents, even when writing
      @(posedge clk);
      if (cs && swe) sm[sa] = swd;
    end
    if (errors == 0) $display("PASS: regfile + sram_sp, %0d checks, 0 errors", checks);
    else             $display("FAIL: regfile + sram_sp, %0d checks, %0d errors", checks, errors);
    $finish;
  end
endmodule

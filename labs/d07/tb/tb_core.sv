// D07 lab: testbench for the single-cycle RV32I core.
//   +HEX=<file>    program image (32-bit words from 0x10000), made by scripts/bin2hex.py
//   +TRACE=<file>  write one line per retired instruction: "pc rd value" (hex)
//   +MAXCYC=<n>    stop after n cycles (default 2,000,000)
// It also plays the operating system: ECALL write (a7 = 64) prints bytes from memory,
// ECALL exit (a7 = 93) ends the run with exit code a0.
`timescale 1ns/1ps
`default_nettype none

module tb_core;
  logic clk = 0, rst = 1;
  always #5 clk = ~clk;

  logic [31:0] imem_addr, imem_rdata, dmem_addr, dmem_wdata, dmem_rdata;
  logic [3:0]  dmem_wstrb;
  logic        ecall, halted, ret_we;
  logic [31:0] ret_pc, ret_val;
  logic [4:0]  ret_rd;

  rv32i_core dut (.clk, .rst, .imem_addr, .imem_rdata, .dmem_addr, .dmem_wdata, .dmem_wstrb,
                  .dmem_rdata, .ecall, .halted, .ret_pc, .ret_we, .ret_rd, .ret_val);
  mem u_mem (.clk, .iaddr(imem_addr), .irdata(imem_rdata), .daddr(dmem_addr),
             .dwdata(dmem_wdata), .dwstrb(dmem_wstrb), .drdata(dmem_rdata));

  string hex, trace;
  int    fd = 0, maxcyc = 2000000, cyc = 0, nret = 0;

  // one byte of memory, for the write system call
  function automatic logic [7:0] byte_at(input logic [31:0] a);
    logic [31:0] w;
    w = u_mem.m[(a - 32'h10000) >> 2];
    return w[8 * a[1:0] +: 8];
  endfunction

  initial begin
    if (!$value$plusargs("HEX=%s", hex)) hex = "build/prog.hex";
    void'($value$plusargs("MAXCYC=%d", maxcyc));
    for (int i = 0; i < 16384; i++) u_mem.m[i] = 32'h0;
    $readmemh(hex, u_mem.m);
    if ($value$plusargs("TRACE=%s", trace)) fd = $fopen(trace, "w");
    repeat (2) @(posedge clk);
    rst = 0;
  end

  always @(negedge clk) if (!rst && !halted) begin
    cyc++;
    nret++;
    if (fd != 0) begin
      if (ret_we) $fdisplay(fd, "%08x %0d %08x", ret_pc, ret_rd, ret_val);
      else        $fdisplay(fd, "%08x - -", ret_pc);
    end
    if (ecall && dut.x[17] == 32'd64)
      for (int i = 0; i < dut.x[12]; i++) $write("%c", byte_at(dut.x[11] + i));
    if (ecall && dut.x[17] == 32'd93) begin
      $display("[core] exit code %0d after %0d instructions", dut.x[10] & 32'hff, nret);
      if (dut.x[10] > 255)
        $display("[core]   (a0 = %0d: a process exit status keeps only the low 8 bits)", dut.x[10]);
      if (fd != 0) $fclose(fd);
      $finish;
    end
    if (cyc >= maxcyc) begin
      $display("[core] TIMEOUT after %0d cycles, pc = %08x", cyc, ret_pc);
      $finish;
    end
  end
endmodule

`default_nettype wire

// D06 lab: register file with two read ports and one write port (2R1W),
// the shape of a RISC-V integer register file (D07: 32 x 32 bits, x0 = 0).
//
// Built from flip-flops: every bit is a flop, and each read port is a 2^AW-to-1
// multiplexer per bit. Reads are combinational (the value appears in the same cycle
// as the address); writes happen at the clock edge.
//
// BYPASS = 1: if a port reads the register being written in the same cycle, it gets
// the new data (write-through). Without it the read returns the old value until the
// next cycle. A pipelined CPU needs one or the other behaviour to be known exactly.
// ZERO_R0 = 1: register 0 always reads 0 and ignores writes (RISC-V x0).
//
// Yosys turns this into DEPTH x DW flip-flops plus the read multiplexers: see
// "make compare" for why large memories are SRAM macros instead.
`timescale 1ns/1ps
`default_nettype none

module regfile #(
  parameter int DW      = 32,
  parameter int AW      = 5,        // 32 registers
  parameter bit ZERO_R0 = 1'b1,
  parameter bit BYPASS  = 1'b0
) (
  input  logic          clk,
  input  logic          we,
  input  logic [AW-1:0] waddr,
  input  logic [DW-1:0] wdata,
  input  logic [AW-1:0] raddr1,
  output logic [DW-1:0] rdata1,
  input  logic [AW-1:0] raddr2,
  output logic [DW-1:0] rdata2
);
  logic [DW-1:0] r [1 << AW];

  always_ff @(posedge clk)
    if (we && !(ZERO_R0 && waddr == '0)) r[waddr] <= wdata;

  // Every signal the function reads is an argument. A continuous assignment that calls
  // a function is re-evaluated only when an argument changes, so a function that read
  // we/waddr/wdata directly would miss the bypass case in some simulators (Icarus).
  function automatic logic [DW-1:0] rd(input logic [AW-1:0] a, input logic [DW-1:0] v,
                                       input logic w, input logic [AW-1:0] wa,
                                       input logic [DW-1:0] wd);
    if (ZERO_R0 && a == '0)               rd = '0;
    else if (BYPASS && w && a == wa)      rd = wd;
    else                                  rd = v;
  endfunction

  assign rdata1 = rd(raddr1, r[raddr1], we, waddr, wdata);
  assign rdata2 = rd(raddr2, r[raddr2], we, waddr, wdata);
endmodule

`default_nettype wire

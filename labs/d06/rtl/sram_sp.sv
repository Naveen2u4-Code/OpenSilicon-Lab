// D06 lab: behavioural model of a single-port synchronous SRAM.
//
// This is how RTL describes a memory that will be an SRAM macro in silicon (made by
// a memory compiler such as OpenRAM, or bought from the foundry): one address port,
// a write enable, and a REGISTERED read. The data for the address presented at clock
// edge n appears after edge n, not in the same cycle as a flop-based register file.
// Read-during-write returns the OLD contents (read-first), as most SRAM macros do.
//
// The array has no reset: real SRAM powers up with random contents. The testbench
// fills it before reading. In synthesis, the macro replaces this model; with no
// macro, Yosys builds it from flip-flops (see "make compare").
`timescale 1ns/1ps
`default_nettype none

module sram_sp #(
  parameter int DW = 32,
  parameter int AW = 8              // 256 words
) (
  input  logic          clk,
  input  logic          cs,         // chip select: no access (and less power) when 0
  input  logic          we,
  input  logic [AW-1:0] addr,
  input  logic [DW-1:0] wdata,
  output logic [DW-1:0] rdata
);
  logic [DW-1:0] mem [1 << AW];

  always_ff @(posedge clk)
    if (cs) begin
      if (we) mem[addr] <= wdata;
      rdata <= mem[addr];           // old value on a write cycle (read-first)
    end
endmodule

`default_nettype wire

// Capstone: the synchronous FIFO from D06/D10 (bugs removed), reused unchanged.
// Reuse is the point: it was verified in D10 with three testbenches and mutation testing.
//
// Specification:
//   - 2^AW entries of DW bits; rdata shows the oldest entry while !empty (fall-through)
//   - push while !full stores wdata; pop while !empty removes the head
//   - push and pop in the same cycle are both accepted if each is allowed on its own
//   - push while full and pop while empty are ignored: nothing changes
//   - count = number of entries, 0 .. 2^AW
`timescale 1ns/1ps
`default_nettype none

module sync_fifo #(
  parameter int DW = 8,
  parameter int AW = 3              // depth = 2^AW = 8
) (
  input  logic          clk,
  input  logic          rst_n,
  input  logic          push,
  input  logic [DW-1:0] wdata,
  input  logic          pop,
  output logic [DW-1:0] rdata,
  output logic          full,
  output logic          empty,
  output logic [AW:0]   count
);
  logic [DW-1:0] mem [1 << AW];
  logic [AW:0]   wptr, rptr;
  logic          do_push, do_pop;

  assign do_push = push && !full;
  assign do_pop  = pop  && !empty;

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      wptr <= '0;
      rptr <= '0;
    end else begin
      if (do_push) wptr <= wptr + 1'b1;
      if (do_pop)  rptr <= rptr + 1'b1;
    end

  always_ff @(posedge clk)
    if (do_push) mem[wptr[AW-1:0]] <= wdata;

  assign rdata = mem[rptr[AW-1:0]];
  assign empty = wptr == rptr;
  assign count = wptr - rptr;
  assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};
endmodule

`default_nettype wire

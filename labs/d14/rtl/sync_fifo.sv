// D06 lab: synchronous FIFO (one clock for both sides).
//
// A circular buffer of 2^AW entries with a write pointer and a read pointer.
// Each pointer has one extra bit (AW+1 bits): the low AW bits are the memory index,
// and the MSB flips every time the pointer wraps (the "lap").
//   empty: wptr == rptr                    (same index, same lap)
//   full : index equal, lap bits differ    (the writer is exactly one lap ahead)
//   count: wptr - rptr                     (0 .. 2^AW, needs AW+1 bits)
// Without the extra bit, full and empty would both look like wptr == rptr, and a
// FIFO could hold only 2^AW - 1 entries.
//
// Push and pop in the same cycle are both accepted, even when full or empty is
// about to change. Push while full and pop while empty are ignored (and flagged by
// the testbench, which never relies on them).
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
  output logic [DW-1:0] rdata,      // head entry, valid while !empty (fall-through)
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

  always_ff @(posedge clk)                              // memory: no reset
    if (do_push) mem[wptr[AW-1:0]] <= wdata;

  assign rdata = mem[rptr[AW-1:0]];
  assign count = wptr - rptr;
  assign empty = wptr == rptr;
  assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};
endmodule

`default_nettype wire

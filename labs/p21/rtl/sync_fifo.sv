// D10 lab: the design under test (DUT). The D06 synchronous FIFO, with four bugs
// that can be switched on, one at a time, to see which tests find them.
//
// Specification (the same as D06, and the one the reference models follow):
//   - 2^AW entries of DW bits; rdata shows the oldest entry while !empty (fall-through)
//   - push while !full stores wdata; pop while !empty removes the head
//   - push and pop in the same cycle are both accepted if each is allowed on its own
//   - push while full and pop while empty are ignored: nothing changes
//   - count = number of entries, 0 .. 2^AW
//
// Bugs (compile with +define+BUG_1 ... BUG_4, or `make bugs`):
//   BUG_1  full is raised one entry early (at 2^AW - 1)
//   BUG_2  count has only AW bits, so it reads 0 when the FIFO is full
//   BUG_3  pop while empty is accepted if a push happens in the same cycle
//   BUG_4  push while full is accepted if a pop happens in the same cycle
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

`ifdef BUG_4
  assign do_push = push && (!full || pop);
`else
  assign do_push = push && !full;
`endif
`ifdef BUG_3
  assign do_pop  = pop  && (!empty || push);
`else
  assign do_pop  = pop  && !empty;
`endif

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
`ifdef BUG_2
  assign count = {1'b0, wptr[AW-1:0] - rptr[AW-1:0]};
`else
  assign count = wptr - rptr;
`endif
`ifdef BUG_1
  assign full  = count == (1 << AW) - 1;
`else
  assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};
`endif
endmodule

`default_nettype wire
